import { adminJson, sameOrigin, validCsrf } from './admin-auth';
import {
  codeMatches,
  generateAccessCode,
  guestSessionValid,
  issueGuestCookie,
  makeAccessState,
  type AccessStore,
} from './storefront-access';
import {
  accessCodePattern,
  accessDestination,
  accessPage,
  adminAccessCookieName,
  guestCookieName,
  guestTokenPattern,
  privateAccessHeaders,
  readAccessCookie,
} from './storefront-gate';

export type StorefrontAdmin = {
  current(request: Request): Promise<{ email: string; csrf: string } | null>;
  login(
    password: string,
    ip: string,
  ): Promise<{ token: string } | { limited: true } | null>;
  cookie(request: Request, token: string): string;
};

function redirect(location: string, cookie: string) {
  return new Response(null, {
    status: 303,
    headers: {
      ...privateAccessHeaders,
      Location: location,
      'Set-Cookie': cookie,
    },
  });
}

export function storefrontAccessHandler(
  store: AccessStore,
  admin: StorefrontAdmin,
) {
  return async (request: Request, context?: { ip?: string }) => {
    const url = new URL(request.url);
    const check = url.searchParams.get('check');
    if (request.method === 'GET' && (check === 'admin' || check === 'store')) {
      try {
        const isAdmin =
          readAccessCookie(request, adminAccessCookieName(request)) &&
          (await admin.current(request));
        let allowed = Boolean(isAdmin);
        if (
          !allowed &&
          check === 'store' &&
          guestTokenPattern.test(
            readAccessCookie(request, guestCookieName(request)),
          )
        ) {
          const state = await store.read();
          allowed = state !== null && guestSessionValid(request, state);
        }
        return new Response(null, {
          status: allowed ? 204 : 401,
          headers: privateAccessHeaders,
        });
      } catch {
        return new Response(null, {
          status: 503,
          headers: privateAccessHeaders,
        });
      }
    }

    if (request.method === 'GET')
      return accessPage(request, false, 401, undefined, '/');
    if (request.method !== 'POST')
      return new Response(null, { status: 405, headers: privateAccessHeaders });
    if (!sameOrigin(request))
      return new Response(null, { status: 403, headers: privateAccessHeaders });
    if (
      !request.headers
        .get('content-type')
        ?.startsWith('application/x-www-form-urlencoded')
    ) {
      return new Response(null, { status: 415, headers: privateAccessHeaders });
    }

    let adminMode = false;
    let destination = '/';
    try {
      const body = await request.text();
      if (body.length > 4096)
        return new Response(null, {
          status: 413,
          headers: privateAccessHeaders,
        });
      const form = new URLSearchParams(body);
      adminMode = form.get('mode') === 'admin';
      destination = accessDestination(form.get('next'), adminMode);
      const code = form.get('code') ?? '';
      const ip = context?.ip || 'unknown';

      if (adminMode) {
        const adminResult =
          code.length > 0 && code.length <= 256
            ? await admin.login(code, ip)
            : null;
        if (!adminResult)
          return accessPage(request, true, 401, 'wrong', destination);
        if ('limited' in adminResult)
          return accessPage(request, true, 429, 'limit', destination);
        return redirect(destination, admin.cookie(request, adminResult.token));
      }

      const state = await store.read();
      if (!state)
        return accessPage(request, false, 503, 'unavailable', destination);
      if (!(await store.takeAttempt(state.version, ip)))
        return accessPage(request, false, 429, 'limit', destination);
      if (!accessCodePattern.test(code) || !(await codeMatches(code, state))) {
        return accessPage(request, false, 401, 'wrong', destination);
      }
      return redirect(destination, issueGuestCookie(request, state));
    } catch {
      return accessPage(request, adminMode, 503, 'unavailable', destination);
    }
  };
}

function statusPayload(state: Awaited<ReturnType<AccessStore['read']>>) {
  return {
    configured: Boolean(state),
    version: state?.version ?? null,
    updatedAt: state?.updatedAt ?? null,
  };
}

export function adminStorefrontAccessHandler(
  store: AccessStore,
  admin: StorefrontAdmin,
) {
  return async (request: Request) => {
    if (request.method !== 'GET' && request.method !== 'PUT')
      return adminJson({ error: 'method_not_allowed' }, 405);
    try {
      const identity = await admin.current(request);
      if (!identity) return adminJson({ error: 'unauthorized' }, 401);
      if (request.method === 'GET')
        return adminJson(statusPayload(await store.read()));
      if (!validCsrf(request, identity))
        return adminJson({ error: 'invalid_csrf' }, 403);
      if (!request.headers.get('content-type')?.startsWith('application/json'))
        return adminJson({ error: 'invalid_request' }, 415);
      const body = await request.text();
      if (body.length > 4096)
        return adminJson({ error: 'invalid_request' }, 413);
      let payload: { version?: unknown; mode?: unknown; code?: unknown };
      try {
        payload = JSON.parse(body);
      } catch {
        return adminJson({ error: 'invalid_request' }, 400);
      }
      if (
        !payload ||
        (payload.mode !== 'manual' && payload.mode !== 'generate') ||
        (payload.version !== null &&
          (typeof payload.version !== 'string' ||
            !/^[a-f0-9]{32}$/.test(payload.version)))
      ) {
        return adminJson({ error: 'invalid_request' }, 400);
      }

      const state = await store.read();
      if ((state?.version ?? null) !== payload.version)
        return adminJson({ error: 'access_conflict' }, 409);

      let code: string;
      if (payload.mode === 'manual') {
        if (
          typeof payload.code !== 'string' ||
          !accessCodePattern.test(payload.code)
        ) {
          return adminJson({ error: 'invalid_code' }, 400);
        }
        code = payload.code;
        if (state && (await codeMatches(code, state)))
          return adminJson({ error: 'same_code' }, 400);
      } else {
        do {
          code = generateAccessCode();
        } while (state && (await codeMatches(code, state)));
      }

      const next = await makeAccessState(code);
      if (!(await store.replace(next, payload.version, identity.email))) {
        return adminJson({ error: 'access_conflict' }, 409);
      }
      return adminJson({ ...statusPayload(next), code });
    } catch {
      return adminJson({ error: 'access_unavailable' }, 503);
    }
  };
}
