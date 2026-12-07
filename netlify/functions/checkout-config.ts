import { stripeConfiguration } from '../stripe-config';
export default async function checkoutConfig(request: Request) {
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  const config = stripeConfiguration();
  return Response.json(
    { ready: Boolean(config), mode: config?.mode || null },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
