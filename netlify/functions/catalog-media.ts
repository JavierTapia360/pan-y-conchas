import { randomUUID } from 'node:crypto';
import { adminJson, currentAdmin, validCsrf } from '../admin-auth';
import { adminDatabase } from '../admin-database';
import { database } from '../database';
export default async function media(request: Request) {
  if (request.method === 'GET') {
    const id = new URL(request.url).searchParams.get('id');
    if (!id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
      return new Response(null, { status: 404 });
    try {
      const row = (
        await database().query(
          'select content_type,data from cuates_commerce.catalog_media where id=$1',
          [id],
        )
      ).rows[0];
      return row
        ? new Response(new Uint8Array(row.data), {
            headers: {
              'Content-Type': row.content_type,
              'Cache-Control': 'public,max-age=31536000,immutable',
              'X-Content-Type-Options': 'nosniff',
              'Content-Security-Policy': "default-src 'none'; sandbox",
            },
          })
        : new Response(null, { status: 404 });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  if (request.method !== 'POST')
    return adminJson({ error: 'method_not_allowed' }, 405);
  try {
    const identity = await currentAdmin(request);
    if (!identity) return adminJson({ error: 'unauthorized' }, 401);
    if (!validCsrf(request, identity))
      return adminJson({ error: 'invalid_csrf' }, 403);
    const type = request.headers.get('content-type') || '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(type))
      return adminJson({ error: 'unsupported_image' }, 415);
    const declared = Number(request.headers.get('content-length'));
    if (declared > 4194304) return adminJson({ error: 'image_too_large' }, 413);
    const bytes = Buffer.from(await request.arrayBuffer());
    if (!bytes.length || bytes.length > 4194304)
      return adminJson({ error: 'image_too_large' }, 413);
    const signature =
      type === 'image/png'
        ? bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : type === 'image/jpeg'
          ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          : bytes.subarray(0, 4).toString() === 'RIFF' &&
            bytes.subarray(8, 12).toString() === 'WEBP';
    if (!signature) return adminJson({ error: 'invalid_image' }, 400);
    const id = randomUUID();
    await adminDatabase().query(
      'insert into cuates_commerce.catalog_media(id,filename,content_type,data,created_by) values($1,$2,$3,$4,$5)',
      [id, 'catalog-' + id, type, bytes, identity.email],
    );
    return adminJson({ url: `/.netlify/functions/catalog-media?id=${id}` });
  } catch {
    return adminJson({ error: 'admin_unavailable' }, 503);
  }
}
