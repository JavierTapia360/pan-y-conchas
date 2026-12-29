'use client';
import { PUBLIC_PROMOTIONS_ENABLED } from '@/lib/storefront-status';

import { PromotionGallery } from '@/components/promotion-gallery';
import Link from '@/components/static-link';
import { ShoppingBag } from 'lucide-react';
import { useEffect } from 'react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage } from '@/components/language-context';
import { usePromotionStore } from '@/components/promotion-provider';
import { useCatalog } from '@/hooks/use-catalog';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import {
  isPromotionComponentsAvailable,
  toPromotionCartProduct,
} from '@/data/catalog-cart';
import {
  PROMOTION_PRESENTATION,
  getBundlePresentationLabel,
} from '@/data/promotion';

export function PromotionDetail({ slug }: { slug: string }) {
  const { promotions } = usePromotionStore();
  const { language } = useLanguage();
  const promotion = promotions.find((item) => item.slug === slug);
  if (!PUBLIC_PROMOTIONS_ENABLED || !promotion)
    return (
      <div className="product-page">
        <SiteHeader />
        <main className="page-hero">
          <h1>
            {language === 'es' ? 'Paquete no disponible' : 'Pack unavailable'}
          </h1>
          <p>
            {language === 'es'
              ? 'No se pudo cargar este paquete. Vuelve al catálogo y comprueba su disponibilidad.'
              : 'This pack could not be loaded. Return to the catalog to check availability.'}
          </p>
          <Link className="button button-dark" href="/flower">
            {language === 'es' ? 'Volver al catálogo' : 'Back to catalog'}
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  return <AvailablePromotionDetail key={promotion.slug} slug={slug} />;
}
function AvailablePromotionDetail({ slug }: { slug: string }) {
  const { language, copy } = useLanguage();
  const { promotions } = usePromotionStore();
  const promotion = promotions.find((item) => item.slug === slug)!;
  const products = useCatalog();
  const { add } = useCatalogCart();
  const available =
    promotion.active &&
    promotion.available &&
    !promotion.hidden &&
    isPromotionComponentsAvailable(promotion, products);
  const cartProduct = toPromotionCartProduct(promotion, language, products);

  useEffect(() => {
    if (!promotion.active || promotion.hidden)
      window.location.replace('/flower');
  }, [promotion.active, promotion.hidden]);

  return (
    <div className="product-page promotion-page">
      <SiteHeader />
      <main className="detail-layout promotion-detail-layout">
        <PromotionGallery promotion={promotion} products={products} />
        <aside className="detail-copy promotion-detail-copy">
          <Link className="detail-back-link" href="/flower" prefetch={false}>
            {copy.actions.backFlower}
          </Link>
          <p className="promotion-detail-badge">
            {language === 'es'
              ? 'OFERTA POR TIEMPO LIMITADO'
              : 'LIMITED-TIME OFFER'}
          </p>
          <h1>{promotion.names[language]}</h1>
          <p className="detail-description">
            {promotion.descriptions[language]}
          </p>
          <ul className="promotion-components">
            {promotion.includedVarieties?.map((variety) => (
              <li key={variety.slug}>
                <strong>
                  {products.find((product) => product.slug === variety.slug)
                    ?.name || variety.name}
                </strong>
              </li>
            ))}
            {promotion.components.map((component) => {
              const product = products.find(
                (item) => item.slug === component.slug,
              );
              return (
                <li key={`${component.slug}-${component.presentation}`}>
                  <strong>{product?.name || component.slug}</strong>
                  <span>
                    {component.quantity} ×{' '}
                    {getBundlePresentationLabel(component.presentation)}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="promotion-price-block">
            <span>
              {language === 'es' ? 'PRECIO DEL PAQUETE' : 'BUNDLE PRICE'}
            </span>
            <strong>${(promotion.priceCents / 100).toFixed(2)}</strong>
            {promotion.normalPriceCents ? (
              <del>${(promotion.normalPriceCents / 100).toFixed(2)}</del>
            ) : null}
            <small>
              {promotion.shippingIncluded
                ? language === 'es'
                  ? 'ENVÍO GRATIS'
                  : 'FREE SHIPPING'
                : language === 'es'
                  ? 'ENVÍO ESTÁNDAR DE $17 AL FINAL'
                  : '$17 STANDARD SHIPPING AT SUMMARY'}
            </small>
          </div>
          <div className="availability">
            <span>{copy.product.availability}</span>
            <strong>
              <i />
              {available ? copy.status.available : copy.status.soldOut}
            </strong>
          </div>
          <button
            className="catalog-add-button detail-cart-button"
            type="button"
            disabled={!available}
            onClick={() => add(cartProduct, PROMOTION_PRESENTATION)}
          >
            <ShoppingBag aria-hidden="true" />
            <span>
              <b>{available ? copy.cart.add : copy.status.soldOut}</b>
            </span>
          </button>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
