import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { adminDatabase, adminTransaction } from './admin-database';
import {
  adminDeliverySchema as deliverySchema,
  deliveryAddress,
} from '../lib/checkout-delivery';
import {
  fulfillmentStatuses,
  type OrderDetail,
  type OrderSummary,
  type OrderList,
} from '../lib/admin-orders';
const fields = `o.id,o.mode,o.status,o.currency,o.total_cents,o.subtotal_cents,o.shipping_cents,o.created_at,o.paid_at,o.customer_name,o.customer_email,o.shipping_name,o.shipping_address->>'city' as city,o.shipping_address->>'country' as country,coalesce(f.status,'unfulfilled') as fulfillment_status,coalesce(f.carrier,'') as carrier,coalesce(f.tracking_number,'') as tracking_number,coalesce(f.version,0) as version`;
const join =
  'from cuates_commerce.orders o left join cuates_commerce.order_fulfillment f on f.order_id=o.id';
const patchSchema = z.object({
  expectedVersion: z.number().int().min(0),
  status: z.enum(fulfillmentStatuses),
  carrier: z.string().trim().max(120),
  trackingNumber: z.string().trim().max(160),
  trackingUrl: z.union([
    z.literal(''),
    z.url().refine((value) => new URL(value).protocol === 'https:'),
  ]),
  notes: z.string().max(4000),
  delivery: deliverySchema.nullable(),
});
export async function listOrders(url: URL): Promise<OrderList> {
  const mode = url.searchParams.get('mode') === 'live' ? 'live' : 'test';
  const values: unknown[] = [mode];
  const filters = ['o.mode=$1'];
  const add = (sql: string, value: unknown) => {
    values.push(value);
    filters.push(sql.replace('?', `$${values.length}`));
  };
  const payment = url.searchParams.get('payment');
  if (payment && ['paid', 'pending', 'expired'].includes(payment))
    add('o.status=?', payment);
  const status = url.searchParams.get('status');
  if (
    status &&
    fulfillmentStatuses.includes(status as (typeof fulfillmentStatuses)[number])
  )
    add("coalesce(f.status,'unfulfilled')=?", status);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 160);
  if (query) {
    values.push('%' + query.replace(/[\\%_]/g, '\\$&') + '%');
    const p = '$' + values.length;
    filters.push(
      `(o.id::text ilike ${p} or o.customer_name ilike ${p} or o.customer_email ilike ${p} or o.shipping_name ilike ${p} or f.tracking_number ilike ${p} or exists(select 1 from cuates_commerce.order_items i where i.order_id=o.id and i.product_name ilike ${p}))`,
    );
  }
  const where = ' where ' + filters.join(' and '),
    page = Math.max(
      1,
      Math.min(100000, Number(url.searchParams.get('page')) || 1),
    ),
    pageSize = 25;
  const count = await adminDatabase().query(
    `select count(*)::int as total ${join}${where}`,
    values,
  );
  const orders = await adminDatabase().query<OrderSummary>(
    `select ${fields} ${join}${where} order by o.created_at desc,o.id desc limit 25 offset $${values.length + 1}`,
    [...values, (page - 1) * pageSize],
  );
  const stats = (
    await adminDatabase().query(
      `select count(*) filter(where o.status='paid')::int as paid,count(*) filter(where o.status='pending')::int as pending,count(*) filter(where o.status='paid' and coalesce(f.status,'unfulfilled') in ('unfulfilled','preparing'))::int as awaiting,count(*) filter(where f.status='shipped')::int as shipped,coalesce(sum(o.total_cents) filter(where o.status='paid'),0)::bigint as collected ${join} where o.mode=$1`,
      [mode],
    )
  ).rows[0];
  return {
    orders: orders.rows,
    total: count.rows[0].total,
    page,
    pageSize,
    stats: { ...stats, collected: Number(stats.collected) },
  };
}
export async function getOrder(id: string): Promise<OrderDetail | null> {
  const result = await adminDatabase().query<OrderDetail>(
    `select ${fields},o.customer_phone,o.shipping_address,o.stripe_payment_intent_id,coalesce(f.notes,'') as notes,coalesce(f.tracking_url,'') as tracking_url,f.shipped_at,f.delivered_at,f.delivery_override ${join} where o.id=$1`,
    [id],
  );
  if (!result.rows[0]) return null;
  const items = await adminDatabase().query(
    'select product_slug,product_name,presentation,quantity,unit_price_cents,contents from cuates_commerce.order_items where order_id=$1 order by line_number',
    [id],
  );
  const activity = await adminDatabase().query(
    'select id,actor,action,previous_status,next_status,changed_fields,created_at from cuates_commerce.order_activity where order_id=$1 order by created_at desc limit 100',
    [id],
  );
  return { ...result.rows[0], items: items.rows, activity: activity.rows };
}
export async function updateOrder(id: string, payload: unknown, actor: string) {
  const parsed = patchSchema.safeParse(payload);
  if (!parsed.success) throw new Error('invalid_update');
  const data = parsed.data;
  if (
    ['shipped', 'delivered'].includes(data.status) &&
    (!data.carrier || !data.trackingNumber)
  )
    throw new Error('tracking_required');
  await adminTransaction(async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtext($1))', [
      'fulfillment:' + id,
    ]);
    const order = (
      await client.query(
        'select status from cuates_commerce.orders where id=$1',
        [id],
      )
    ).rows[0];
    if (!order) throw new Error('order_not_found');
    if (
      ['preparing', 'shipped', 'delivered'].includes(data.status) &&
      order.status !== 'paid'
    )
      throw new Error('payment_required');
    const previous = (
      await client.query(
        'select * from cuates_commerce.order_fulfillment where order_id=$1',
        [id],
      )
    ).rows[0];
    if ((previous?.version || 0) !== data.expectedVersion)
      throw new Error('version_conflict');
    const delivery = data.delivery
      ? {
          name: data.delivery.name,
          email: data.delivery.email,
          phone: data.delivery.phone,
          address: deliveryAddress(data.delivery),
        }
      : null;
    const result = await client.query(
      `insert into cuates_commerce.order_fulfillment(order_id,status,carrier,tracking_number,tracking_url,notes,delivery_override,shipped_at,delivered_at) values($1,$2,$3,$4,$5,$6,$7,case when $2 in ('shipped','delivered') then now() end,case when $2='delivered' then now() end) on conflict(order_id) do update set status=$2,carrier=$3,tracking_number=$4,tracking_url=$5,notes=$6,delivery_override=$7,version=order_fulfillment.version+1,updated_at=now(),shipped_at=case when $2 in ('shipped','delivered') then coalesce(order_fulfillment.shipped_at,now()) else null end,delivered_at=case when $2='delivered' then coalesce(order_fulfillment.delivered_at,now()) else null end returning version`,
      [
        id,
        data.status,
        data.carrier,
        data.trackingNumber,
        data.trackingUrl,
        data.notes,
        delivery ? JSON.stringify(delivery) : null,
      ],
    );
    const changed = [
      'status',
      'carrier',
      'tracking_number',
      'tracking_url',
      'notes',
      'delivery_override',
    ].filter(
      (key) =>
        JSON.stringify(previous?.[key] ?? null) !==
        JSON.stringify(
          (
            {
              status: data.status,
              carrier: data.carrier,
              tracking_number: data.trackingNumber,
              tracking_url: data.trackingUrl,
              notes: data.notes,
              delivery_override: delivery,
            } as Record<string, unknown>
          )[key],
        ),
    );
    await client.query(
      'insert into cuates_commerce.order_activity(id,order_id,actor,action,previous_status,next_status,changed_fields) values($1,$2,$3,$4,$5,$6,$7)',
      [
        randomUUID(),
        id,
        actor,
        'fulfillment_updated',
        previous?.status || 'unfulfilled',
        data.status,
        JSON.stringify(changed),
      ],
    );
    return result.rows[0];
  });
  return getOrder(id);
}
