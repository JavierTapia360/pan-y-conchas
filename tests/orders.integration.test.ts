import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type Stripe from 'stripe';
import { supabaseCa } from '@/netlify/supabase-ca';
import { quoteStockedCheckout } from './fixtures/stocked-catalog';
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
      const quote = quoteStockedCheckout(
        [
          {
            slug: 'christmas-white-gummies-zkittlez',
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
          unit_price_cents: 19199,
          contents: [{ slug: 'white-gummies' }, { slug: 'skittles' }],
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
        amount_subtotal: 19199,
        amount_total: 19199,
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
        total_cents: 19199,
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
    it('keeps the submitted delivery snapshot when Stripe collects only payment', async () => {
      const quote = quoteStockedCheckout(
        [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }],
        'en',
      );
      const delivery = {
        name: 'QA Recipient',
        email: 'qa@example.com',
        phone: '+14155550100',
        country: 'US' as const,
        line1: '123 Test Street',
        line2: 'Apartment 4',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
      };
      const key = randomUUID();
      const order = await prepareOrder(key, quote, 'en', delivery);
      expect((await prepareOrder(key, quote, 'en', delivery)).id).toBe(
        order.id,
      );
      await expect(
        prepareOrder(key, quote, 'en', { ...delivery, line2: 'Apartment 5' }),
      ).rejects.toThrow('checkout_request_changed');
      const id = 'cs_test_' + randomUUID().replaceAll('-', '');
      await attachSession(order.id, id);
      const session = {
        id,
        livemode: false,
        metadata: {
          source: 'cuatesfarmz',
          order_id: order.id,
          delivery_flow: 'address_first_v1',
        },
        status: 'complete',
        payment_status: 'paid',
        currency: 'usd',
        amount_subtotal: 13699,
        amount_total: 13699,
        total_details: { amount_shipping: 0 },
        payment_intent: 'pi_test_' + randomUUID(),
        customer_details: {
          email: 'billing@example.com',
          name: 'Billing Contact',
          address: { line1: 'Billing 1', country: 'US' },
        },
        collected_information: null,
      } as unknown as Stripe.Checkout.Session;
      expect(await syncOrder(session)).toEqual({ id: order.id, paid: true });
      const row = (
        await state.client!.query(
          'select * from cuates_commerce.orders where id=$1',
          [order.id],
        )
      ).rows[0];
      expect(row).toMatchObject({
        status: 'paid',
        shipping_name: delivery.name,
        customer_email: delivery.email,
        customer_phone: delivery.phone,
        shipping_address: { line2: delivery.line2, country: 'US' },
        billing_address: { line1: 'Billing 1' },
      });
    });
    it('stores the sampler at $65 with its complete four-variety packing contents', async () => {
      const quote = quoteStockedCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        'es',
      );
      const order = await prepareOrder(randomUUID(), quote, 'es');
      const stored = (
        await state.client!.query(
          'select total_cents,shipping_cents from cuates_commerce.orders where id=$1',
          [order.id],
        )
      ).rows[0];
      expect(stored).toEqual({ total_cents: 6500, shipping_cents: 0 });
      const item = (
        await state.client!.query(
          'select contents,unit_price_cents from cuates_commerce.order_items where order_id=$1',
          [order.id],
        )
      ).rows[0];
      expect(item.unit_price_cents).toBe(6500);
      expect(
        item.contents.map(
          (c: { slug: string; presentation: string; quantity: number }) => [
            c.slug,
            c.presentation,
            c.quantity,
          ],
        ),
      ).toEqual([
        ['white-gummies', 'sample3_5g', 1],
        ['bubble-gum', 'sample3_5g', 1],
        ['skittles', 'sample3_5g', 1],
        ['cereal-milk', 'sample3_5g', 1],
      ]);
    });
    it.each(['test', 'live'] as const)(
      'persists both Christmas packages and delivery in %s, rejecting cross-mode payment',
      async (mode) => {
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
        const delivery = {
          name: 'QA Christmas Recipient',
          email: 'christmas@example.com',
          phone: '+14155550100',
          country: 'US' as const,
          line1: '123 Test Street',
          line2: 'Apartment 4',
          city: 'San Francisco',
          state: 'CA',
          postalCode: '94105',
        };
        const key = randomUUID();
        const order = await prepareOrder(key, quote, 'es', delivery, mode);
        await expect(
          prepareOrder(
            key,
            quote,
            'es',
            delivery,
            mode === 'test' ? 'live' : 'test',
          ),
        ).rejects.toThrow('checkout_request_changed');
        const session = {
          id: 'cs_' + mode + '_' + randomUUID(),
          livemode: mode === 'live',
          metadata: {
            source: 'cuatesfarmz',
            order_id: order.id,
            delivery_flow: 'address_first_v1',
          },
          status: 'complete',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 75199,
          amount_total: 75199,
          total_details: { amount_shipping: 0 },
          customer_details: { email: 'billing@example.com' },
        } as unknown as Stripe.Checkout.Session;
        await attachSession(order.id, session.id);
        await expect(
          syncOrder({ ...session, livemode: !session.livemode }),
        ).rejects.toThrow('session_order_mismatch');
        await syncOrder(session);
        const stored = (
          await state.client!.query(
            'select * from cuates_commerce.orders where id=$1',
            [order.id],
          )
        ).rows[0];
        expect(stored).toMatchObject({
          mode,
          status: 'paid',
          total_cents: 75199,
          shipping_cents: 0,
          shipping_name: delivery.name,
          customer_email: delivery.email,
          customer_phone: delivery.phone,
          shipping_address: {
            country: 'US',
            state: 'CA',
            postal_code: '94105',
            line2: 'Apartment 4',
          },
        });
        const items = (
          await state.client!.query(
            'select * from cuates_commerce.order_items where order_id=$1 order by line_number',
            [order.id],
          )
        ).rows;
        expect(
          items.map((i) => [
            i.unit_price_cents,
            i.contents.map((c: { slug: string; presentation: string }) => [
              c.slug,
              c.presentation,
            ]),
          ]),
        ).toEqual([
          [
            19199,
            [
              ['white-gummies', 'oz'],
              ['skittles', 'oz'],
            ],
          ],
          [
            56000,
            [
              ['jelly-donut', 'qp'],
              ['bubble-gum', 'qp'],
            ],
          ],
        ]);
      },
    );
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
