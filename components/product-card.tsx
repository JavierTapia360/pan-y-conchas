'use client';

import { ProductPhoto } from '@/components/product-photo';
import { productPreviewImage } from '@/lib/product-preview';
import Link from '@/components/static-link';
import type { Product } from '@/data/products';
import { useLanguage } from '@/components/language-context';
import { CatalogAddButton } from '@/components/catalog-add-button';

export function ProductCard({ product }: { product: Product }) {
  const { copy } = useLanguage();
  const soldOut = product.available === false;
  return (
    <article
      className={`product-card accent-${product.accent} ${soldOut ? 'sold-out' : ''}`}
    >
      <Link
        prefetch={false}
        href={`/flower/${product.slug}`}
        className="product-image"
        style={{ viewTransitionName: `product-${product.slug}` }}
      >
        <ProductPhoto
          slug={product.slug}
          src={productPreviewImage(product)}
          alt={product.name}
          fit={product.images.length === 1 ? 'contain' : 'cover'}
          sizes="(max-width: 700px) 82vw, (max-width: 1100px) 45vw, 25vw"
        />
        {soldOut && <span className="sold-overlay">{copy.status.soldOut}</span>}
      </Link>
      <div className="product-meta">
        <div>
          <p className="status">
            <i />
            {product.available === true
              ? copy.status.available
              : product.available === false
                ? copy.status.soldOut
                : copy.status.inquire}
          </p>
          <h3>{product.name}</h3>
          <Link
            prefetch={false}
            href={`/flower/${product.slug}`}
            className="product-view-link"
          >
            {copy.actions.view}
          </Link>
        </div>
      </div>
      <CatalogAddButton product={product} className="product-card-cart" />
    </article>
  );
}
