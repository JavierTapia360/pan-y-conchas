import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type Stripe from 'stripe';
import { supabaseCa } from '@/netlify/supabase-ca';
import { quoteCheckout } from '@/lib/checkout-quote';
const state = vi.hoisted(() => ({ client: null as pg.Client | null }));
vi.mock('@/netlify/database', () => ({
  database: () => state.client,
  transaction: async (fn: (client: pg.Client) => Promise<unknown>) =>
    fn(state.client!),
}));
import { attachSession, prepareOrder, syncOrder } from '@/netlify/orders';
const enabled = process.env.CUATES_DB_INTEGRATION === 'true';
describe.skipIf(!enabled)(
  'real orders database (all fixtures rolled back)',
  () => {
    beforeAll(async () => {
      state.client = new pg.Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { ca: supabaseCa, rejectUnauthorized: true },
        connectionTimeoutMillis: 10000,
      });
      await state.client.connect();
      await state.client.query('begin');
    });
    afterAll(async () => {
      await state.client?.query('rollback');
      await state.client?.end();
    });
    it('persists contents once, verifies payment and delivery details, and ignores repeated or late events', async () => {
      const quote = quoteCheckout(
        [
          {
            slug: 'cereal-bubblegum-promo',
            presentation: 'bundle',
            quantity: 1,
          },
        ],
        'es',
      );
      const key = randomUUID();
      const order = await prepareOrder(key, quote, 'es');
      expect((await prepareOrder(key, quote, 'es')).id).toBe(order.id);
      expect(
        (
          await state.client!.query(
            'select * from cuates_commerce.order_items where order_id=$1',
            [order.id],
          )
        ).rows,
      ).toMatchObject([
        {
          quantity: 1,
          unit_price_cents: 14434,
          contents: [{ slug: 'cereal-milk' }, { slug: 'bubble-gum' }],
        },
      ]);
      const id = 'cs_test_' + randomUUID().replaceAll('-', '');
      await attachSession(order.id, id);
      const session = {
        id,
        livemode: false,
        metadata: { source: 'cuatesfarmz', order_id: order.id },
        status: 'complete',
        payment_status: 'paid',
        currency: 'usd',
        amount_subtotal: 14434,
        amount_total: 14434,
        total_details: { amount_shipping: 0 },
        payment_intent: 'pi_test_' + randomUUID(),
        customer_details: {
          name: 'QA Ficticio',
          email: 'qa@example.com',
          phone: '+523300000000',
          address: { line1: 'Prueba 1', country: 'MX' },
        },
        collected_information: {
          shipping_details: {
            name: 'QA Destinatario',
            address: {
              line1: 'Prueba 1',
              line2: 'Depto 2',
              city: 'Guadalajara',
              state: 'Jalisco',
              postal_code: '44100',
              country: 'MX',
            },
          },
        },
      } as unknown as Stripe.Checkout.Session;
      await expect(syncOrder({ ...session, amount_total: 1 })).rejects.toThrow(
        'session_order_mismatch',
      );
      const event = {
        id: 'evt_' + randomUUID(),
        type: 'checkout.session.completed',
      };
      expect(await syncOrder(session, event)).toEqual({
        id: order.id,
        paid: true,
      });
      expect(await syncOrder(session, event)).toEqual({
        id: order.id,
        paid: true,
      });
      await syncOrder(
        { ...session, status: 'expired', payment_status: 'unpaid' },
        { id: 'evt_' + randomUUID(), type: 'checkout.session.expired' },
      );
      const row = (
        await state.client!.query(
          'select * from cuates_commerce.orders where id=$1',
          [order.id],
        )
      ).rows[0];
      expect(row).toMatchObject({
        status: 'paid',
        currency: 'usd',
        total_cents: 14434,
        customer_email: 'qa@example.com',
        shipping_name: 'QA Destinatario',
        shipping_address: { line2: 'Depto 2' },
      });
      expect(
        (
          await state.client!.query(
            'select * from cuates_commerce.stripe_events where event_id=$1',
            [event.id],
          )
        ).rowCount,
      ).toBe(1);
    });
    it('prevents the runtime role from reading other schemas or public clients from reading orders', async () => {
      const permissions = (
        await state.client!.query(
          "select has_schema_privilege('anon','cuates_commerce','usage') as anon, has_schema_privilege('authenticated','cuates_commerce','usage') as authenticated, has_table_privilege(current_user,'cuates_commerce.orders','delete') as can_delete",
        )
      ).rows[0];
      expect(permissions).toEqual({
        anon: false,
        authenticated: false,
        can_delete: false,
      });
    });
  },
);
