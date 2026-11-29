import Stripe from 'stripe';

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });

export default async function verifyCheckout(request: Request) {
  if (request.method !== 'GET')
    return json({ error: 'method_not_allowed' }, 405);
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !/^(?:sk|rk)_test_/.test(secretKey))
    return json({ error: 'test_checkout_unavailable' }, 503);
  const sessionId = new URL(request.url).searchParams.get('session_id');
  if (!sessionId || !/^cs_test_[A-Za-z0-9]{10,}$/.test(sessionId))
    return json({ error: 'invalid_session' }, 400);

  try {
    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return json({
      paid:
        !session.livemode &&
        session.metadata?.source === 'cuatesfarmz' &&
        session.status === 'complete' &&
        session.payment_status === 'paid',
      status: session.status,
    });
  } catch {
    return json({ error: 'session_unavailable' }, 404);
  }
}
