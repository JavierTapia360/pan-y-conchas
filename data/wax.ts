import { assets } from '@/data/assets';

export const waxPresentationOrder = [
  'pieces5',
  'pieces10',
  'pieces25',
] as const;

export type WaxPresentation = (typeof waxPresentationOrder)[number];

export const waxPackPrices = [
  { minimum: 1, unitPriceCents: 10000 },
  { minimum: 5, unitPriceCents: 8500 },
  { minimum: 10, unitPriceCents: 7500 },
] as const;

export function getWaxPackPrice(quantity: number) {
  return (
    waxPackPrices.findLast(({ minimum }) => quantity >= minimum)
      ?.unitPriceCents ?? waxPackPrices[0].unitPriceCents
  );
}

export const sluggersImages = [
  '/assets/wax/sluggers/super-switch.webp',
  '/assets/wax/sluggers/super-switch-single.webp',
  '/assets/wax/sluggers/super-switch-pack.webp',
] as const;

export const sluggersProduct = {
  kind: 'wax' as const,
  slug: 'sluggers-super-switch',
  name: 'SLUGGERS SUPER SWITCH 3G',
  href: '/wax',
  images: sluggersImages,
  available: true,
  hidden: false,
  inventoryMode: 'availability' as const,
  prices: { waxPack: waxPackPrices[0].unitPriceCents },
};

export const waxProduct = {
  kind: 'wax' as const,
  slug: 'wax',
  name: 'WAX',
  href: '/wax',
  images: assets.wax.images,
  status: 'COMING_SOON' as const,
  available: false,
  hidden: false,
  inventoryMode: 'availability' as const,
  prices: {
    pieces5: 10000,
    pieces10: 19000,
    pieces25: 35000,
  },
  perPiecePrices: {
    pieces5: 2000,
    pieces10: 1900,
    pieces25: 1400,
  },
};
