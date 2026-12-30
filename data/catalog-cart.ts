import {
  productPresentationLabels,
  productPresentationOrder,
  orderPresentationOrder,
  orderPresentationLabels,
  noOrderPrices,
  type OrderPresentation,
  type Product,
  type ProductPresentation,
} from '@/data/products';
import { productPhotos } from '@/lib/product-photos';
import { waxPresentationOrder, type WaxPresentation } from '@/data/wax';
import type { Language } from '@/lib/language';
import {
  PROMOTION_PRESENTATION,
  bundleStockPresentation,
  type PromotionSettings,
} from '@/data/promotion';

export type CatalogPresentation =
  | ProductPresentation
  | OrderPresentation
  | 'testRunSample'
  | 'waxPack'
  | WaxPresentation
  | typeof PROMOTION_PRESENTATION;

export type CatalogCartProduct = {
  kind: 'flower' | 'wax' | 'bundle';
  promotion?: PromotionSettings;
  slug: string;
  name: string;
  href: string;
  images: readonly string[];
  available: boolean;
  hidden: boolean;
  inventoryMode: 'numeric' | 'availability';
  prices: Partial<Record<CatalogPresentation, number | null>>;
  stocks?: Partial<Record<CatalogPresentation, number>>;
};

export const catalogPresentationOrder: readonly CatalogPresentation[] = [
  ...productPresentationOrder,
  ...orderPresentationOrder.filter((presentation) => presentation !== 'qp'),
  'testRunSample',
  'waxPack',
  ...waxPresentationOrder,
  PROMOTION_PRESENTATION,
];

export function isCatalogPresentation(
  value: unknown,
): value is CatalogPresentation {
  return catalogPresentationOrder.includes(value as CatalogPresentation);
}

export const TEST_RUN_SAMPLE_CENTS = 1625;
export const TEST_RUN_SAMPLES_PER_PACK = 4;

export function toCatalogCartProduct(
  product: Product,
  testRunAvailable = false,
): CatalogCartProduct {
  return {
    kind: 'flower',
    slug: product.slug,
    name: product.name,
    href: `/flower/${product.slug}`,
    images: productPhotos(product)[0] ? productPhotos(product) : product.images,
    available: product.available,
    hidden: product.hidden,
    inventoryMode: 'availability',
    prices: {
      ...(product.orderPrices ?? noOrderPrices),
      ...(testRunAvailable ? { testRunSample: TEST_RUN_SAMPLE_CENTS } : {}),
    },
  };
}

export function isPromotionComponentsAvailable(
  promotion: PromotionSettings,
  products: readonly Product[],
) {
  if (
    promotion.stock !== undefined &&
    (promotion.remainingStock ?? promotion.stock) <= 0
  )
    return false;
  if (!promotion.components.length)
    return (
      promotion.inventorySource === 'package' &&
      Boolean(promotion.includedVarieties?.length)
    );
  return promotion.components.every((component) => {
    const product = products.find((item) => item.slug === component.slug);
    return Boolean(
      product &&
      !product.hidden &&
      (promotion.inventorySource === 'package' ||
        (product.available &&
          product.stocks[bundleStockPresentation(component.presentation)] > 0)),
    );
  });
}

export function toPromotionCartProduct(
  promotion: PromotionSettings,
  language: Language,
  products: readonly Product[],
): CatalogCartProduct {
  return {
    kind: 'bundle',
    promotion,
    slug: promotion.slug,
    name: promotion.names[language],
    href: `/flower/${promotion.slug}`,
    images: promotion.gallery || [promotion.image],
    available:
      promotion.active &&
      promotion.available &&
      isPromotionComponentsAvailable(promotion, products),
    hidden: promotion.hidden || !promotion.active,
    inventoryMode: promotion.stock === undefined ? 'availability' : 'numeric',
    ...(promotion.stock === undefined
      ? {}
      : { stocks: { bundle: promotion.remainingStock ?? promotion.stock } }),
    prices: { [PROMOTION_PRESENTATION]: promotion.priceCents },
  };
}

export function getCatalogPresentationLabel(
  presentation: CatalogPresentation,
  language: Language,
) {
  if (presentation === 'piece' || presentation === 'hp')
    return orderPresentationLabels[presentation];
  if (presentation === 'waxPack')
    return language === 'es' ? 'PACK · 5 PIEZAS' : 'PACK · 5 PIECES';
  if (presentation === 'testRunSample') return 'TEST RUN · 3.5 g';
  if (presentation in productPresentationLabels)
    return productPresentationLabels[presentation as ProductPresentation];
  if (presentation === PROMOTION_PRESENTATION)
    return language === 'es' ? 'PAQUETE' : 'BUNDLE';
  const pieces: Record<WaxPresentation, number> = {
    pieces5: 5,
    pieces10: 10,
    pieces25: 25,
  };
  return `${pieces[presentation as WaxPresentation]} ${
    language === 'es' ? 'PIEZAS' : 'PIECES'
  }`;
}

export function getCatalogPrice(
  product: Pick<CatalogCartProduct, 'prices'>,
  presentation: CatalogPresentation,
) {
  return product.prices[presentation] ?? null;
}

export function getCatalogStockLimit(
  product: Pick<CatalogCartProduct, 'inventoryMode' | 'stocks' | 'available'>,
  presentation: CatalogPresentation,
) {
  if (product.inventoryMode === 'availability') return null;
  return Math.max(0, product.stocks?.[presentation] ?? 0);
}

export function isCatalogPresentationAvailable(
  product: Pick<
    CatalogCartProduct,
    'inventoryMode' | 'stocks' | 'available' | 'hidden'
  >,
  presentation: CatalogPresentation,
) {
  if (product.hidden || !product.available) return false;
  const limit = getCatalogStockLimit(product, presentation);
  return limit === null || limit > 0;
}
