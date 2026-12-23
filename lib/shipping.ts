import { promotions, type PromotionSettings } from '@/data/promotion';

export const STANDARD_SHIPPING_CENTS = 1700;
export const PROMO_SHIPPING_CENTS = 0;

export type ShippingLine = { slug: string; quantity: number };

export function calculateShippingCents(
  lines: readonly ShippingLine[],
  rules: readonly Pick<
    PromotionSettings,
    'slug' | 'shippingIncluded'
  >[] = promotions,
) {
  const populated = lines.filter((line) => line.quantity > 0);
  if (populated.length === 0) return 0;
  return populated.some(
    (line) =>
      !rules.some((rule) => rule.slug === line.slug && rule.shippingIncluded),
  )
    ? STANDARD_SHIPPING_CENTS
    : PROMO_SHIPPING_CENTS;
}
