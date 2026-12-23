import { createHash, randomUUID } from 'node:crypto';
import type Stripe from 'stripe';
import type { CheckoutQuote } from '../lib/checkout-quote';
import type { Language } from '../lib/language';
import { database, transaction } from './database';
import type { StripeMode } from './stripe-config';
import { loadCommerceCatalog } from './commerce-catalog';
import { quoteCheckout } from '../lib/checkout-quote';
import {
  deliveryAddress,
  type CheckoutDelivery,
} from '../lib/checkout-delivery';
export type StoredOrder = {
  id: string;
  quote_hash: string;
  stripe_session_id: string | null;
  status: string;
  total_cents: number;
  subtotal_cents: number;
  shipping_cents: number;
  mode: string;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  shipping_name?: string | null;
  shipping_address?: Stripe.Address | null;
};
export async function prepareOrder(
  requestKey: string,
  quote: CheckoutQuote,
  language: Language,
  delivery?: CheckoutDelivery,
  mode: StripeMode = 'test',
) {
  const hash = createHash('sha256')
    .update(
      JSON.stringify({
        quote,
        language,
        mode,
        ...(delivery ? { delivery } : {}),
      }),
    )
    .digest('hex');
  return transaction(async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtext($1))', [
      'checkout:' + requestKey,
    ]);
    const existing = (
      await client.query<StoredOrder>(
        'select * from cuates_commerce.orders where request_key=$1',
        [requestKey],
      )
    ).rows[0];
    if (existing) {
      if (existing.quote_hash !== hash)
        throw new Error('checkout_request_changed');
      return existing;
    }
    const bundles = quote.lines
      .filter((line) => line.presentation === 'bundle')
      .map((line) => line.slug)
      .sort();
    for (const slug of bundles)
      await client.query('select pg_advisory_xact_lock(hashtext($1))', [
        'promotion-stock:' + slug,
      ]);
    if (bundles.length) {
      const current = await loadCommerceCatalog({
        client,
        mode,
        excludeRequestKey: requestKey,
      });
      if (
        current.promotions.some(
          (p) => bundles.includes(p.slug) && p.stock !== undefined,
        )
      ) {
        const fresh = quoteCheckout(
          quote.lines.map((line) => ({
            slug: line.slug,
            presentation: line.presentation,
            quantity: line.quantity,
          })),
          language,
          current,
        );
        if (JSON.stringify(fresh) !== JSON.stringify(quote))
          throw new Error('cart_changed');
      }
    }
    const inserted = await client.query<StoredOrder>(
      `insert into cuates_commerce.orders(id,request_key,quote_hash,language,mode,subtotal_cents,shipping_cents,total_cents,created_at) values($1,$2,$3,$4,$8,$5,$6,$7,clock_timestamp()) on conflict(request_key) do nothing returning *`,
      [
        randomUUID(),
        requestKey,
        hash,
        language,
        quote.subtotalCents,
        quote.shippingCents,
        quote.totalCents,
        mode,
      ],
    );
    const order =
      inserted.rows[0] ??
      (
        await client.query<StoredOrder>(
          'select * from cuates_commerce.orders where request_key=$1',
          [requestKey],
        )
      ).rows[0];
    if (!order || order.quote_hash !== hash)
      throw new Error('checkout_request_changed');
    if (inserted.rowCount) {
      if (delivery) {
        await client.query(
          `update cuates_commerce.orders set customer_name=$2,customer_email=$3,customer_phone=$4,shipping_name=$2,shipping_address=$5 where id=$1`,
          [
            order.id,
            delivery.name,
            delivery.email,
            delivery.phone,
            JSON.stringify(deliveryAddress(delivery)),
          ],
        );
      }
      for (const [index, line] of quote.lines.entries())
        await client.query(
          `insert into cuates_commerce.order_items(order_id,line_number,product_slug,product_name,presentation,quantity,unit_price_cents,contents) values($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            order.id,
            index,
            line.slug,
            line.name,
            line.presentation,
            line.quantity,
            line.unitPriceCents,
            JSON.stringify(line.contents || []),
          ],
        );
    }
    return order;
  });
}
export async function expireUnattachedOrder(orderId: string) {
  await database().query(
    "update cuates_commerce.orders set status='expired',updated_at=now() where id=$1 and status='pending' and stripe_session_id is null",
    [orderId],
  );
}
export async function attachSession(orderId: string, sessionId: string) {
  const result = await database().query(
    `update cuates_commerce.orders set stripe_session_id=$2,updated_at=now() where id=$1 and (stripe_session_id is null or stripe_session_id=$2) returning id`,
    [orderId, sessionId],
  );
  if (result.rowCount !== 1) throw new Error('session_conflict');
}
export function validateSessionOrder(
  session: Stripe.Checkout.Session,
  order: StoredOrder,
) {
  const feeIsLineItem = session.metadata?.delivery_flow === 'address_first_v1';
  if (
    session.metadata?.source !== 'cuatesfarmz' ||
    session.metadata?.order_id !== order.id ||
    !['test', 'live'].includes(order.mode) ||
    session.livemode !== (order.mode === 'live') ||
    session.currency !== 'usd' ||
    session.amount_total !== order.total_cents ||
    session.amount_subtotal !==
      (feeIsLineItem ? order.total_cents : order.subtotal_cents) ||
    session.total_details?.amount_shipping !==
      (feeIsLineItem ? 0 : order.shipping_cents) ||
    (order.stripe_session_id && order.stripe_session_id !== session.id)
  )
    throw new Error('session_order_mismatch');
}
export async function syncOrder(
  session: Stripe.Checkout.Session,
  event?: { id: string; type: string },
) {
  if (session.metadata?.source !== 'cuatesfarmz' || !session.metadata.order_id)
    return null;
  const orderId = session.metadata.order_id;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) throw new Error('invalid_order_id');
  return transaction(async (client) => {
    const order = (
      await client.query<StoredOrder>(
        'select * from cuates_commerce.orders where id=$1 for update',
        [orderId],
      )
    ).rows[0];
    if (!order) throw new Error('order_missing');
    validateSessionOrder(session, order);
    if (event) {
      const seen = await client.query(
        'insert into cuates_commerce.stripe_events(event_id,event_type,order_id) values($1,$2,$3) on conflict do nothing returning event_id',
        [event.id, event.type, order.id],
      );
      if (!seen.rowCount)
        return { id: order.id, paid: order.status === 'paid' };
    }
    const paid =
      session.status === 'complete' && session.payment_status === 'paid';
    // New checkouts collect delivery before payment. Older sessions still carry it in Stripe.
    const shipping =
      order.shipping_name && order.shipping_address
        ? { name: order.shipping_name, address: order.shipping_address }
        : session.collected_information?.shipping_details;
    const customer = session.customer_details;
    if (paid) {
      if (
        !shipping?.name ||
        !shipping.address?.line1 ||
        !shipping.address.country ||
        !(order.customer_email || customer?.email)
      )
        throw new Error('delivery_details_missing');
      await client.query(
        `update cuates_commerce.orders set status='paid',stripe_session_id=$2,stripe_payment_intent_id=$3,customer_name=$4,customer_email=$5,customer_phone=$6,shipping_name=$7,shipping_address=$8,billing_address=$9,paid_at=coalesce(paid_at,now()),updated_at=now() where id=$1`,
        [
          order.id,
          session.id,
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id,
          order.customer_name || customer?.name,
          order.customer_email || customer?.email,
          order.customer_phone || customer?.phone,
          shipping.name,
          JSON.stringify(shipping.address),
          JSON.stringify(customer?.address || null),
        ],
      );
    } else if (session.status === 'expired' && order.status !== 'paid')
      await client.query(
        "update cuates_commerce.orders set status='expired',updated_at=now() where id=$1",
        [order.id],
      );
    return { id: order.id, paid: paid || order.status === 'paid' };
  });
}
