import Stripe from 'stripe';
import type { PoolClient } from 'pg';
import { stripeConfiguration } from './stripe-config';
import { syncOrder, validateSessionOrder, type StoredOrder } from './orders';

// Old unpaid sessions must not retain an obsolete price or a restocked unit.
// A session with a payment is synchronized, never refunded by this operation.
export async function expirePromotionCheckouts(
  client: PoolClient,
  slug: string,
) {
  const config = stripeConfiguration();
  const mode =
    config?.mode ?? (process.env.STRIPE_MODE === 'test' ? 'test' : 'live');
  const pending = await client.query<StoredOrder>(
    `select o.* from cuates_commerce.orders o where o.mode=$2 and o.status='pending'
     and exists(select 1 from cuates_commerce.order_items i where i.order_id=o.id and i.product_slug=$1) limit 51`,
    [slug, mode],
  );
  if (!pending.rowCount) return;
  if (!config || pending.rows.length > 50)
    throw new Error('checkout_cleanup_required');
  if (pending.rows.some((order) => !order.stripe_session_id))
    throw new Error('pending_checkout_in_progress');
  const stripe = new Stripe(config.secretKey);
  for (const order of pending.rows) {
    let session = await stripe.checkout.sessions.retrieve(
      order.stripe_session_id!,
    );
    validateSessionOrder(session, order);
    if (session.status === 'open') {
      try {
        session = await stripe.checkout.sessions.expire(session.id);
      } catch {
        session = await stripe.checkout.sessions.retrieve(session.id);
      }
    }
    if (session.status === 'open') throw new Error('checkout_cleanup_required');
    await syncOrder(session);
  }
}
