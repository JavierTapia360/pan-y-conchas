import type { Language } from '@/lib/language';
import { assets } from '@/data/assets';
import type { ProductPresentation } from '@/data/products';

export const PROMOTION_SLUG = 'test-run';
export const PROMOTION_PRESENTATION = 'bundle' as const;
export type BundlePresentation = ProductPresentation | 'sample3_5g';
export const getBundlePresentationLabel = (presentation: string) =>
  (
    ({ halfOz: '1/2 Oz', oz: 'Oz', qp: 'QP', sample3_5g: '3.5 g' }) as Record<
      string,
      string
    >
  )[presentation] || presentation;
// A 3.5 g sampler portion uses one quarter of a half-Oz inventory unit.
export const bundleStockPresentation = (
  presentation: BundlePresentation,
): ProductPresentation =>
  presentation === 'sample3_5g' ? 'halfOz' : presentation;
export const bundleStockUnits = (presentation: BundlePresentation) =>
  presentation === 'sample3_5g' ? 0.25 : 1;

export type PromotionSettings = {
  slug: string;
  names: Record<Language, string>;
  descriptions: Record<Language, string>;
  image: string;
  gallery?: readonly string[];
  componentMedia?: boolean;
  priceCents: number;
  normalPriceCents?: number;
  shippingIncluded: boolean;
  active: boolean;
  available: boolean;
  inventorySource?: 'components' | 'package';
  stock?: number;
  stockUpdatedAt?: string;
  remainingStock?: number;
  includedVarieties?: readonly { slug: string; name: string }[];
  hidden: boolean;
  updatedAt: string | null;
  components: readonly {
    slug: string;
    presentation: BundlePresentation;
    quantity: 1;
  }[];
};

export const promotionDefaults: PromotionSettings = {
  slug: PROMOTION_SLUG,
  names: { es: 'TEST RUN', en: 'TEST RUN' },
  descriptions: {
    es: 'Paquete de degustación: 3.5 g de White Gummies, 3.5 g de Bubblegum Gelato, 3.5 g de Zkittlez y 3.5 g de Cereal Milk. 14 g en total. $65 USD con envío gratis.',
    en: 'Tasting pack: 3.5 g White Gummies, 3.5 g Bubblegum Gelato, 3.5 g Zkittlez and 3.5 g Cereal Milk. 14 g total. $65 USD with free shipping.',
  },
  image: assets.whiteGummies.images[0],
  gallery: [
    assets.whiteGummies.images[0],
    assets.bubbleGum.images[0],
    assets.skittles.cover,
    assets.cerealMilk.images[0],
  ],
  priceCents: 6500,
  shippingIncluded: true,
  active: true,
  available: true,
  inventorySource: 'package',
  hidden: false,
  updatedAt: null,
  components: [
    { slug: 'white-gummies', presentation: 'sample3_5g', quantity: 1 },
    { slug: 'bubble-gum', presentation: 'sample3_5g', quantity: 1 },
    { slug: 'skittles', presentation: 'sample3_5g', quantity: 1 },
    { slug: 'cereal-milk', presentation: 'sample3_5g', quantity: 1 },
  ],
};

export const additionalPromotions: readonly PromotionSettings[] = [
  {
    slug: 'lupeso',
    names: { es: 'LUPESO', en: 'LUPESO' },
    descriptions: {
      es: 'Black Candy Crush + Bubblegum Gelato. $300 USD + $17 USD de envío. Total: $317 USD.',
      en: 'Black Candy Crush + Bubblegum Gelato. $300 USD + $17 USD shipping. Total: $317 USD.',
    },
    image: assets.promotion.lupeso,
    componentMedia: true,
    priceCents: 30000,
    shippingIncluded: false,
    stock: 1,
    active: true,
    available: true,
    inventorySource: 'package',
    hidden: false,
    updatedAt: null,
    components: [],
    includedVarieties: [
      { slug: 'black-candy-crush', name: 'Black Candy Crush' },
      { slug: 'bubble-gum', name: 'Bubblegum Gelato' },
    ],
  },
  {
    slug: 'christmas-white-gummies-zkittlez',
    names: { es: 'Super OZ promocion', en: 'Super OZ promocion' },
    descriptions: {
      es: 'Especial de Navidad: 1 Oz de White Gummies + 1 Oz de Zkittlez. $191.99 USD con envío gratis.',
      en: 'Christmas special: 1 Oz White Gummies + 1 Oz Zkittlez. $191.99 USD with free shipping.',
    },
    image: assets.promotion.christmasWhiteZkittlez,
    componentMedia: true,
    priceCents: 19199,
    shippingIncluded: true,
    active: true,
    available: false,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'white-gummies', presentation: 'oz', quantity: 1 },
      { slug: 'skittles', presentation: 'oz', quantity: 1 },
    ],
  },
  {
    slug: 'christmas-jelly-bubblegum-qp',
    names: { es: 'Super QP Promocion', en: 'Super QP Promocion' },
    descriptions: {
      es: 'Especial de Navidad: 1 QP de Jelly Donut + 1 QP de Bubblegum Gelato. $560.00 USD con envío gratis.',
      en: 'Christmas special: 1 QP Jelly Donut + 1 QP Bubblegum Gelato. $560.00 USD with free shipping.',
    },
    image: assets.promotion.christmasJellyBubblegum,
    componentMedia: true,
    priceCents: 56000,
    shippingIncluded: true,
    active: true,
    available: false,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'jelly-donut', presentation: 'qp', quantity: 1 },
      { slug: 'bubble-gum', presentation: 'qp', quantity: 1 },
    ],
  },
  {
    slug: 'christmas-white-gummies-zkittlez-qp',
    names: {
      es: 'Super QP White Gummies + Zkittlez',
      en: 'Super QP White Gummies + Zkittlez',
    },
    descriptions: {
      es: 'Especial de Navidad: 1 QP de Zkittlez + 1 QP de White Gummies. $592.00 USD con envío gratis.',
      en: 'Christmas special: 1 QP Zkittlez + 1 QP White Gummies. $592.00 USD with free shipping.',
    },
    image: assets.promotion.christmasWhiteZkittlezQp,
    componentMedia: true,
    priceCents: 59200,
    shippingIncluded: true,
    active: true,
    available: true,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'skittles', presentation: 'qp', quantity: 1 },
      { slug: 'white-gummies', presentation: 'qp', quantity: 1 },
    ],
  },
];

export const promotions = [promotionDefaults, ...additionalPromotions] as const;
export const PROMOTION_SLUGS = promotions.map((promotion) => promotion.slug);
export const SHIPPING_INCLUDED_PROMOTION_SLUGS = promotions
  .filter((promotion) => promotion.shippingIncluded)
  .map((promotion) => promotion.slug);

export function getPromotion(slug: string) {
  return promotions.find((promotion) => promotion.slug === slug);
}
