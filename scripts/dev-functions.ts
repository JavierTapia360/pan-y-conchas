// Local counterpart of Netlify Functions; listens only on loopback.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
for (const filename of [
  '.env.orders-runtime',
  '.env.admin-local',
  '.env.stripe-local',
])
  if (existsSync(filename)) process.loadEnvFile(filename);
const handlers = {
  'checkout-config': (await import('../netlify/functions/checkout-config'))
    .default,
  'admin-session': (await import('../netlify/functions/admin-session')).default,
  'admin-orders': (await import('../netlify/functions/admin-orders')).default,
  'admin-catalog': (await import('../netlify/functions/admin-catalog')).default,
  'catalog-media': (await import('../netlify/functions/catalog-media')).default,
  'storefront-catalog': (
    await import('../netlify/functions/storefront-catalog')
  ).default,
  'create-checkout': (await import('../netlify/functions/create-checkout'))
    .default,
  'verify-checkout': (await import('../netlify/functions/verify-checkout'))
    .default,
};
createServer(async (req, res) => {
  try {
    const name = new URL(req.url || '/', 'http://localhost').pathname
      .split('/')
      .at(-1) as keyof typeof handlers;
    if (!Object.hasOwn(handlers, name)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 4200000) {
        res.writeHead(413);
        res.end();
        return;
      }
      chunks.push(Buffer.from(chunk));
    }
    const method = req.method || 'GET';
    const request = new Request(
      'http://' + (req.headers.host || 'localhost:33003') + (req.url || '/'),
      {
        method,
        headers: req.headers as HeadersInit,
        ...(method === 'GET' || method === 'HEAD'
          ? {}
          : { body: Buffer.concat(chunks) }),
      },
    );
    const response = await handlers[name](request, {
      ip: req.socket.remoteAddress,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ error: 'local_functions_unavailable' }));
  }
}).listen(33003, '127.0.0.1', () =>
  console.log('Local private functions ready on loopback port 33003.'),
);
