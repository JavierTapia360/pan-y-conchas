import { productPhotos } from '@/lib/product-photos';
import { productPreviewImage } from '@/lib/product-preview';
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
  for (const component of [
    ...promotion.components,
    ...(promotion.includedVarieties || []),
  ]) {
    const product = products.find((entry) => entry.slug === component.slug);
    if (!product) continue;
    for (const src of productPhotos(product).slice(0, 3))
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
        poster: productPreviewImage(product),
        name: product.name,
        productSlug: product.slug,
      });
  }
  return [...media, ...videos];
}
