import {
  ACCESS_ENDPOINT,
  accessExempt,
  privateAccessHeaders,
  storefrontDenial,
} from '../storefront-gate.ts';

type EdgeContext = {
  next(options?: { sendConditionalRequest?: boolean }): Promise<Response>;
};

export default async function storefrontGate(
  request: Request,
  context: EdgeContext,
) {
  const denied = await storefrontDenial(request, async (adminOnly) => {
    const url = new URL(ACCESS_ENDPOINT, request.url);
    url.searchParams.set('check', adminOnly ? 'admin' : 'store');
    const result = await fetch(url, {
      headers: { cookie: request.headers.get('cookie') ?? '' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    return result.status;
  });
  if (denied) return denied;
  if (accessExempt(request)) return context.next();
  const response = await context.next({ sendConditionalRequest: true });
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(privateAccessHeaders))
    headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export const config = { path: '/*', onError: 'fail' };
