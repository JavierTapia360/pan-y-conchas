import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const calls = vi.hoisted(() => ({ retrieve: vi.fn(), sync: vi.fn() }));
vi.mock('@/netlify/orders', () => ({ syncOrder: calls.sync }));
vi.mock('stripe', async (importOriginal) => {
  const real = await importOriginal<typeof import('stripe')>();
  return {
    default: class {
      webhooks = new real.default('sk_test_fixture').webhooks;
      checkout = { sessions: { retrieve: calls.retrieve } };
    },
  };
});
import webhook from '@/netlify/functions/stripe-webhook';
const secret = 'whsec_test_fixture';
function signed(type = 'checkout.session.completed', valid = true) {
  const body = JSON.stringify({
    id: 'evt_fixture',
    type,
    livemode: false,
    data: { object: { id: 'cs_test_fixture' } },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
  return new Request(
    'https://checkout.example/.netlify/functions/stripe-webhook',
    {
      method: 'POST',
      headers: {
        'stripe-signature': `t=${timestamp},v1=${valid ? signature : 'wrong'}`,
      },
      body,
    },
  );
}
describe('signed Stripe webhook', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_fixture');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', secret);
    calls.retrieve.mockReset();
    calls.sync.mockReset();
    calls.retrieve.mockResolvedValue({ id: 'cs_test_fixture' });
    calls.sync.mockResolvedValue({ paid: true });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('rejects forged signatures without database writes', async () => {
    expect((await webhook(signed(undefined, false))).status).toBe(400);
    expect(calls.sync).not.toHaveBeenCalled();
  });
  it('retrieves the authoritative session and saves before acknowledging', async () => {
    expect((await webhook(signed())).status).toBe(200);
    expect(calls.retrieve).toHaveBeenCalledWith('cs_test_fixture');
    expect(calls.sync).toHaveBeenCalledWith(
      { id: 'cs_test_fixture' },
      { id: 'evt_fixture', type: 'checkout.session.completed' },
    );
  });
  it('requests a Stripe retry when the database is unavailable', async () => {
    calls.sync.mockRejectedValue(new Error('database unavailable'));
    expect((await webhook(signed())).status).toBe(500);
  });
  it('ignores unrelated events', async () => {
    expect((await webhook(signed('customer.created'))).status).toBe(200);
    expect(calls.sync).not.toHaveBeenCalled();
  });
});
