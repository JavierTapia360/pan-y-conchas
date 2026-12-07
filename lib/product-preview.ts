import type { Product } from '@/data/products';

// Catalog previews use the first photo after the logo; galleries stay intact.
export function productPreviewImage(product: Pick<Product, 'images'>) {
  return product.images[1] || product.images[0];
}
