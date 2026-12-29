import { describe, expect, it } from 'vitest';
import createCheckout from '@/netlify/functions/create-checkout';
import checkoutConfig from '@/netlify/functions/checkout-config';
import {
  ONLINE_CHECKOUT_ENABLED,
  PUBLIC_PROMOTIONS_ENABLED,
} from '@/lib/storefront-status';

describe('retired public checkout', () => {
  it('disables new payment sessions even for old saved requests', async () => {
    const request = new Request(
      'https://shop.example/.netlify/functions/create-checkout',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        }),
      },
    );
    const response = await createCheckout(request);
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: 'checkout_disabled' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('reports payments unavailable and keeps public promotions disabled', async () => {
    const response = await checkoutConfig(
      new Request('https://shop.example/.netlify/functions/checkout-config'),
    );
    expect(await response.json()).toEqual({ ready: false, mode: null });
    expect(ONLINE_CHECKOUT_ENABLED).toBe(false);
    expect(PUBLIC_PROMOTIONS_ENABLED).toBe(false);
  });
  it('rejects unsupported methods', async () => {
    expect(
      (
        await createCheckout(
          new Request('https://shop.example/create-checkout'),
        )
      ).status,
    ).toBe(405);
    expect(
      (
        await checkoutConfig(
          new Request('https://shop.example/checkout-config', {
            method: 'POST',
          }),
        )
      ).status,
    ).toBe(405);
  });
});
