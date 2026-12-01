import {
  defaultCommerceCatalog,
  productSettingsSchema,
  promotionSettingsSchema,
  type CommerceCatalog,
} from '../lib/catalog-settings';
import { database } from './database';
export async function loadCommerceCatalog(): Promise<CommerceCatalog> {
  const defaults = defaultCommerceCatalog();
  const result = await database().query<{
    key: string;
    value: unknown;
    version: number;
  }>('select key,value,version from cuates_commerce.catalog_settings');
  const stored = new Map(result.rows.map((row) => [row.key, row.value]));
  return {
    versions: Object.fromEntries(
      result.rows.map((row) => [row.key, row.version]),
    ),
    products: defaults.products
      .map((product) => {
        const value = stored.get('product:' + product.slug);
        return value ? productSettingsSchema.parse(value) : product;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder),
    promotions: defaults.promotions.map((promotion) => {
      const value = stored.get('promotion:' + promotion.slug);
      return value ? promotionSettingsSchema.parse(value) : promotion;
    }),
  };
}
