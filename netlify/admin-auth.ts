import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { adminDatabase } from './admin-database';
const duration = 4 * 60 * 60;
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const localHost = (request: Request) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname);
export function adminConfigured() {
  return Boolean(
    process.env.ADMIN_DATABASE_URL &&
    /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(
      process.env.ADMIN_PASSWORD_HASH || '',
    ),
  );
}
export function sameOrigin(request: Request) {
  return (
    request.headers.get('origin') === new URL(request.url).origin &&
    request.headers.get('sec-fetch-site') !== 'cross-site'
  );
}
export const adminJson = (
  body: unknown,
  status = 200,
  headers: HeadersInit = {},
) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store, private',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...Object.fromEntries(new Headers(headers)),
    },
  });
export function sessionCookie(request: Request, token: string, clear = false) {
  const secure = !localHost(request);
  return `${secure ? '__Host-cf_admin' : 'cf_admin_local'}=${token}; HttpOnly; ${secure ? 'Secure; ' : ''}SameSite=Strict; Path=/; Max-Age=${clear ? 0 : duration}`;
}
function sessionToken(request: Request) {
  const name = localHost(request) ? 'cf_admin_local' : '__Host-cf_admin';
  const value = request.headers
    .get('cookie')
    ?.split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(name + '='))
    ?.slice(name.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}
export async function currentAdmin(request: Request) {
  if (!adminConfigured()) return null;
  const token = sessionToken(request);
  if (!token) return null;
  const result = await adminDatabase().query<{ email: string; csrf: string }>(
    `select email,csrf from cuates_commerce.admin_sessions where token_hash=$1 and expires_at>now() and revoked_at is null and credential_fingerprint=$2`,
    [digest(token), digest(process.env.ADMIN_PASSWORD_HASH!)],
  );
  const identity = result.rows[0];
  if (
    !identity ||
    identity.email !==
      (process.env.ADMIN_LOGIN_NAME || 'administrador').toLowerCase()
  )
    return null;
  return identity;
}
export function validCsrf(request: Request, identity: { csrf: string }) {
  const token = request.headers.get('x-csrf-token') || '';
  return (
    sameOrigin(request) &&
    /^[a-f0-9]{64}$/.test(token) &&
    token.length === identity.csrf.length &&
    timingSafeEqual(Buffer.from(token), Buffer.from(identity.csrf))
  );
}
export async function revokeSession(request: Request) {
  const token = sessionToken(request);
  if (token)
    await adminDatabase().query(
      'update cuates_commerce.admin_sessions set revoked_at=now() where token_hash=$1',
      [digest(token)],
    );
}
export async function authenticateAdmin(password: string, peer: string) {
  const email = (process.env.ADMIN_LOGIN_NAME || 'administrador').toLowerCase();
  const key = digest(peer);
  const attempt = await adminDatabase().query<{ attempts: number }>(
    `insert into cuates_commerce.admin_login_limits(bucket_key,attempts,expires_at) values($1,1,now()+interval '15 minutes') on conflict(bucket_key) do update set attempts=case when admin_login_limits.expires_at<now() then 1 else admin_login_limits.attempts+1 end, expires_at=case when admin_login_limits.expires_at<now() then now()+interval '15 minutes' else admin_login_limits.expires_at end returning attempts`,
    [key],
  );
  if (attempt.rows[0].attempts > 10) return { limited: true } as const;
  const [, salt, hash] = process.env.ADMIN_PASSWORD_HASH!.split('$');
  const candidate = await new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 },
      (error, result) => (error ? reject(error) : resolve(result)),
    ),
  );
  if (!timingSafeEqual(candidate, Buffer.from(hash, 'hex'))) return null;
  const token = randomBytes(32).toString('hex'),
    csrf = randomBytes(32).toString('hex');
  await adminDatabase().query(
    `insert into cuates_commerce.admin_sessions(token_hash,email,csrf,credential_fingerprint,expires_at) values($1,$2,$3,$4,now()+interval '4 hours')`,
    [
      digest(token),
      email.toLowerCase(),
      csrf,
      digest(process.env.ADMIN_PASSWORD_HASH!),
    ],
  );
  return { token, csrf, email: email.toLowerCase() } as const;
}
