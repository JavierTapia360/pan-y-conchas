import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({
  currentAdmin: vi.fn(),
  validCsrf: vi.fn(),
  adminJson: (body: unknown, status = 200) => Response.json(body, { status }),
}));
const storage = vi.hoisted(() => ({
  listOrders: vi.fn(),
  getOrder: vi.fn(),
  updateOrder: vi.fn(),
}));
vi.mock('@/netlify/admin-auth', () => auth);
vi.mock('@/netlify/admin-orders', () => storage);
import orders from '@/netlify/functions/admin-orders';
describe('private order API boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.currentAdmin.mockResolvedValue(null);
    auth.validCsrf.mockReturnValue(false);
  });
  it('never queries orders for an unauthenticated visitor', async () => {
    const r = await orders(
      new Request('https://shop.example/.netlify/functions/admin-orders'),
    );
    expect(r.status).toBe(401);
    expect(storage.listOrders).not.toHaveBeenCalled();
  });
  it('rejects CSRF and leaves all order data unchanged', async () => {
    auth.currentAdmin.mockResolvedValue({ email: 'admin', csrf: 'fixture' });
    const r = await orders(
      new Request(
        'https://shop.example/.netlify/functions/admin-orders?id=1173f87d-5e76-41d7-a5c9-fc6e19d49ef7',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        },
      ),
    );
    expect(r.status).toBe(403);
    expect(storage.updateOrder).not.toHaveBeenCalled();
  });
  it('does not expose database failures', async () => {
    auth.currentAdmin.mockRejectedValue(
      new Error('private database connection detail'),
    );
    const r = await orders(
      new Request('https://shop.example/.netlify/functions/admin-orders'),
    );
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain('private database');
  });
});
afterEach(() => vi.unstubAllEnvs());
