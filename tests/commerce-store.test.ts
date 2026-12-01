import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultCommerceCatalog } from '@/lib/catalog-settings';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});
describe('shared catalog editor consistency', () => {
  it('keeps a completed edit when an older background refresh finishes later', async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal('window', { dispatchEvent });
    const initial = defaultCommerceCatalog();
    let finishRefresh!: (response: Response) => void;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json(initial))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            finishRefresh = resolve;
          }),
      )
      .mockResolvedValueOnce(Response.json({ csrf: 'fixture' }));
    const changed = structuredClone(initial.products[0]);
    changed.prices.oz = 12345;
    fetcher.mockResolvedValueOnce(
      Response.json({ value: changed, version: 1 }),
    );
    vi.stubGlobal('fetch', fetcher);
    const store = await import('@/lib/commerce-store');
    await store.fetchCommerceCatalog();
    const delayedRefresh = store.fetchCommerceCatalog();
    await store.saveCommerceSetting('product', changed, 0);
    finishRefresh(Response.json(initial));
    const refreshed = await delayedRefresh;
    expect(
      refreshed.products.find((p) => p.slug === changed.slug)?.prices.oz,
    ).toBe(12345);
    expect(
      store.currentCommerceCatalog().versions?.['product:' + changed.slug],
    ).toBe(1);
  });
  it('preserves the current catalog on a stale edit and notifies an expired session', async () => {
    vi.stubGlobal('window', { dispatchEvent: vi.fn() });
    const initial = defaultCommerceCatalog();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json(initial))
      .mockResolvedValueOnce(Response.json({ csrf: 'fixture' }))
      .mockResolvedValueOnce(
        Response.json({ error: 'version_conflict' }, { status: 409 }),
      );
    vi.stubGlobal('fetch', fetcher);
    const store = await import('@/lib/commerce-store');
    await store.fetchCommerceCatalog();
    await expect(
      store.saveCommerceSetting('product', initial.products[0], 0),
    ).rejects.toThrow('version_conflict');
    expect(store.currentCommerceCatalog()).toEqual(initial);
    fetcher.mockResolvedValueOnce(
      Response.json({ error: 'unauthorized' }, { status: 401 }),
    );
    await expect(
      store.saveCommerceSetting('product', initial.products[0], 0),
    ).rejects.toThrow('session_expired');
    expect(window.dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'cf-admin-unauthorized' }),
    );
  });
});
