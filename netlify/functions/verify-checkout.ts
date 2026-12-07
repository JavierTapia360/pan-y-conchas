import Stripe from 'stripe';
import { stripeConfiguration } from '../stripe-config';
import { syncOrder } from '../orders';

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });

export default async function verifyCheckout(request: Request) {
  if (request.method !== 'GET')
    return json({ error: 'method_not_allowed' }, 405);
  const config = stripeConfiguration();
  if (!config) return json({ error: 'checkout_not_configured' }, 503);
  const { secretKey, mode } = config;
  const sessionId = new URL(request.url).searchParams.get('session_id');
  if (
    !sessionId ||
    !new RegExp(`^cs_${mode}_[A-Za-z0-9]{10,}$`).test(sessionId)
  )
    return json({ error: 'invalid_session' }, 400);

  try {
    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.livemode !== (mode === 'live'))
      return json({ error: 'invalid_mode' }, 400);
    const order = await syncOrder(session);
    return json({
      paid: order?.paid === true,
      orderNumber: order?.id,
      status: session.status,
      livemode: session.livemode,
    });
  } catch {
    return json({ error: 'session_unavailable' }, 404);
  }
}
