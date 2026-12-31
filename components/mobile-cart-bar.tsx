'use client';

import { ProductPhoto } from '@/components/product-photo';
import { productPreviewImage } from '@/lib/product-preview';
import type { Product } from '@/data/products';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import { CatalogAddButton } from '@/components/catalog-add-button';

export function MobileCartBar({ product }: { product: Product }) {
  const { count, setOpen } = useCatalogCart();
  const { copy } = useLanguage();
  if (
    !product.available ||
    !Object.values(product.orderPrices ?? {}).some((price) => price != null)
  )
    return null;
  return (
    <aside className="mobile-catalog-cart-bar" aria-label={copy.cart.title}>
      <button onClick={() => setOpen(true)} aria-label={copy.cart.open}>
        <span>
          <ProductPhoto
            src={productPreviewImage(product)}
            slug={product.slug}
            alt=""
            sizes="42px"
          />
        </span>
        <b>{count}</b>
      </button>
      <div className="mobile-catalog-product">
        <small>{copy.nav.flower}</small>
        <strong>{product.name}</strong>
      </div>
      <CatalogAddButton product={product} compact />
    </aside>
  );
}
