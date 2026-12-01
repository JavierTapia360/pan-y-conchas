import { loadCommerceCatalog } from '../commerce-catalog';
export default async function catalog(request: Request) {
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  try {
    return Response.json(await loadCommerceCatalog(), {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return Response.json(
      { error: 'catalog_unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
