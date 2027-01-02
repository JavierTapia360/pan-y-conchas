import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import {
  ACCESS_COOKIE_AGE,
  guestCookieName,
  guestTokenPattern,
  isLocalAccess,
  readAccessCookie,
} from './storefront-gate';

export type AccessState = {
  version: string;
  codeHash: string;
  sessionKey: string;
  updatedAt: string;
};

export interface AccessStore {
  read(): Promise<AccessState | null>;
  takeAttempt(version: string, ip: string): Promise<boolean>;
  replace(
    next: AccessState,
    previous: string | null,
    actor: string,
  ): Promise<boolean>;
}

const derive = promisify(scrypt);
const hashCode = (code: string, salt: string) =>
  derive(code, salt, 64) as Promise<Buffer>;

export async function makeAccessState(code: string): Promise<AccessState> {
  const salt = randomBytes(16).toString('hex');
  const hash = await hashCode(code, salt);
  return {
    version: randomBytes(16).toString('hex'),
    codeHash: `${salt}:${hash.toString('hex')}`,
    sessionKey: randomBytes(32).toString('hex'),
    updatedAt: new Date().toISOString(),
  };
}

export const generateAccessCode = () =>
  String(randomInt(10_000_000_000)).padStart(10, '0');

export async function codeMatches(code: string, state: AccessState) {
  if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(state.codeHash)) return false;
  const [salt, hash] = state.codeHash.split(':');
  return timingSafeEqual(await hashCode(code, salt), Buffer.from(hash, 'hex'));
}

export const attemptKey = (version: string, scope: string) =>
  createHash('sha256').update(`${version}:${scope}`).digest('hex');

function sign(value: string, key: string) {
  return createHmac('sha256', Buffer.from(key, 'hex'))
    .update(value)
    .digest('hex');
}

export function issueGuestCookie(
  request: Request,
  state: AccessState,
  now = Date.now(),
) {
  const expiry = Math.floor(now / 1000) + ACCESS_COOKIE_AGE;
  const value = `${randomBytes(16).toString('hex')}.${expiry}`;
  const signature = sign(value, state.sessionKey);
  return `${guestCookieName(request)}=${value}.${signature}; Path=/; HttpOnly; ${isLocalAccess(request) ? '' : 'Secure; '}SameSite=Lax; Max-Age=${ACCESS_COOKIE_AGE}`;
}

export function guestSessionValid(
  request: Request,
  state: AccessState,
  now = Date.now(),
) {
  const token = readAccessCookie(request, guestCookieName(request));
  if (
    !guestTokenPattern.test(token) ||
    !/^[a-f0-9]{64}$/.test(state.sessionKey)
  )
    return false;
  const [nonce, expiry, signature] = token.split('.');
  if (Number(expiry) <= Math.floor(now / 1000)) return false;
  const expected = sign(`${nonce}.${expiry}`, state.sessionKey);
  return timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expected, 'hex'),
  );
}
