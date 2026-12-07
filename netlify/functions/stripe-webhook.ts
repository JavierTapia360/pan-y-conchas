import Stripe from 'stripe';
import { stripeConfiguration } from '../stripe-config';
import { syncOrder } from '../orders';
export default async function webhook(request: Request) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const config = stripeConfiguration();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!config || !secret) return new Response('unavailable', { status: 503 });
  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('invalid_signature', { status: 400 });
  const stripe = new Stripe(config.secretKey);
  let event: Stripe.Event;
  try {
    const body = await request.text();
    if (body.length > 1000000) return new Response(null, { status: 413 });
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response('invalid_signature', { status: 400 });
  }
  if (event.livemode !== (config.mode === 'live'))
    return new Response('invalid_mode', { status: 400 });
  if (
    [
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded',
      'checkout.session.expired',
    ].includes(event.type)
  ) {
    try {
      const received = event.data.object as Stripe.Checkout.Session;
      const session = await stripe.checkout.sessions.retrieve(received.id);
      if (session.livemode !== event.livemode)
        return new Response('invalid_mode', { status: 400 });
      await syncOrder(session, { id: event.id, type: event.type });
    } catch {
      console.error('order_webhook_sync_failed', { eventId: event.id });
      return new Response('retry_later', { status: 500 });
    }
  }
  return Response.json({ received: true });
}
