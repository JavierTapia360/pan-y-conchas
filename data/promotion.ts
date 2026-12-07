import type { Language } from '@/lib/language';
import { assets } from '@/data/assets';
import type { ProductPresentation } from '@/data/products';

export const PROMOTION_SLUG = 'cereal-bubblegum-promo';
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
  names: { es: 'SUPER PROMOCIÓN', en: 'SUPER PROMOTION' },
  descriptions: {
    es: '1 Oz de Cereal Milk + 1 Oz de Bubblegum Gelato. Envío gratis.',
    en: '1 Oz Cereal Milk + 1 Oz Bubblegum Gelato. Free shipping.',
  },
  image: assets.promotion.cerealBubblegum,
  priceCents: 14434,
  normalPriceCents: 16498,
  shippingIncluded: true,
  active: true,
  available: true,
  hidden: false,
  updatedAt: null,
  components: [
    { slug: 'cereal-milk', presentation: 'oz', quantity: 1 },
    { slug: 'bubble-gum', presentation: 'oz', quantity: 1 },
  ],
};

export const additionalPromotions: readonly PromotionSettings[] = [
  {
    slug: 'cereal-white-gummies-bubblegum-promo',
    names: { es: 'PROMOCIÓN TRIPLE', en: 'TRIPLE PROMOTION' },
    descriptions: {
      es: '1 Oz de Cereal Milk + 1 Oz de White Gummies + 1 Oz de Bubblegum Gelato. Envío gratis.',
      en: '1 Oz Cereal Milk + 1 Oz White Gummies + 1 Oz Bubblegum Gelato. Free shipping.',
    },
    image: assets.promotion.cerealWhiteGummiesBubblegum,
    priceCents: 24949,
    normalPriceCents: 34497,
    shippingIncluded: true,
    active: true,
    available: true,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'cereal-milk', presentation: 'oz', quantity: 1 },
      { slug: 'white-gummies', presentation: 'oz', quantity: 1 },
      { slug: 'bubble-gum', presentation: 'oz', quantity: 1 },
    ],
  },
  {
    slug: 'cereal-white-gummies-jelly-promo',
    names: { es: 'PROMOCIÓN QP', en: 'QP PROMOTION' },
    descriptions: {
      es: '1 QP de Cereal Milk + 1 Oz de White Gummies + 1 Oz de Jelly Donut. Envío gratis.',
      en: '1 QP Cereal Milk + 1 Oz White Gummies + 1 Oz Jelly Donut. Free shipping.',
    },
    image: assets.promotion.cerealWhiteGummiesJelly,
    priceCents: 46199,
    normalPriceCents: 52999,
    shippingIncluded: true,
    active: true,
    available: true,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'cereal-milk', presentation: 'qp', quantity: 1 },
      { slug: 'white-gummies', presentation: 'oz', quantity: 1 },
      { slug: 'jelly-donut', presentation: 'oz', quantity: 1 },
    ],
  },
  {
    slug: 'test-run',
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
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'white-gummies', presentation: 'sample3_5g', quantity: 1 },
      { slug: 'bubble-gum', presentation: 'sample3_5g', quantity: 1 },
      { slug: 'skittles', presentation: 'sample3_5g', quantity: 1 },
      { slug: 'cereal-milk', presentation: 'sample3_5g', quantity: 1 },
    ],
  },
  {
    slug: 'christmas-white-gummies-zkittlez',
    names: { es: 'WHITE GUMMIES + ZKITTLEZ', en: 'WHITE GUMMIES + ZKITTLEZ' },
    descriptions: {
      es: 'Especial de Navidad: 1 Oz de White Gummies + 1 Oz de Zkittlez. $191.99 USD con envío gratis.',
      en: 'Christmas special: 1 Oz White Gummies + 1 Oz Zkittlez. $191.99 USD with free shipping.',
    },
    image: assets.promotion.christmasWhiteZkittlez,
    componentMedia: true,
    priceCents: 19199,
    shippingIncluded: true,
    active: true,
    available: true,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'white-gummies', presentation: 'oz', quantity: 1 },
      { slug: 'skittles', presentation: 'oz', quantity: 1 },
    ],
  },
  {
    slug: 'christmas-jelly-bubblegum-qp',
    names: { es: 'JELLY + BUBBLEGUM QP', en: 'JELLY + BUBBLEGUM QP' },
    descriptions: {
      es: 'Especial de Navidad: 1 QP de Jelly Donut + 1 QP de Bubblegum Gelato. $560.00 USD con envío gratis.',
      en: 'Christmas special: 1 QP Jelly Donut + 1 QP Bubblegum Gelato. $560.00 USD with free shipping.',
    },
    image: assets.promotion.christmasJellyBubblegum,
    componentMedia: true,
    priceCents: 56000,
    shippingIncluded: true,
    active: true,
    available: true,
    hidden: false,
    updatedAt: null,
    components: [
      { slug: 'jelly-donut', presentation: 'qp', quantity: 1 },
      { slug: 'bubble-gum', presentation: 'qp', quantity: 1 },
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
