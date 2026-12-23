import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
const state = vi.hoisted(() => ({
  retrieve: vi.fn(),
  expire: vi.fn(),
  sync: vi.fn(),
  validate: vi.fn(),
}));
vi.mock('stripe', () => ({
  default: class {
    checkout = { sessions: { retrieve: state.retrieve, expire: state.expire } };
  },
}));
vi.mock('@/netlify/stripe-config', () => ({
  stripeConfiguration: () => ({ mode: 'test', secretKey: 'rk_test_fixture' }),
}));
vi.mock('@/netlify/orders', () => ({
  syncOrder: state.sync,
  validateSessionOrder: state.validate,
}));
import { expirePromotionCheckouts } from '@/netlify/promotion-checkouts';
const client = (rows: unknown[]) =>
  ({
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length }),
  }) as unknown as PoolClient;
beforeEach(() => vi.resetAllMocks());
describe('expiring superseded promotion checkouts', () => {
  it('expires only open unpaid sessions and syncs the authoritative Stripe result', async () => {
    state.retrieve.mockResolvedValue({ id: 'cs_test_fixture', status: 'open' });
    state.expire.mockResolvedValue({
      id: 'cs_test_fixture',
      status: 'expired',
    });
    await expirePromotionCheckouts(
      client([{ id: 'fixture', stripe_session_id: 'cs_test_fixture' }]),
      'lupeso',
    );
    expect(state.validate).toHaveBeenCalled();
    expect(state.expire).toHaveBeenCalledWith('cs_test_fixture');
    expect(state.sync).toHaveBeenCalledWith({
      id: 'cs_test_fixture',
      status: 'expired',
    });
  });
  it('synchronizes a completed payment without trying to expire or refund it', async () => {
    state.retrieve.mockResolvedValue({
      id: 'cs_test_fixture',
      status: 'complete',
      payment_status: 'paid',
    });
    await expirePromotionCheckouts(
      client([{ stripe_session_id: 'cs_test_fixture' }]),
      'lupeso',
    );
    expect(state.expire).not.toHaveBeenCalled();
    expect(state.sync).toHaveBeenCalledWith({
      id: 'cs_test_fixture',
      status: 'complete',
      payment_status: 'paid',
    });
  });
  it('fails closed while checkout creation is unfinished or Stripe cannot confirm expiry', async () => {
    await expect(
      expirePromotionCheckouts(client([{ stripe_session_id: null }]), 'lupeso'),
    ).rejects.toThrow('pending_checkout_in_progress');
    expect(state.retrieve).not.toHaveBeenCalled();
    state.retrieve.mockResolvedValue({ id: 'cs_test_fixture', status: 'open' });
    state.expire.mockRejectedValue(new Error('network'));
    await expect(
      expirePromotionCheckouts(
        client([{ stripe_session_id: 'cs_test_fixture' }]),
        'lupeso',
      ),
    ).rejects.toThrow('checkout_cleanup_required');
    expect(state.sync).not.toHaveBeenCalled();
  });
});
