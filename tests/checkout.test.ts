import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Stripe from 'stripe';
const orders = vi.hoisted(() => ({
  prepareOrder: vi.fn(),
  attachSession: vi.fn(),
  syncOrder: vi.fn(),
  validateSessionOrder: vi.fn(),
}));
vi.mock('@/netlify/orders', () => orders);
const calls = vi.hoisted(() => ({
  create: vi.fn(),
  retrieve: vi.fn(),
  account: vi.fn(),
}));
vi.mock('stripe', () => ({
  default: class {
    checkout = { sessions: calls };
    rawRequest = calls.account;
  },
}));
vi.mock('@/netlify/commerce-catalog', async () => ({
  loadCommerceCatalog: async () =>
    (await import('@/lib/catalog-settings')).defaultCommerceCatalog(),
}));
import createCheckout from '@/netlify/functions/create-checkout';
import verifyCheckout from '@/netlify/functions/verify-checkout';
const origin = 'https://checkout.example';
const delivery = {
  name: 'QA Recipient',
  email: 'qa@example.com',
  phone: '+14155550100',
  country: 'US',
  line1: 'Prueba 123',
  line2: 'Depto 4',
  city: 'San Francisco',
  state: 'CA',
  postalCode: '94105',
};
function request(items: unknown, expectedTotalCents: number) {
  return new Request(`${origin}/.netlify/functions/create-checkout`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({
      items,
      expectedTotalCents,
      language: 'es',
      delivery,
      requestKey: '7ba902b2-f82a-4f3c-88e7-ef70b2c87e02',
    }),
  });
}
describe('Stripe test checkout', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fixture');
    vi.stubEnv('STRIPE_MODE', 'test');
    calls.account.mockReset();
    Object.values(orders).forEach((mock) => mock.mockReset());
    orders.prepareOrder.mockResolvedValue({
      id: '7ba902b2-f82a-4f3c-88e7-ef70b2c87e02',
      stripe_session_id: null,
    });
    orders.attachSession.mockResolvedValue(undefined);
    orders.syncOrder.mockImplementation(async (session) => ({
      id: 'order-fixture',
      paid:
        !session.livemode &&
        session.metadata?.source === 'cuatesfarmz' &&
        session.payment_status === 'paid' &&
        session.status === 'complete',
    }));
    calls.create.mockReset();
    calls.retrieve.mockReset();
    calls.create.mockResolvedValue({
      url: 'https://checkout.stripe.com/c/pay/test_fixture',
    });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('charges exactly $65 USD for Test Run and sends four explicit 3.5 g portions to the order backend', async () => {
    const response = await createCheckout(
      request(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        6500,
      ),
    );
    expect(response.status).toBe(200);
    const params = calls.create.mock
      .calls[0][0] as Stripe.Checkout.SessionCreateParams;
    expect(
      params.line_items?.map((line) => line.price_data?.unit_amount),
    ).toEqual([6500, 0]);
    expect(params.line_items?.[0].price_data?.currency).toBe('usd');
    const quote = orders.prepareOrder.mock.calls[0][1];
    expect(quote).toMatchObject({
      subtotalCents: 6500,
      shippingCents: 0,
      totalCents: 6500,
    });
    expect(quote.lines[0].contents).toHaveLength(4);
    expect(
      quote.lines[0].contents.every(
        (component: { presentation: string }) =>
          component.presentation === 'sample3_5g',
      ),
    ).toBe(true);
    expect(params.shipping_address_collection).toBeUndefined();
  });
  it('creates a payment-only USD checkout after saving delivery, with free promotion shipping', async () => {
    const response = await createCheckout(
      request(
        [
          {
            slug: 'cereal-bubblegum-promo',
            presentation: 'bundle',
            quantity: 1,
          },
        ],
        14434,
      ),
    );
    expect(response.status).toBe(200);
    const params = calls.create.mock
      .calls[0][0] as Stripe.Checkout.SessionCreateParams;
    expect(params.line_items?.[0].price_data).toMatchObject({
      currency: 'usd',
      unit_amount: 14434,
    });
    expect(params.shipping_options).toBeUndefined();
    expect(params.line_items?.at(-1)?.price_data).toMatchObject({
      unit_amount: 0,
      product_data: { name: 'Envío gratis' },
    });
    expect(params.shipping_address_collection).toBeUndefined();
    expect(params.phone_number_collection).toBeUndefined();
    expect(params.customer_email).toBe(delivery.email);
    expect(params.payment_intent_data?.shipping).toMatchObject({
      name: delivery.name,
      phone: delivery.phone,
      address: { country: 'US', line2: 'Depto 4', postal_code: '94105' },
    });
    expect(orders.prepareOrder).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Object),
      'es',
      delivery,
      'test',
    );
    expect(params.adaptive_pricing?.enabled).toBe(false);
    expect(params.allowed_payment_method_types).toBeUndefined();
    expect(params).not.toHaveProperty('payment_method_types');
    expect(params.cancel_url).toBe(`${origin}/cart?step=delivery&lang=es`);
  });
  it('rejects missing delivery before creating an order or Stripe session', async () => {
    const valid = request(
      [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }],
      13699,
    );
    const payload = (await valid.json()) as Record<string, unknown>;
    delete payload.delivery;
    const response = await createCheckout(
      new Request(valid.url, {
        method: 'POST',
        headers: valid.headers,
        body: JSON.stringify(payload),
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_delivery' });
    expect(orders.prepareOrder).not.toHaveBeenCalled();
    expect(calls.create).not.toHaveBeenCalled();
  });
  it('rejects non-US destinations and invalid states before saving orders', async () => {
    for (const patch of [
      { country: 'MX' },
      { state: 'CDMX' },
      { postalCode: '1234' },
    ]) {
      const valid = request(
        [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }],
        13699,
      );
      const payload = (await valid.json()) as Record<string, unknown>;
      const response = await createCheckout(
        new Request(valid.url, {
          method: 'POST',
          headers: valid.headers,
          body: JSON.stringify({
            ...payload,
            delivery: { ...delivery, ...patch },
          }),
        }),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'invalid_delivery' });
    }
    expect(orders.prepareOrder).not.toHaveBeenCalled();
    expect(calls.create).not.toHaveBeenCalled();
  });
  it('charges standard shipping once and rejects changed totals before calling Stripe', async () => {
    const items = [{ slug: 'mac-1', presentation: 'oz', quantity: 2 }];
    expect((await createCheckout(request(items, 25698))).status).toBe(200);
    expect(
      calls.create.mock.calls[0][0].line_items.at(-1).price_data.unit_amount,
    ).toBe(1700);
    calls.create.mockClear();
    expect((await createCheckout(request(items, 1))).status).toBe(409);
    expect(calls.create).not.toHaveBeenCalled();
  });
  it('rejects an accidental live key in test mode and malformed requests', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_fixture');
    expect((await createCheckout(request([], 0))).status).toBe(503);
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fixture');
    expect(
      (
        await createCheckout(
          new Request(`${origin}/.netlify/functions/create-checkout`, {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
            body: 'null',
          }),
        )
      ).status,
    ).toBe(400);
  });
  it('creates live orders only for the expected account with active card payments', async () => {
    vi.stubEnv('STRIPE_MODE', 'live');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_fixture');
    vi.stubEnv('STRIPE_ACCOUNT_ID', 'acct_expected');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_live_fixture');
    const items = [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }];
    for (const account of [
      {
        id: 'acct_wrong',
        charges_enabled: true,
        capabilities: { card_payments: 'active' },
      },
      {
        id: 'acct_expected',
        charges_enabled: false,
        capabilities: { card_payments: 'inactive' },
      },
    ]) {
      calls.account.mockResolvedValue(account);
      expect((await createCheckout(request(items, 6500))).status).toBe(503);
    }
    expect(orders.prepareOrder).not.toHaveBeenCalled();
    calls.account.mockResolvedValue({
      id: 'acct_expected',
      charges_enabled: true,
      capabilities: { card_payments: 'active' },
    });
    expect((await createCheckout(request(items, 6500))).status).toBe(200);
    expect(calls.account).toHaveBeenLastCalledWith('GET', '/v1/account');
    expect(orders.prepareOrder).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ totalCents: 6500 }),
      'es',
      delivery,
      'live',
    );
  });
  it('verifies a live session in live mode and rejects a test session ID', async () => {
    vi.stubEnv('STRIPE_MODE', 'live');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_fixture');
    vi.stubEnv('STRIPE_ACCOUNT_ID', 'acct_expected');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_live_fixture');
    orders.syncOrder.mockResolvedValue({ id: 'live-order', paid: true });
    calls.retrieve.mockResolvedValue({ status: 'complete', livemode: true });
    const live = await verifyCheckout(
      new Request(
        `${origin}/.netlify/functions/verify-checkout?session_id=cs_live_fixture12345`,
      ),
    );
    expect(await live.json()).toMatchObject({ paid: true, livemode: true });
    calls.retrieve.mockClear();
    expect(
      (
        await verifyCheckout(
          new Request(
            `${origin}/.netlify/functions/verify-checkout?session_id=cs_test_fixture12345`,
          ),
        )
      ).status,
    ).toBe(400);
    expect(calls.retrieve).not.toHaveBeenCalled();
  });
  it('reuses an open checkout and rejects a finished session without creating another charge', async () => {
    orders.prepareOrder.mockResolvedValue({
      id: '7ba902b2-f82a-4f3c-88e7-ef70b2c87e02',
      stripe_session_id: 'cs_test_existing',
    });
    const items = [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }];
    calls.retrieve.mockResolvedValue({
      id: 'cs_test_existing',
      status: 'open',
      url: 'https://checkout.stripe.com/c/pay/existing',
    });
    expect(
      await (await createCheckout(request(items, 13699))).json(),
    ).toMatchObject({
      sessionId: 'cs_test_existing',
    });
    calls.retrieve.mockResolvedValue({ status: 'expired' });
    expect(await (await createCheckout(request(items, 13699))).json()).toEqual({
      error: 'checkout_finished',
    });
    expect(calls.create).not.toHaveBeenCalled();
  });
  it('does not confirm payment when the order cannot be saved', async () => {
    calls.retrieve.mockResolvedValue({
      status: 'complete',
      payment_status: 'paid',
      livemode: false,
    });
    orders.syncOrder.mockRejectedValue(new Error('database unavailable'));
    const response = await verifyCheckout(
      new Request(
        `${origin}/.netlify/functions/verify-checkout?session_id=cs_test_fixture12345`,
      ),
    );
    expect(response.ok).toBe(false);
    expect(await response.json()).not.toHaveProperty('paid', true);
  });
  it('confirms only a completed, paid session belonging to this storefront', async () => {
    const query = () =>
      new Request(
        `${origin}/.netlify/functions/verify-checkout?session_id=cs_test_fixture12345`,
      );
    for (const session of [
      {
        livemode: false,
        status: 'open',
        payment_status: 'unpaid',
        metadata: { source: 'cuatesfarmz' },
      },
      {
        livemode: false,
        status: 'complete',
        payment_status: 'paid',
        metadata: { source: 'other' },
      },
      {
        livemode: true,
        status: 'complete',
        payment_status: 'paid',
        metadata: { source: 'cuatesfarmz' },
      },
    ]) {
      calls.retrieve.mockResolvedValue(session);
      const response = await verifyCheckout(query());
      if (session.livemode) expect(response.status).toBe(400);
      else expect(await response.json()).toMatchObject({ paid: false });
    }
    calls.retrieve.mockResolvedValue({
      livemode: false,
      status: 'complete',
      payment_status: 'paid',
      metadata: { source: 'cuatesfarmz' },
    });
    expect(await (await verifyCheckout(query())).json()).toMatchObject({
      paid: true,
    });
  });
});

describe('checkout return cart protection', () => {
  it('preserves a newer cart or a previously consumed checkout', async () => {
    const { cartMatchesCheckout } = await import('@/lib/checkout-return');
    const purchased = [
      { slug: 'mac-1', presentation: 'oz' as const, quantity: 1 },
    ];
    expect(cartMatchesCheckout(purchased, JSON.stringify(purchased))).toBe(
      true,
    );
    expect(cartMatchesCheckout(purchased, null)).toBe(false);
    expect(
      cartMatchesCheckout(
        [{ ...purchased[0], quantity: 2 }],
        JSON.stringify(purchased),
      ),
    ).toBe(false);
    expect(cartMatchesCheckout(purchased, 'invalid')).toBe(false);
  });
});
