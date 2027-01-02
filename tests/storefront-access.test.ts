import { describe, expect, it } from 'vitest';
import {
  makeAccessState,
  type AccessStore,
} from '../netlify/storefront-access';
import {
  adminStorefrontAccessHandler,
  storefrontAccessHandler,
} from '../netlify/storefront-access-handlers';
import {
  ACCESS_ENDPOINT,
  accessDestination,
  ADMIN_ACCESS_ENDPOINT,
  ADMIN_PATH,
  storefrontDenial,
} from '../netlify/storefront-gate';

const origin = 'https://store.example';
const csrf = 'c'.repeat(64);

describe('storefront gate', () => {
  it('protects pages, direct media and private administration', async () => {
    const verify = async () => 204;
    const nav = { headers: { Accept: 'text/html' } };
    expect(
      await (
        await storefrontDenial(new Request(origin + '/flower', nav), verify)
      )?.text(),
    ).toContain('Código de acceso');
    expect(
      (
        await storefrontDenial(
          new Request(origin + '/assets/flower/product.mp4', {
            headers: { Range: 'bytes=0-9' },
          }),
          verify,
        )
      )?.status,
    ).toBe(401);
    expect(
      await (
        await storefrontDenial(new Request(origin + ADMIN_PATH, nav), verify)
      )?.text(),
    ).toContain('Acceso administrador');
    const webhook = origin + '/.netlify/functions/stripe-webhook';
    expect((await storefrontDenial(new Request(webhook), verify))?.status).toBe(
      401,
    );
    expect(
      await storefrontDenial(new Request(webhook, { method: 'POST' }), verify),
    ).toBeNull();
    expect(accessDestination('/a/..//external.example')).toBe('/');
    expect(accessDestination('/flower?sort=1')).toBe('/flower?sort=1');
  });

  it('rotates a single code and invalidates previous sessions on the next request', async () => {
    let state = await makeAccessState('2849');
    let attemptsAllowed = true;
    const store: AccessStore = {
      async read() {
        return state;
      },
      async takeAttempt() {
        return attemptsAllowed;
      },
      async replace(next, version) {
        if (state.version !== version) return false;
        state = next;
        return true;
      },
    };
    const admin = {
      current: async (request: Request) =>
        request.headers.get('Cookie') === 'admin-fixture'
          ? { csrf, email: 'admin' }
          : null,
      login: async () => null,
      cookie: () => '',
    };
    const access = storefrontAccessHandler(store, admin);
    const manage = adminStorefrontAccessHandler(store, admin);
    const login = (code: string) =>
      access(
        new Request(origin + ACCESS_ENDPOINT, {
          method: 'POST',
          headers: { Origin: origin },
          body: new URLSearchParams({ code, next: '/flower' }),
        }),
      );
    const verify = (Cookie: string, adminOnly = false) =>
      access(
        new Request(
          `${origin}${ACCESS_ENDPOINT}?check=${adminOnly ? 'admin' : 'store'}`,
          { headers: { Cookie } },
        ),
      );
    const change = (
      body: { version: string; mode: 'manual' | 'generate'; code?: string },
      token = csrf,
    ) =>
      manage(
        new Request(origin + ADMIN_ACCESS_ENDPOINT, {
          method: 'PUT',
          headers: {
            Origin: origin,
            'X-CSRF-Token': token,
            Cookie: 'admin-fixture',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }),
      );

    expect(
      (await manage(new Request(origin + ADMIN_ACCESS_ENDPOINT))).status,
    ).toBe(401);
    expect((await login('1230')).status).toBe(401);
    const first = await login('2849');
    const firstCookie = first.headers.get('Set-Cookie')!.split(';')[0];
    expect(first.status).toBe(303);
    expect(first.headers.get('Location')).toBe('/flower');
    expect(first.headers.get('Set-Cookie')).toMatch(/HttpOnly; Secure;/);
    expect((await verify(firstCookie)).status).toBe(204);
    expect((await verify(firstCookie, true)).status).toBe(401);
    const version = state.version;
    expect(
      (await change({ mode: 'manual', version, code: '0765' }, 'a'.repeat(64)))
        .status,
    ).toBe(403);
    expect(
      (await change({ mode: 'manual', version, code: '2849' })).status,
    ).toBe(400);
    expect(
      (await change({ mode: 'manual', version, code: '0765' })).status,
    ).toBe(200);
    expect(
      (await change({ mode: 'manual', version, code: '1234' })).status,
    ).toBe(409);
    expect((await verify(firstCookie)).status).toBe(401);
    expect((await login('2849')).status).toBe(401);
    expect((await login('0765')).status).toBe(303);
    const generated = await change({
      mode: 'generate',
      version: state.version,
    });
    const output = (await generated.json()) as { code: string };
    expect(output.code).toMatch(/^[0-9]{10}$/);
    expect((await login(output.code)).status).toBe(303);
    attemptsAllowed = false;
    expect((await login(output.code)).status).toBe(429);
  });
});
