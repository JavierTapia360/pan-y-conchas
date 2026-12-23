import { describe, expect, it } from 'vitest';
import { getPromotion } from '@/data/promotion';
import {
  defaultCommerceCatalog,
  promotionSettingsSchema,
} from '@/lib/catalog-settings';
import { quoteCheckout } from '@/lib/checkout-quote';
import { toPromotionCartProduct } from '@/data/catalog-cart';
import { registeredPromotionSlugs } from '@/netlify/promotion-prices';
import { promotionMedia } from '@/lib/promotion-media';

describe('LUPESO special package', () => {
  it('charges $300 plus $17 shipping and snapshots both varieties without weights', () => {
    const catalog = defaultCommerceCatalog();
    const promotion = getPromotion('lupeso')!;
    expect(promotionSettingsSchema.safeParse(promotion).success).toBe(true);
    expect(registeredPromotionSlugs.has('lupeso')).toBe(true);
    expect(promotion.components).toEqual([]);
    expect(promotion.descriptions.es).toBe(
      'Black Candy Crush + Bubblegum Gelato. $300 USD + $17 USD de envío. Total: $317 USD.',
    );
    expect(
      toPromotionCartProduct(promotion, 'es', catalog.products).available,
    ).toBe(true);
    expect(
      quoteCheckout(
        [{ slug: 'lupeso', presentation: 'bundle', quantity: 1 }],
        'es',
        catalog,
      ),
    ).toMatchObject({
      subtotalCents: 30000,
      shippingCents: 1700,
      totalCents: 31700,
      lines: [
        {
          slug: 'lupeso',
          name: 'LUPESO',
          contents: [
            {
              slug: 'black-candy-crush',
              name: 'Black Candy Crush',
              presentation: 'included',
              quantity: 1,
            },
            {
              slug: 'bubble-gum',
              name: 'BUBBLEGUM GELATO',
              presentation: 'included',
              quantity: 1,
            },
          ],
        },
      ],
    });
    expect(() =>
      quoteCheckout(
        [{ slug: 'lupeso', presentation: 'bundle', quantity: 2 }],
        'en',
        catalog,
      ),
    ).toThrow('unavailable_item');
    expect(
      catalog.products.find((p) => p.slug === 'bubble-gum')?.available,
    ).toBe(false);
    expect(promotionMedia(promotion, catalog.products).at(-1)).toMatchObject({
      kind: 'video',
      productSlug: 'bubble-gum',
    });
  });
  it('uses the saved shipping setting, charges shipping once for mixed carts, and respects remaining stock', () => {
    const catalog = defaultCommerceCatalog();
    const promotion = catalog.promotions.find((p) => p.slug === 'lupeso')!;
    expect(
      quoteCheckout(
        [
          { slug: 'lupeso', presentation: 'bundle', quantity: 1 },
          { slug: 'test-run', presentation: 'bundle', quantity: 1 },
        ],
        'es',
        catalog,
      ).totalCents,
    ).toBe(38200);
    promotion.shippingIncluded = true;
    expect(
      quoteCheckout(
        [{ slug: 'lupeso', presentation: 'bundle', quantity: 1 }],
        'es',
        catalog,
      ).totalCents,
    ).toBe(30000);
    expect(
      toPromotionCartProduct(promotion, 'es', catalog.products).stocks?.bundle,
    ).toBe(1);
    promotion.remainingStock = 0;
    expect(
      toPromotionCartProduct(promotion, 'es', catalog.products).available,
    ).toBe(false);
    expect(() =>
      quoteCheckout(
        [{ slug: 'lupeso', presentation: 'bundle', quantity: 1 }],
        'es',
        catalog,
      ),
    ).toThrow('unavailable_item');
  });
  it('blocks sold-out, paused and hidden special packages at checkout', () => {
    for (const patch of [
      { available: false },
      { active: false },
      { hidden: true },
    ]) {
      const catalog = defaultCommerceCatalog();
      catalog.promotions = catalog.promotions.map((p) =>
        p.slug === 'lupeso' ? { ...p, ...patch } : p,
      );
      expect(() =>
        quoteCheckout(
          [{ slug: 'lupeso', presentation: 'bundle', quantity: 1 }],
          'es',
          catalog,
        ),
      ).toThrow('unavailable_item');
    }
  });
  it('rejects empty contents and component inventory for unquantified packages', () => {
    const promotion = getPromotion('lupeso')!;
    expect(
      promotionSettingsSchema.safeParse({
        ...promotion,
        includedVarieties: undefined,
      }).success,
    ).toBe(false);
    expect(
      promotionSettingsSchema.safeParse({
        ...promotion,
        inventorySource: 'components',
      }).success,
    ).toBe(false);
  });
});
