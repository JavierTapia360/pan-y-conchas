export default async function checkoutConfig(request: Request) {
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  return Response.json(
    { ready: false, mode: null },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
