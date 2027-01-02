export const ACCESS_ENDPOINT = '/.netlify/functions/storefront-access';
export const ADMIN_ACCESS_ENDPOINT =
  '/.netlify/functions/admin-storefront-access';
export const ADMIN_PATH =
  '/cf-control-b037a820f932674e240a3a696ee8c69c0de49e38c5855372';
export const ACCESS_COOKIE_AGE = 60 * 60 * 24 * 400;
export const accessCodePattern = /^[0-9]{4,32}$/;

export function isAdminPath(path: string) {
  return [
    ADMIN_PATH,
    `${ADMIN_PATH}/`,
    `${ADMIN_PATH}.html`,
    `${ADMIN_PATH}.rsc`,
    `${ADMIN_PATH}/index.html`,
  ].includes(path);
}

export function accessDestination(value: unknown, admin = false) {
  if (admin) return ADMIN_PATH;
  if (
    typeof value !== 'string' ||
    value.length > 1024 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    Array.from(value).some(
      (char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127,
    )
  )
    return '/';
  const parsed = new URL(value, 'https://storefront.invalid');
  return parsed.origin === 'https://storefront.invalid' &&
    !parsed.pathname.startsWith('//') &&
    !parsed.pathname.startsWith('/.netlify/')
    ? `${parsed.pathname}${parsed.search}`
    : '/';
}

export const privateAccessHeaders = {
  'Cache-Control': 'private, no-store',
  'Netlify-CDN-Cache-Control': 'no-store',
  'CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};

const htmlAttribute = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

export function accessPage(
  request: Request,
  admin: boolean,
  status = 401,
  error?: 'wrong' | 'limit' | 'unavailable',
  destination?: string,
) {
  const url = new URL(request.url);
  const next = htmlAttribute(
    accessDestination(destination ?? url.pathname + url.search, admin),
  );
  const heading = admin ? 'Acceso administrador' : 'Acceso a la tienda';
  const text = admin
    ? 'Ingresa la contraseña del panel.'
    : 'Ingresa el código que te compartió Cuatesfarmz.';
  const message =
    error === 'wrong'
      ? admin
        ? 'Contraseña incorrecta.'
        : 'Código incorrecto. Revisa los números y vuelve a intentar.'
      : error === 'limit'
        ? 'Hubo demasiados intentos. Espera un momento antes de volver a probar.'
        : error === 'unavailable'
          ? 'El acceso no está disponible por ahora. Inténtalo más tarde.'
          : '';
  const field = admin ? 'Contraseña' : 'Código de acceso';
  const attrs = admin
    ? 'autocomplete="current-password" maxlength="256"'
    : 'inputmode="numeric" autocomplete="off" pattern="[0-9]{4,32}" minlength="4" maxlength="32"';
  const markup = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading} · CUATESFARMZ</title><style>
  :root{font:16px/1.5 system-ui,sans-serif;color:#171610;background:#f8f4eb}*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px}main{width:min(100%,450px);background:#fffaf0;border:1px solid #dcd5c7;border-top:5px solid #143c31;padding:clamp(22px,6vw,48px)}.brand{font-size:.76rem;letter-spacing:.18em;font-weight:800;color:#ac231a;margin:0 0 12px}h1{font-size:clamp(2rem,7vw,2.85rem);line-height:1.04;margin:0;text-wrap:balance}p{margin:14px 0 24px;color:#56514a}form,label{display:grid;gap:8px}label{font-weight:700}input,button{width:100%;min-height:48px;font:inherit;border:1px solid #8a847b;border-radius:0;padding:10px 12px;background:#fff;color:#161510}button{margin-top:8px;background:#143c31;border-color:#143c31;color:#fff;font-weight:800;cursor:pointer}button:hover{background:#1d5847}input:focus-visible,button:focus-visible{outline:2px solid #a7251d;outline-offset:3px}[role=alert]{margin:0 0 18px;color:#a7251d;font-weight:700}
  </style><main><p class="brand">CUATESFARMZ</p><h1>${heading}</h1><p>${text}</p>${message ? `<p role="alert">${message}</p>` : ''}<form method="post" action="${ACCESS_ENDPOINT}"><input type="hidden" name="next" value="${next}"><input type="hidden" name="mode" value="${admin ? 'admin' : 'store'}"><label for="code">${field}</label><input id="code" type="password" name="code" ${attrs} required><button type="submit">${admin ? 'Entrar al panel' : 'Entrar a la tienda'}</button></form></main></html>`;
  return new Response(request.method === 'HEAD' ? null : markup, {
    status,
    headers: {
      ...privateAccessHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'same-origin',
      ...(status === 429 ? { 'Retry-After': '900' } : {}),
    },
  });
}

export function isLocalAccess(request: Request) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(
    new URL(request.url).hostname,
  );
}

export function readAccessCookie(request: Request, name: string) {
  return (
    request.headers
      .get('cookie')
      ?.split(';')
      .map((piece) => piece.trim())
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? ''
  );
}

export const guestCookieName = (request: Request) =>
  isLocalAccess(request) ? 'cf_store_local' : '__Host-cf_store';
export const adminAccessCookieName = (request: Request) =>
  isLocalAccess(request) ? 'cf_admin_local' : '__Host-cf_admin';
export const guestTokenPattern = /^[a-f0-9]{32}\.[0-9]{1,12}\.[a-f0-9]{64}$/;

export function accessExempt(request: Request) {
  const { pathname } = new URL(request.url);
  return (
    pathname === ACCESS_ENDPOINT ||
    (request.method === 'POST' &&
      (pathname === '/.netlify/functions/stripe-webhook' ||
        pathname === '/.netlify/functions/admin-session'))
  );
}

export async function storefrontDenial(
  request: Request,
  verify: (adminOnly: boolean) => Promise<number>,
) {
  const url = new URL(request.url);
  if (accessExempt(request)) return null;

  const adminOnly = isAdminPath(url.pathname);
  const admin = /^[a-f0-9]{64}$/.test(
    readAccessCookie(request, adminAccessCookieName(request)),
  );
  const guest = guestTokenPattern.test(
    readAccessCookie(request, guestCookieName(request)),
  );
  let status = 401;
  if (admin || (guest && !adminOnly)) {
    try {
      status = await verify(adminOnly);
    } catch {
      status = 503;
    }
  }
  if (status === 204) return null;
  if (status !== 401) status = 503;

  const navigation =
    (request.method === 'GET' || request.method === 'HEAD') &&
    (request.headers.get('sec-fetch-mode') === 'navigate' ||
      request.headers.get('accept')?.includes('text/html'));
  if (navigation)
    return accessPage(
      request,
      adminOnly,
      status,
      status === 503 ? 'unavailable' : undefined,
    );
  return new Response(null, {
    status,
    headers: { ...privateAccessHeaders, 'X-Cuates-Access-Required': '1' },
  });
}
