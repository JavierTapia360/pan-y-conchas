import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPromotion } from '@/data/promotion';
import { products } from '@/data/products';
import { promotionMedia } from '@/lib/promotion-media';
import {
  quoteStockedCheckout,
  stockedCatalog,
} from './fixtures/stocked-catalog';
import { promotionPrice } from '@/netlify/promotion-prices';
import type Stripe from 'stripe';
import { stripeConfiguration } from '@/netlify/stripe-config';
const cases = [
  {
    slug: 'christmas-white-gummies-zkittlez-qp',
    price: 59200,
    varieties: ['skittles', 'white-gummies'],
    presentation: 'qp',
  },
  {
    slug: 'christmas-white-gummies-zkittlez',
    price: 19199,
    varieties: ['white-gummies', 'skittles'],
    presentation: 'oz',
  },
  {
    slug: 'christmas-jelly-bubblegum-qp',
    price: 56000,
    varieties: ['jelly-donut', 'bubble-gum'],
    presentation: 'qp',
  },
];
describe.each(cases)(
  'Christmas bundle $slug',
  ({ slug, price, varieties, presentation }) => {
    it('quotes the exact USD price and free shipping with correct packing quantities', () => {
      const quote = quoteStockedCheckout(
        [{ slug, presentation: 'bundle', quantity: 2 }],
        'es',
      );
      expect(quote).toMatchObject({
        subtotalCents: price * 2,
        totalCents: price * 2,
        shippingCents: 0,
      });
      expect(
        quote.lines[0].contents?.map((c) => [
          c.slug,
          c.presentation,
          c.quantity,
        ]),
      ).toEqual(varieties.map((s) => [s, presentation, 1]));
    });
    it('shows the poster, exactly three photos per variety and both original videos', () => {
      const media = promotionMedia(getPromotion(slug)!, products);
      expect(media).toHaveLength(9);
      expect(media.map((m) => m.kind)).toEqual([
        'cover',
        'photo',
        'photo',
        'photo',
        'photo',
        'photo',
        'photo',
        'video',
        'video',
      ]);
      for (const variety of varieties) {
        expect(
          media.filter((m) => m.kind === 'photo' && m.productSlug === variety),
        ).toHaveLength(3);
        expect(
          media.find((m) => m.kind === 'video' && m.productSlug === variety)
            ?.src,
        ).toBe(products.find((p) => p.slug === variety)?.video);
      }
    });
    it('rejects packages whose components exceed available stock', () => {
      const catalog = stockedCatalog();
      catalog.products.find((p) => p.slug === varieties[0])!.stocks[
        presentation as 'oz' | 'qp'
      ] = 1;
      expect(() =>
        quoteStockedCheckout(
          [{ slug, presentation: 'bundle', quantity: 2 }],
          'es',
          catalog,
        ),
      ).toThrow('unavailable_item');
    });
  },
);
describe('registered Stripe bundle prices', () => {
  it('reuses an existing product and validated price without duplicates', async () => {
    const line = quoteStockedCheckout(
      [{ slug: cases[0].slug, presentation: 'bundle', quantity: 1 }],
      'en',
    ).lines[0];
    const id = 'cuates_christmas_white_gummies_zkittlez_qp';
    const stripe = {
      products: {
        retrieve: vi.fn().mockResolvedValue({ id, name: line.name }),
        create: vi.fn(),
        update: vi.fn(),
      },
      prices: {
        list: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'price_fixed',
              product: id,
              currency: 'usd',
              unit_amount: 59200,
              type: 'one_time',
            },
          ],
        }),
        create: vi.fn(),
      },
    };
    expect(await promotionPrice(stripe as unknown as Stripe, line)).toBe(
      'price_fixed',
    );
    expect(stripe.products.create).not.toHaveBeenCalled();
    expect(stripe.prices.create).not.toHaveBeenCalled();
    stripe.prices.list.mockResolvedValue({
      data: [
        {
          id: 'wrong',
          product: id,
          currency: 'eur',
          unit_amount: 59200,
          type: 'one_time',
        },
      ],
    });
    await expect(
      promotionPrice(stripe as unknown as Stripe, line),
    ).rejects.toThrow('stripe_price_mismatch');
  });
});
describe('production configuration', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('never switches to live because a key alone was changed', () => {
    vi.stubEnv('STRIPE_MODE', 'test');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_fixture');
    expect(stripeConfiguration()).toBeNull();
    vi.stubEnv('STRIPE_MODE', 'live');
    vi.stubEnv('STRIPE_ACCOUNT_ID', '');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');
    expect(stripeConfiguration()).toBeNull();
    vi.stubEnv('STRIPE_ACCOUNT_ID', 'acct_expected');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_fixture');
    expect(stripeConfiguration()?.mode).toBe('live');
  });
});
