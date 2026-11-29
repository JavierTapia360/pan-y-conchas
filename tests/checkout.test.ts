import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Stripe from 'stripe';
const orders = vi.hoisted(() => ({
  prepareOrder: vi.fn(),
  attachSession: vi.fn(),
  syncOrder: vi.fn(),
  validateSessionOrder: vi.fn(),
}));
vi.mock('@/netlify/orders', () => orders);
const calls = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn() }));
vi.mock('stripe', () => ({
  default: class {
    checkout = { sessions: calls };
  },
}));
import createCheckout from '@/netlify/functions/create-checkout';
import verifyCheckout from '@/netlify/functions/verify-checkout';
const origin = 'https://checkout.example';
function request(items: unknown, expectedTotalCents: number) {
  return new Request(`${origin}/.netlify/functions/create-checkout`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({
      items,
      expectedTotalCents,
      language: 'es',
      requestKey: '7ba902b2-f82a-4f3c-88e7-ef70b2c87e02',
    }),
  });
}
describe('Stripe test checkout', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fixture');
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
  it('creates a USD card checkout with required delivery details and free promotion shipping', async () => {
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
    expect(
      params.shipping_options?.[0].shipping_rate_data?.fixed_amount,
    ).toEqual({ amount: 0, currency: 'usd' });
    expect(params.shipping_address_collection?.allowed_countries).toEqual([
      'MX',
      'US',
    ]);
    expect(params.phone_number_collection?.enabled).toBe(true);
    expect(params.adaptive_pricing?.enabled).toBe(false);
    expect(params.allowed_payment_method_types).toEqual(['card']);
    expect(params.cancel_url).toBe(`${origin}/cart?lang=es`);
  });
  it('charges standard shipping once and rejects changed totals before calling Stripe', async () => {
    const items = [{ slug: 'mac-1', presentation: 'oz', quantity: 2 }];
    expect((await createCheckout(request(items, 25698))).status).toBe(200);
    expect(
      calls.create.mock.calls[0][0].shipping_options[0].shipping_rate_data
        .fixed_amount.amount,
    ).toBe(1700);
    calls.create.mockClear();
    expect((await createCheckout(request(items, 1))).status).toBe(409);
    expect(calls.create).not.toHaveBeenCalled();
  });
  it('rejects live credentials and malformed requests', async () => {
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
      expect(await (await verifyCheckout(query())).json()).toMatchObject({
        paid: false,
      });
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
