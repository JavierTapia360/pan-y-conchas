import {
  adminConfigured,
  adminJson,
  authenticateAdmin,
  currentAdmin,
  revokeSession,
  sameOrigin,
  sessionCookie,
  validCsrf,
} from '../admin-auth';
export default async function session(
  request: Request,
  context?: { ip?: string },
) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method))
    return adminJson({ error: 'method_not_allowed' }, 405);
  if (!adminConfigured())
    return adminJson({ error: 'admin_not_configured' }, 503);
  try {
    if (request.method === 'GET') {
      const identity = await currentAdmin(request);
      return identity
        ? adminJson({ email: identity.email, csrf: identity.csrf })
        : adminJson({ error: 'unauthorized' }, 401);
    }
    if (!sameOrigin(request))
      return adminJson({ error: 'invalid_origin' }, 403);
    if (request.method === 'DELETE') {
      const identity = await currentAdmin(request);
      if (!identity) return adminJson({ error: 'unauthorized' }, 401);
      if (!validCsrf(request, identity))
        return adminJson({ error: 'invalid_csrf' }, 403);
      await revokeSession(request);
      return adminJson({ ok: true }, 200, {
        'Set-Cookie': sessionCookie(request, '', true),
      });
    }
    if (!request.headers.get('content-type')?.includes('application/json'))
      return adminJson({ error: 'invalid_request' }, 415);
    const body = await request.text();
    if (body.length > 4096) return adminJson({ error: 'invalid_request' }, 413);
    let payload: { password?: unknown };
    try {
      payload = JSON.parse(body);
    } catch {
      return adminJson({ error: 'invalid_request' }, 400);
    }
    if (
      !payload ||
      typeof payload.password !== 'string' ||
      payload.password.length < 1 ||
      payload.password.length > 256
    )
      return adminJson({ error: 'invalid_credentials' }, 401);
    const result = await authenticateAdmin(
      payload.password,
      context?.ip ||
        request.headers.get('x-nf-client-connection-ip') ||
        'local',
    );
    if (result && 'limited' in result)
      return adminJson({ error: 'rate_limited' }, 429, {
        'Retry-After': '900',
      });
    if (!result) return adminJson({ error: 'invalid_credentials' }, 401);
    return adminJson({ email: result.email, csrf: result.csrf }, 200, {
      'Set-Cookie': sessionCookie(request, result.token),
    });
  } catch {
    return adminJson({ error: 'admin_unavailable' }, 503);
  }
}
