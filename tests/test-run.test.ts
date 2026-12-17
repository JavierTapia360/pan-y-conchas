import { describe, it, expect } from 'vitest';
import { getPromotion, getBundlePresentationLabel } from '@/data/promotion';
const products = stockedCatalog().products;
import {
  isPromotionComponentsAvailable,
  toPromotionCartProduct,
} from '@/data/catalog-cart';
import {
  quoteStockedCheckout,
  stockedCatalog,
} from './fixtures/stocked-catalog';
import { promotionSettingsSchema } from '@/lib/catalog-settings';
const sampler = getPromotion('test-run')!;
describe('Test Run tasting pack', () => {
  it('contains exactly the four specified 3.5 g portions without internal costs', () => {
    expect(
      sampler.components.map((c) => [c.slug, c.presentation, c.quantity]),
    ).toEqual([
      ['white-gummies', 'sample3_5g', 1],
      ['bubble-gum', 'sample3_5g', 1],
      ['skittles', 'sample3_5g', 1],
      ['cereal-milk', 'sample3_5g', 1],
    ]);
    expect(sampler.gallery).toHaveLength(4);
    expect(getBundlePresentationLabel('sample3_5g')).toBe('3.5 g');
    expect(sampler.priceCents).toBe(6500);
    expect(sampler.shippingIncluded).toBe(true);
    expect(promotionSettingsSchema.safeParse(sampler).success).toBe(true);
    expect(JSON.stringify(sampler)).not.toMatch(/27\.72|37\.28/);
  });
  it('quotes $65 total with free shipping and persists explicit 3.5 g bundle contents', () => {
    const quote = quoteStockedCheckout(
      [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
      'es',
    );
    expect(quote).toMatchObject({
      subtotalCents: 6500,
      shippingCents: 0,
      totalCents: 6500,
    });
    expect(quote.lines[0].contents).toHaveLength(4);
    expect(
      quote.lines[0].contents?.every((c) => c.presentation === 'sample3_5g'),
    ).toBe(true);
    expect(
      quoteStockedCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 2 }],
        'en',
      ).totalCents,
    ).toBe(13000);
    expect(toPromotionCartProduct(sampler, 'es', products)).toMatchObject({
      kind: 'bundle',
      prices: { bundle: 6500 },
      available: true,
    });
  });
  it('uses quarter half-Oz inventory units and rejects overlapping sampler/individual demand', () => {
    const componentSampler = {
      ...sampler,
      inventorySource: 'components' as const,
    };
    const catalog = {
      products: products.map((p) => ({
        ...p,
        available: true,
        stocks: { ...p.stocks, halfOz: 1 },
      })),
      promotions: [componentSampler],
    };
    expect(
      quoteStockedCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 4 }],
        'es',
        catalog,
      ).totalCents,
    ).toBe(26000);
    expect(() =>
      quoteStockedCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 5 }],
        'es',
        catalog,
      ),
    ).toThrow('unavailable_item');
    expect(() =>
      quoteStockedCheckout(
        [
          { slug: 'test-run', presentation: 'bundle', quantity: 1 },
          { slug: 'white-gummies', presentation: 'halfOz', quantity: 1 },
        ],
        'es',
        catalog,
      ),
    ).toThrow('unavailable_item');
  });
  it('requires all four varieties and adds standard shipping once for a mixed order', () => {
    const componentSampler = {
      ...sampler,
      inventorySource: 'components' as const,
    };
    const depleted = products.map((p) =>
      p.slug === 'skittles' ? { ...p, stocks: { ...p.stocks, halfOz: 0 } } : p,
    );
    expect(isPromotionComponentsAvailable(componentSampler, depleted)).toBe(
      false,
    );
    expect(() =>
      quoteStockedCheckout(
        [{ slug: 'test-run', presentation: 'bundle', quantity: 1 }],
        'en',
        { products: depleted, promotions: [componentSampler] },
      ),
    ).toThrow('unavailable_item');
    expect(
      quoteStockedCheckout(
        [
          { slug: 'test-run', presentation: 'bundle', quantity: 1 },
          { slug: 'mac-1', presentation: 'oz', quantity: 1 },
        ],
        'es',
      ),
    ).toMatchObject({
      subtotalCents: 18499,
      shippingCents: 1700,
      totalCents: 20199,
    });
  });
});
