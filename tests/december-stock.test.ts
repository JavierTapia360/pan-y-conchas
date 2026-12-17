import { describe, expect, it } from 'vitest';
import { defaultCommerceCatalog } from '@/lib/catalog-settings';
import { quoteCheckout } from '@/lib/checkout-quote';
import { toPromotionCartProduct } from '@/data/catalog-cart';
import { promotionMedia } from '@/lib/promotion-media';
import { registeredPromotionSlugs } from '@/netlify/promotion-prices';

const newSlug = 'christmas-white-gummies-zkittlez-qp';
describe('December 15 storefront stock', () => {
  it('charges $592 USD including shipping and snapshots one QP of each correct variety', () => {
    const quote = quoteCheckout(
      [{ slug: newSlug, presentation: 'bundle', quantity: 1 }],
      'es',
    );
    expect(quote).toMatchObject({
      subtotalCents: 59200,
      shippingCents: 0,
      totalCents: 59200,
      lines: [
        {
          contents: [
            { slug: 'skittles', presentation: 'qp', quantity: 1 },
            { slug: 'white-gummies', presentation: 'qp', quantity: 1 },
          ],
        },
      ],
    });
    expect(registeredPromotionSlugs.has(newSlug)).toBe(true);
  });
  it.each(['mac-1', 'jelly-donut', 'cereal-milk', 'bubble-gum'])(
    'keeps %s visible with its media but rejects every presentation at checkout',
    (slug) => {
      const product = defaultCommerceCatalog().products.find(
        (p) => p.slug === slug,
      )!;
      expect(product.available).toBe(false);
      expect(product.hidden).toBe(false);
      expect(product.images.length).toBeGreaterThan(1);
      expect(product.video).toBeTruthy();
      for (const presentation of ['halfOz', 'oz', 'qp'] as const) {
        expect(product.stocks[presentation]).toBe(0);
        expect(() =>
          quoteCheckout([{ slug, presentation, quantity: 1 }], 'en'),
        ).toThrow('unavailable_item');
      }
    },
  );
  it.each(['christmas-white-gummies-zkittlez', 'christmas-jelly-bubblegum-qp'])(
    'blocks an old %s cart, including bundles with depleted components',
    (slug) => {
      const catalog = defaultCommerceCatalog();
      const promotion = catalog.promotions.find((p) => p.slug === slug)!;
      expect(promotion.active && !promotion.hidden).toBe(true);
      expect(
        toPromotionCartProduct(promotion, 'es', catalog.products).available,
      ).toBe(false);
      expect(() =>
        quoteCheckout([{ slug, presentation: 'bundle', quantity: 1 }], 'en'),
      ).toThrow('unavailable_item');
    },
  );
  it('restocks Test Run as a separate package without reopening individual varieties', () => {
    const catalog = defaultCommerceCatalog();
    const sampler = catalog.promotions.find((p) => p.slug === 'test-run')!;
    expect(sampler.inventorySource).toBe('package');
    expect(
      toPromotionCartProduct(sampler, 'es', catalog.products).available,
    ).toBe(true);
    expect(
      quoteCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        'es',
        catalog,
      ),
    ).toMatchObject({
      totalCents: 6500,
      shippingCents: 0,
      lines: [
        {
          contents: [
            { slug: 'white-gummies', presentation: 'sample3_5g', quantity: 1 },
            { slug: 'bubble-gum', presentation: 'sample3_5g', quantity: 1 },
            { slug: 'skittles', presentation: 'sample3_5g', quantity: 1 },
            { slug: 'cereal-milk', presentation: 'sample3_5g', quantity: 1 },
          ],
        },
      ],
    });
    for (const slug of ['bubble-gum', 'cereal-milk']) {
      expect(() =>
        quoteCheckout(
          [
            { slug: 'test-run', presentation: 'bundle', quantity: 1 },
            { slug, presentation: 'halfOz', quantity: 1 },
          ],
          'es',
          catalog,
        ),
      ).toThrow('unavailable_item');
    }
    sampler.available = false;
    expect(
      toPromotionCartProduct(sampler, 'es', catalog.products).available,
    ).toBe(false);
    expect(() =>
      quoteCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        'es',
        catalog,
      ),
    ).toThrow('unavailable_item');
  });
  it('keeps three photos per variety and both videos at the end of the new gallery', () => {
    const catalog = defaultCommerceCatalog();
    const media = promotionMedia(
      catalog.promotions.find((p) => p.slug === newSlug)!,
      catalog.products,
    );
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
    expect(media.slice(-2).map((m) => m.productSlug)).toEqual([
      'skittles',
      'white-gummies',
    ]);
  });
});
