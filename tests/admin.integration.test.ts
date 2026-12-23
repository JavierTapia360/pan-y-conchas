import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { randomUUID, randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';
import { supabaseCa } from '@/netlify/supabase-ca';
import { products } from '@/data/products';
const state = vi.hoisted(() => ({ client: null as pg.Client | null }));
vi.mock('@/netlify/admin-database', () => ({
  adminDatabase: () => state.client,
  adminTransaction: async (fn: (client: pg.Client) => Promise<unknown>) =>
    fn(state.client!),
}));
vi.mock('@/netlify/database', () => ({
  database: () => state.client,
  transaction: async (fn: (client: pg.Client) => Promise<unknown>) =>
    fn(state.client!),
}));
import {
  authenticateAdmin,
  currentAdmin,
  sessionCookie,
  validCsrf,
  revokeSession,
} from '@/netlify/admin-auth';
import { listOrders, getOrder, updateOrder } from '@/netlify/admin-orders';
import catalog from '@/netlify/functions/admin-catalog';
import media from '@/netlify/functions/catalog-media';
import { loadCommerceCatalog } from '@/netlify/commerce-catalog';
import { quoteStockedCheckout } from './fixtures/stocked-catalog';
import { prepareOrder, attachSession, syncOrder } from '@/netlify/orders';
import type Stripe from 'stripe';
import { getPromotion } from '@/data/promotion';
import { quoteCheckout } from '@/lib/checkout-quote';
import { toPromotionCartProduct } from '@/data/catalog-cart';
const paidId = randomUUID(),
  pendingId = randomUUID();
const christmasIds: { id: string; mode: 'test' | 'live' }[] = [];
const password = 'Integration-fixture-Password';
const origin = 'https://shop.example';
let cookie = '',
  csrf = '';
const enabled = process.env.ADMIN_DB_INTEGRATION === 'true';
describe.skipIf(!enabled)(
  'private admin against real Postgres; all fixtures rolled back',
  () => {
    beforeAll(async () => {
      const salt = randomBytes(16).toString('hex');
      vi.stubEnv(
        'ADMIN_PASSWORD_HASH',
        `scrypt$${salt}$${scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }).toString('hex')}`,
      );
      vi.stubEnv('ADMIN_LOGIN_NAME', 'fixture-admin');
      vi.stubEnv('ADMIN_DATABASE_URL', 'configured-fixture');
      state.client = new pg.Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { ca: supabaseCa, rejectUnauthorized: true },
      });
      await state.client.connect();
      await state.client.query('begin');
      for (const [id, status] of [
        [paidId, 'paid'],
        [pendingId, 'pending'],
      ]) {
        await state.client.query(
          `insert into cuates_commerce.orders(id,request_key,quote_hash,language,mode,status,subtotal_cents,shipping_cents,total_cents,shipping_name,customer_name,customer_email,customer_phone,shipping_address) values($1,$2,'fixture','es','test',$3,10000,1700,11700,'QA Destinatario','QA Contacto','qa@example.com','+525512345678',$4)`,
          [
            id,
            randomUUID(),
            status,
            JSON.stringify({
              line1: 'Calle de prueba 1',
              line2: 'Depto 4',
              city: 'CDMX',
              state: 'CDMX',
              postal_code: '06000',
              country: 'MX',
            }),
          ],
        );
        await state.client.query(
          `insert into cuates_commerce.order_items(order_id,line_number,product_slug,product_name,presentation,quantity,unit_price_cents,contents) values($1,0,'mac-1','MAC 1','oz',1,10000,'[]')`,
          [id],
        );
      }
      for (const mode of ['test', 'live'] as const) {
        const quote = quoteStockedCheckout(
          [
            {
              slug: 'christmas-white-gummies-zkittlez',
              presentation: 'bundle',
              quantity: 1,
            },
            {
              slug: 'christmas-jelly-bubblegum-qp',
              presentation: 'bundle',
              quantity: 1,
            },
          ],
          'es',
        );
        const order = await prepareOrder(
          randomUUID(),
          quote,
          'es',
          {
            name: 'QA Christmas Recipient',
            email: 'christmas@example.com',
            phone: '+14155550100',
            country: 'US',
            line1: '123 Test Street',
            line2: 'Apartment 4',
            city: 'San Francisco',
            state: 'CA',
            postalCode: '94105',
          },
          mode,
        );
        christmasIds.push({ id: order.id, mode });
      }
      // Temporary membership exists only inside this rolled-back test transaction.
      await state.client.query('grant cuates_admin_runtime to current_user');
      await state.client.query('set local role cuates_admin_runtime');
    });
    afterAll(async () => {
      await state.client?.query('rollback');
      await state.client?.end();
      vi.unstubAllEnvs();
    });
    it('shows complete Christmas packing contents, contact and US delivery under the proper admin environment', async () => {
      for (const { id, mode } of christmasIds) {
        const list = await listOrders(
          new URL(origin + '?mode=' + mode + '&q=' + id),
        );
        expect(list.orders.map((o) => o.id)).toContain(id);
        const other = await listOrders(
          new URL(
            origin +
              '?mode=' +
              (mode === 'live' ? 'test' : 'live') +
              '&q=' +
              id,
          ),
        );
        expect(other.total).toBe(0);
        const detail = await getOrder(id);
        expect(detail).toMatchObject({
          mode,
          total_cents: 75199,
          shipping_cents: 0,
          shipping_name: 'QA Christmas Recipient',
          customer_email: 'christmas@example.com',
          customer_phone: '+14155550100',
          shipping_address: {
            line1: '123 Test Street',
            line2: 'Apartment 4',
            city: 'San Francisco',
            state: 'CA',
            postal_code: '94105',
            country: 'US',
          },
        });
        expect(detail?.items).toMatchObject([
          {
            product_slug: 'christmas-white-gummies-zkittlez',
            quantity: 1,
            unit_price_cents: 19199,
            contents: [
              { slug: 'white-gummies', presentation: 'oz', quantity: 1 },
              { slug: 'skittles', presentation: 'oz', quantity: 1 },
            ],
          },
          {
            product_slug: 'christmas-jelly-bubblegum-qp',
            quantity: 1,
            unit_price_cents: 56000,
            contents: [
              { slug: 'jelly-donut', presentation: 'qp', quantity: 1 },
              { slug: 'bubble-gum', presentation: 'qp', quantity: 1 },
            ],
          },
        ]);
      }
    });
    it('authenticates, checks CSRF and revokes sessions without trusting browser storage', async () => {
      expect(
        await authenticateAdmin('wrong-password', randomUUID()),
      ).toBeNull();
      const identity = await authenticateAdmin(password, randomUUID());
      if (!identity || 'limited' in identity)
        throw new Error('fixture login failed');
      csrf = identity.csrf;
      cookie = sessionCookie(new Request(origin), identity.token).split(';')[0];
      expect(sessionCookie(new Request(origin), identity.token)).toContain(
        'HttpOnly; Secure; SameSite=Strict',
      );
      const request = new Request(origin, {
        headers: { cookie, origin, 'x-csrf-token': csrf },
      });
      expect((await currentAdmin(request))?.email).toBe('fixture-admin');
      expect(validCsrf(request, { csrf })).toBe(true);
      expect(
        validCsrf(
          new Request('https://shop.example', {
            headers: {
              cookie,
              origin: 'https://evil.example',
              'x-csrf-token': csrf,
            },
          }),
          { csrf },
        ),
      ).toBe(false);
      const disposable = await authenticateAdmin(password, randomUUID());
      if (!disposable || 'limited' in disposable) throw new Error();
      const bye = new Request(origin, {
        headers: {
          cookie: sessionCookie(new Request(origin), disposable.token).split(
            ';',
          )[0],
        },
      });
      await revokeSession(bye);
      expect(await currentAdmin(bye)).toBeNull();
    });
    it('reads contents and address, persists tracking and an audit record, and rejects stale updates', async () => {
      const list = await listOrders(new URL(origin + '?mode=test&q=' + paidId));
      expect(list.orders.some((o) => o.id === paidId)).toBe(true);
      const before = await getOrder(paidId);
      expect(before?.shipping_address?.line2).toBe('Depto 4');
      const patch = {
        expectedVersion: 0,
        status: 'shipped',
        carrier: 'QA Carrier',
        trackingNumber: 'TEST123',
        trackingUrl: 'https://example.com/tracking',
        notes: 'Fixture only',
        delivery: null,
      };
      const updated = await updateOrder(paidId, patch, 'fixture-admin');
      expect(updated).toMatchObject({
        fulfillment_status: 'shipped',
        version: 1,
        tracking_number: 'TEST123',
      });
      expect(updated?.activity[0]).toMatchObject({
        actor: 'fixture-admin',
        next_status: 'shipped',
      });
      await expect(updateOrder(paidId, patch, 'fixture-admin')).rejects.toThrow(
        'version_conflict',
      );
      await expect(
        updateOrder(
          pendingId,
          { ...patch, status: 'preparing' },
          'fixture-admin',
        ),
      ).rejects.toThrow('payment_required');
      await expect(
        updateOrder(
          paidId,
          { ...patch, expectedVersion: 1, trackingNumber: '' },
          'fixture-admin',
        ),
      ).rejects.toThrow('tracking_required');
    });
    it('uses the saved catalog price for the storefront and the server checkout, retaining the video', async () => {
      const product = structuredClone(
        products.find((p) => p.slug === 'mac-1')!,
      );
      const originalVideo = product.video;
      product.prices.oz = 12345;
      product.stocks.oz = 1;
      const existing = (
        await state.client!.query(
          'select version from cuates_commerce.catalog_settings where key=$1',
          ['product:mac-1'],
        )
      ).rows[0];
      const response = await catalog(
        new Request(origin + '/.netlify/functions/admin-catalog', {
          method: 'PUT',
          headers: {
            cookie,
            origin,
            'content-type': 'application/json',
            'x-csrf-token': csrf,
          },
          body: JSON.stringify({
            kind: 'product',
            value: product,
            expectedVersion: existing?.version || 0,
          }),
        }),
      );
      expect(response.status).toBe(200);
      const saved = await loadCommerceCatalog();
      expect(saved.products.find((p) => p.slug === 'mac-1')?.video).toBe(
        originalVideo,
      );
      expect(
        quoteStockedCheckout(
          [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }],
          'en',
          saved,
        ).subtotalCents,
      ).toBe(12345);
    });
    it('saves package availability in both directions without changing individual stock or contents', async () => {
      const before = await loadCommerceCatalog();
      for (const slug of [
        'test-run',
        'christmas-jelly-bubblegum-qp',
        'lupeso',
      ]) {
        let current = await loadCommerceCatalog();
        const original = current.promotions.find((p) => p.slug === slug)!;
        let version = current.versions?.['promotion:' + slug] || 0;
        for (const available of [false, true]) {
          const response = await catalog(
            new Request(origin + '/.netlify/functions/admin-catalog', {
              method: 'PUT',
              headers: {
                cookie,
                origin,
                'content-type': 'application/json',
                'x-csrf-token': csrf,
              },
              body: JSON.stringify({
                kind: 'promotion',
                expectedVersion: version,
                value: {
                  ...original,
                  available,
                  active: true,
                  hidden: false,
                  inventorySource: 'package',
                },
              }),
            }),
          );
          expect(response.status).toBe(200);
          version = ((await response.json()) as { version: number }).version;
          current = await loadCommerceCatalog();
          const saved = current.promotions.find((p) => p.slug === slug)!;
          expect(saved.inventorySource).toBe('package');
          expect(saved.components).toEqual(original.components);
          expect(saved.includedVarieties).toEqual(original.includedVarieties);
          expect(
            toPromotionCartProduct(saved, 'es', current.products).available,
          ).toBe(available);
          const quote = () =>
            quoteCheckout(
              [{ slug, presentation: 'bundle', quantity: 1 }],
              'es',
              current,
            );
          if (available)
            expect(quote().totalCents).toBe(
              saved.priceCents + (saved.shippingIncluded ? 0 : 1700),
            );
          else expect(quote).toThrow('unavailable_item');
        }
      }
      expect((await loadCommerceCatalog()).products).toEqual(before.products);
    });
    it('reserves the single package, permits an idempotent retry, releases expiry and retains paid consumption', async () => {
      await state.client!.query('reset role');
      try {
        const promotion = {
          ...getPromotion('lupeso')!,
          stock: 1,
          stockUpdatedAt: new Date().toISOString(),
        };
        await state.client!.query(
          `insert into cuates_commerce.catalog_settings(key,value,updated_by) values('promotion:lupeso',$1,'fixture') on conflict(key) do update set value=$1`,
          [JSON.stringify(promotion)],
        );
        const catalog = await loadCommerceCatalog({ mode: 'test' });
        const quote = quoteCheckout(
          [{ slug: 'lupeso', presentation: 'bundle', quantity: 1 }],
          'es',
          catalog,
        );
        const delivery = {
          name: 'QA stock fixture',
          email: 'qa@example.com',
          phone: '+14155550100',
          country: 'US' as const,
          line1: '123 Test Street',
          line2: '',
          city: 'San Francisco',
          state: 'CA',
          postalCode: '94105',
        };
        const key = randomUUID();
        const order = await prepareOrder(key, quote, 'es', delivery, 'test');
        expect(
          (await loadCommerceCatalog({ mode: 'test' })).promotions.find(
            (p) => p.slug === 'lupeso',
          )?.remainingStock,
        ).toBe(0);
        await expect(
          prepareOrder(randomUUID(), quote, 'es', delivery, 'test'),
        ).rejects.toThrow('unavailable_item');
        expect(
          (await prepareOrder(key, quote, 'es', delivery, 'test')).id,
        ).toBe(order.id);
        expect(
          (
            await loadCommerceCatalog({ mode: 'test', excludeRequestKey: key })
          ).promotions.find((p) => p.slug === 'lupeso')?.remainingStock,
        ).toBe(1);
        const session = {
          id: 'cs_test_' + randomUUID(),
          livemode: false,
          metadata: {
            source: 'cuatesfarmz',
            order_id: order.id,
            delivery_flow: 'address_first_v1',
          },
          currency: 'usd',
          amount_total: 31700,
          amount_subtotal: 31700,
          total_details: { amount_shipping: 0 },
          status: 'expired',
          payment_status: 'unpaid',
        } as unknown as Stripe.Checkout.Session;
        await attachSession(order.id, session.id);
        await syncOrder(session);
        expect(
          (await loadCommerceCatalog({ mode: 'test' })).promotions.find(
            (p) => p.slug === 'lupeso',
          )?.remainingStock,
        ).toBe(1);
        const paid = await prepareOrder(
          randomUUID(),
          quote,
          'es',
          delivery,
          'test',
        );
        const paidSession = {
          ...session,
          id: 'cs_test_' + randomUUID(),
          metadata: { ...session.metadata, order_id: paid.id },
          status: 'complete',
          payment_status: 'paid',
          payment_intent: 'pi_test_' + randomUUID(),
        } as Stripe.Checkout.Session;
        await attachSession(paid.id, paidSession.id);
        await syncOrder(paidSession);
        await syncOrder({
          ...paidSession,
          status: 'expired',
          payment_status: 'unpaid',
        });
        expect(
          (await loadCommerceCatalog({ mode: 'test' })).promotions.find(
            (p) => p.slug === 'lupeso',
          )?.remainingStock,
        ).toBe(0);
        expect(
          (await loadCommerceCatalog({ mode: 'live' })).promotions.find(
            (p) => p.slug === 'lupeso',
          )?.remainingStock,
        ).toBe(1);
      } finally {
        await state.client!.query('set local role cuates_admin_runtime');
      }
    });
    it('uploads and serves photos while rejecting forged formats and missing CSRF', async () => {
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
        'base64',
      );
      const upload = (body: Buffer, type = 'image/png', token = csrf) =>
        media(
          new Request(origin + '/.netlify/functions/catalog-media', {
            method: 'POST',
            headers: {
              cookie,
              origin,
              'content-type': type,
              'x-csrf-token': token,
            },
            body: new Uint8Array(body),
          }),
        );
      expect((await upload(png, 'image/svg+xml')).status).toBe(415);
      expect((await upload(Buffer.from('not an image'))).status).toBe(400);
      expect((await upload(png, 'image/png', '')).status).toBe(403);
      const response = await upload(png);
      expect(response.status).toBe(200);
      const result = (await response.json()) as { url: string };
      const served = await media(new Request(origin + result.url));
      expect(served.headers.get('content-type')).toBe('image/png');
      expect(Buffer.from(await served.arrayBuffer())).toEqual(png);
    });
    it('limits guessing attempts and denies direct payment mutation and public order access', async () => {
      const peer = randomUUID();
      for (let i = 0; i < 10; i++)
        expect(await authenticateAdmin('incorrect', peer)).toBeNull();
      expect(await authenticateAdmin(password, peer)).toEqual({
        limited: true,
      });
      const permissions = (
        await state.client!.query(
          `select has_table_privilege(current_user,'cuates_commerce.orders','update') as can_change_payment,has_schema_privilege('anon','cuates_commerce','usage') as public_access`,
        )
      ).rows[0];
      expect(permissions).toEqual({
        can_change_payment: false,
        public_access: false,
      });
    }, 20000);
  },
);
