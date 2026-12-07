import type { Product } from '@/data/products';
import type { PromotionSettings } from '@/data/promotion';
export type PromotionMedia = {
  kind: 'cover' | 'photo' | 'video';
  src: string;
  poster?: string;
  name: string;
  productSlug?: string;
};
export function promotionMedia(
  promotion: PromotionSettings,
  products: readonly Product[],
): PromotionMedia[] {
  const media: PromotionMedia[] = [
    { kind: 'cover', src: promotion.image, name: '' },
  ];
  if (!promotion.componentMedia) return media;
  const videos: PromotionMedia[] = [];
  for (const component of promotion.components) {
    const product = products.find((entry) => entry.slug === component.slug);
    if (!product) continue;
    // The first catalog image is the variety's graphic identity. Its next
    // three images are the close-up photos, shared with the individual product.
    for (const src of product.images.slice(1, 4))
      media.push({
        kind: 'photo',
        src,
        name: product.name,
        productSlug: product.slug,
      });
    if (product.video)
      videos.push({
        kind: 'video',
        src: product.video,
        poster: product.videoPoster || product.images[0],
        name: product.name,
        productSlug: product.slug,
      });
  }
  return [...media, ...videos];
}
