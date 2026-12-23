import {
  getCatalogPresentationLabel,
  isPromotionComponentsAvailable,
  type CatalogPresentation,
} from '@/data/catalog-cart';
import {
  products,
  productPresentationOrder,
  type ProductPresentation,
} from '@/data/products';
import {
  promotions,
  bundleStockPresentation,
  bundleStockUnits,
  type BundlePresentation,
} from '@/data/promotion';
import { calculateShippingCents } from '@/lib/shipping';
import type { Language } from '@/lib/language';
import type { CommerceCatalog } from '@/lib/catalog-settings';

export type CheckoutItem = {
  slug: string;
  presentation: CatalogPresentation;
  quantity: number;
};

export type CheckoutQuote = {
  lines: {
    slug: string;
    name: string;
    presentation: CatalogPresentation;
    quantity: number;
    unitPriceCents: number;
    contents?: {
      slug: string;
      name: string;
      presentation: BundlePresentation | 'included';
      quantity: number;
    }[];
  }[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
};

export function quoteCheckout(
  items: readonly CheckoutItem[],
  language: Language,
  catalog: CommerceCatalog = { products, promotions: [...promotions] },
): CheckoutQuote {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50)
    throw new Error('invalid_cart');

  const seen = new Set<string>();
  const demand = new Map<string, number>();
  const lines = items.map((item) => {
    if (
      !item ||
      typeof item.slug !== 'string' ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    )
      throw new Error('invalid_cart');

    const key = `${item.slug}:${item.presentation}`;
    if (seen.has(key)) throw new Error('invalid_cart');
    seen.add(key);

    const product = catalog.products.find((entry) => entry.slug === item.slug);
    if (product) {
      if (
        product.hidden ||
        !product.available ||
        !productPresentationOrder.includes(
          item.presentation as ProductPresentation,
        )
      )
        throw new Error('unavailable_item');
      const presentation = item.presentation as ProductPresentation;
      const unitPriceCents = product.prices[presentation];
      if (
        unitPriceCents == null ||
        product.stocks[presentation] < item.quantity
      )
        throw new Error('unavailable_item');
      demand.set(key, (demand.get(key) || 0) + item.quantity);
      return {
        slug: product.slug,
        name: `${product.name} · ${getCatalogPresentationLabel(presentation, language)}`,
        presentation,
        quantity: item.quantity,
        unitPriceCents,
      };
    }

    const promotion = catalog.promotions.find(
      (entry) => entry.slug === item.slug,
    );
    if (
      !promotion ||
      item.presentation !== 'bundle' ||
      !promotion.active ||
      !promotion.available ||
      promotion.hidden ||
      (promotion.stock !== undefined &&
        item.quantity > (promotion.remainingStock ?? promotion.stock)) ||
      !isPromotionComponentsAvailable(promotion, catalog.products)
    )
      throw new Error('unavailable_item');
    for (const component of promotion.inventorySource === 'package'
      ? []
      : promotion.components) {
      const componentKey = `${component.slug}:${bundleStockPresentation(component.presentation)}`;
      demand.set(
        componentKey,
        (demand.get(componentKey) || 0) +
          component.quantity *
            item.quantity *
            bundleStockUnits(component.presentation),
      );
    }
    return {
      slug: promotion.slug,
      name: promotion.names[language],
      presentation: 'bundle' as const,
      quantity: item.quantity,
      unitPriceCents: promotion.priceCents,
      contents: [
        ...promotion.components.map((component) => ({
          ...component,
          name: catalog.products.find(
            (product) => product.slug === component.slug,
          )!.name,
        })),
        ...(promotion.includedVarieties || []).map((variety) => ({
          slug: variety.slug,
          name:
            catalog.products.find((product) => product.slug === variety.slug)
              ?.name || variety.name,
          presentation: 'included' as const,
          quantity: 1,
        })),
      ],
    };
  });

  for (const [key, quantity] of demand) {
    const [slug, presentation] = key.split(':');
    const product = catalog.products.find((entry) => entry.slug === slug);
    if (
      !product ||
      product.stocks[presentation as ProductPresentation] < quantity
    )
      throw new Error('unavailable_item');
  }

  const subtotalCents = lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity,
    0,
  );
  const shippingCents = calculateShippingCents(lines, catalog.promotions);
  return {
    lines,
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
  };
}
