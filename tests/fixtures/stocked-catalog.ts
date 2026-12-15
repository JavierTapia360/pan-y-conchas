import { defaultCommerceCatalog } from '@/lib/catalog-settings';
import { quoteCheckout } from '@/lib/checkout-quote';

// Historic order, checkout and restocking tests need purchasable fixtures even
// after the live catalog marks a variety or a seasonal package sold out.
export function stockedCatalog() {
  const catalog = defaultCommerceCatalog();
  for (const product of catalog.products) {
    product.available = true;
    if (!Object.values(product.stocks).some((n) => n > 0))
      product.stocks = { halfOz: 10, oz: 10, qp: 10 };
  }
  for (const promotion of catalog.promotions) promotion.available = true;
  return catalog;
}

export function quoteStockedCheckout(
  ...[items, language, catalog]: Parameters<typeof quoteCheckout>
) {
  return quoteCheckout(items, language, catalog ?? stockedCatalog());
}
