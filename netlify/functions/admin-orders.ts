import { adminJson, currentAdmin, validCsrf } from '../admin-auth';
import { getOrder, listOrders, updateOrder } from '../admin-orders';
export default async function orders(request: Request) {
  if (!['GET', 'PATCH'].includes(request.method))
    return adminJson({ error: 'method_not_allowed' }, 405);
  try {
    const identity = await currentAdmin(request);
    if (!identity) return adminJson({ error: 'unauthorized' }, 401);
    const url = new URL(request.url),
      id = url.searchParams.get('id');
    if (id && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
      return adminJson({ error: 'invalid_id' }, 400);
    if (request.method === 'GET') {
      if (!id) return adminJson(await listOrders(url));
      const order = await getOrder(id);
      return order
        ? adminJson(order)
        : adminJson({ error: 'order_not_found' }, 404);
    }
    if (!validCsrf(request, identity))
      return adminJson({ error: 'invalid_csrf' }, 403);
    if (
      !id ||
      !request.headers.get('content-type')?.includes('application/json')
    )
      return adminJson({ error: 'invalid_request' }, 400);
    const body = await request.text();
    if (body.length > 20000)
      return adminJson({ error: 'invalid_request' }, 413);
    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch {
      return adminJson({ error: 'invalid_request' }, 400);
    }
    return adminJson(await updateOrder(id, payload, identity.email));
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    const known: Record<string, number> = {
      invalid_update: 400,
      tracking_required: 400,
      payment_required: 409,
      version_conflict: 409,
      order_not_found: 404,
    };
    return adminJson(
      { error: known[code] ? code : 'admin_unavailable' },
      known[code] || 503,
    );
  }
}
