// Stripe checkout creation has been retired. Keep this explicit response so
// older pages and saved carts cannot create new payment sessions.
export default async function createCheckout(request: Request) {
  if (request.method !== 'POST')
    return Response.json({ error: 'method_not_allowed' }, { status: 405 });
  return Response.json(
    { error: 'checkout_disabled' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } },
  );
}
