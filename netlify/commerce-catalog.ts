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
        const saved = value ? productSettingsSchema.parse(value) : product;
        // Keep the new display name when an older saved catalog still says MAC 1.
        return product.slug === 'mac-1' &&
          saved.name.trim().toUpperCase() === 'MAC 1'
          ? { ...saved, name: product.name }
          : saved;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder),
    promotions: defaults.promotions.map((promotion) => {
      const value = stored.get('promotion:' + promotion.slug);
      const saved = value ? promotionSettingsSchema.parse(value) : promotion;
      const previous = {
        'christmas-white-gummies-zkittlez': [
          'WHITE GUMMIES + ZKITTLEZ',
          '/assets/promotion/christmas-white-gummies-zkittlez.png',
        ],
        'christmas-jelly-bubblegum-qp': [
          'JELLY + BUBBLEGUM QP',
          '/assets/promotion/christmas-jelly-bubblegum-qp.png',
        ],
      }[promotion.slug];
      if (!previous) return saved;
      return {
        ...saved,
        names: {
          es:
            saved.names.es === previous[0]
              ? promotion.names.es
              : saved.names.es,
          en:
            saved.names.en === previous[0]
              ? promotion.names.en
              : saved.names.en,
        },
        image: saved.image === previous[1] ? promotion.image : saved.image,
      };
    }),
  };
}
