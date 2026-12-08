import type { Product } from '@/data/products';
import { productPhotos } from '@/lib/product-photos';

export function productPreviewImage(product: Pick<Product, 'images'>) {
  return productPhotos(product)[0] || product.images[0];
}
