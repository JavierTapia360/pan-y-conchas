import { assets } from '@/data/assets';
import type { Product } from '@/data/products';

// Keep source artwork available in the media library without presenting it as
// a standalone product photograph. This also handles older saved catalogs.
const logoImages = new Set<string>([
  ...Object.values(assets.logos),
  ...Object.values(assets.varietyRefresh).map(({ logo }) => logo),
  assets.skittles.cover,
  assets.skittles.images[0],
  assets.jellyDonut.cover,
  assets.jellyDonut.images[0],
  assets.frostedFuel.cover,
  assets.frostedFuel.images[0],
  assets.mac1.cover,
  assets.mac1.images[0],
  assets.bubbleGum.images[0],
  assets.cerealMilk.images[0],
  assets.whiteGummies.images[0],
]);
export const productPhotos = (product: Pick<Product, 'images'>) =>
  product.images.filter((src) => !logoImages.has(src));
