'use client';
import Image from 'next/image';
import { ProductPhoto } from '@/components/product-photo';
import { productPreviewImage } from '@/lib/product-preview';
import type { PromotionSettings } from '@/data/promotion';
import { getBundlePresentationLabel } from '@/data/promotion';
import { products } from '@/data/products';
import { useLanguage } from '@/components/language-context';

export function PromotionArtwork({
  promotion,
  alt,
  priority = false,
  sizes = '100vw',
}: {
  promotion: PromotionSettings;
  alt: string;
  priority?: boolean;
  sizes?: string;
}) {
  const { language } = useLanguage();
  if (!promotion.gallery?.length)
    return (
      <Image
        className="promotion-artwork-image"
        src={promotion.image}
        alt={alt}
        width={1254}
        height={1254}
        priority={priority}
        sizes={sizes}
      />
    );
  return (
    <figure
      className="promotion-artwork-collage"
      aria-label={alt || promotion.names[language]}
    >
      <div className="promotion-artwork-heading" aria-hidden="true">
        <small>CUATESFARMZ / TASTING PACK</small>
        <strong>TEST RUN</strong>
        <span>
          4 × 3.5 g <i />
          14 g {language === 'es' ? 'en total' : 'total'}
        </span>
      </div>
      <div className="promotion-artwork-photos" aria-hidden="true">
        {promotion.gallery.map((url, index) => {
          const component = promotion.components[index];
          const product = products.find(
            (item) => item.slug === component?.slug,
          );
          return (
            <div className="promotion-artwork-photo" key={url}>
              <div className="promotion-artwork-photo-image">
                {product ? (
                  <ProductPhoto
                    src={productPreviewImage(product)}
                    slug={product.slug}
                    alt=""
                    sizes={sizes}
                    priority={priority && index === 0}
                  />
                ) : (
                  <Image src={url} alt="" fill sizes={sizes} />
                )}
              </div>
              <span>
                <b>{product?.name || ''}</b>
                <small>
                  {component
                    ? getBundlePresentationLabel(component.presentation)
                    : ''}
                </small>
              </span>
            </div>
          );
        })}
      </div>
      <div className="promotion-artwork-price" aria-hidden="true">
        <strong>
          ${(promotion.priceCents / 100).toFixed(2)} <small>USD</small>
        </strong>
        <span>
          {promotion.shippingIncluded
            ? language === 'es'
              ? 'ENVÍO GRATIS'
              : 'FREE SHIPPING'
            : language === 'es'
              ? 'PAQUETE DE DEGUSTACIÓN'
              : 'TASTING PACK'}
        </span>
      </div>
    </figure>
  );
}
