import {
  defaultCommerceCatalog,
  productSettingsSchema,
  promotionSettingsSchema,
  type CommerceCatalog,
} from '../lib/catalog-settings';
import { database } from './database';
import { refreshLegacyProductMedia } from '../data/products';
import type { PoolClient } from 'pg';
import { stripeConfiguration, type StripeMode } from './stripe-config';
export async function loadCommerceCatalog(
  options: {
    client?: PoolClient;
    mode?: StripeMode;
    excludeRequestKey?: string;
  } = {},
): Promise<CommerceCatalog> {
  const db = options.client ?? database();
  const defaults = defaultCommerceCatalog();
  const result = await db.query<{
    key: string;
    value: unknown;
    version: number;
  }>('select key,value,version from cuates_commerce.catalog_settings');
  const stored = new Map(result.rows.map((row) => [row.key, row.value]));
  const catalog: CommerceCatalog = {
    versions: Object.fromEntries(
      result.rows.map((row) => [row.key, row.version]),
    ),
    products: defaults.products
      .map((product) => {
        const value = stored.get('product:' + product.slug);
        const saved = value
          ? refreshLegacyProductMedia(productSettingsSchema.parse(value))
          : product;
        saved.orderPrices ??= product.orderPrices;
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
  const limited = catalog.promotions.filter((p) => p.stock !== undefined);
  if (limited.length) {
    const claimed = await db.query<{ slug: string; claimed: number }>(
      `select l.slug, coalesce(sum(i.quantity) filter(where o.id is not null),0)::integer as claimed
       from jsonb_to_recordset($1::jsonb) as l(slug text,since timestamptz)
       left join cuates_commerce.order_items i on i.product_slug=l.slug
       left join cuates_commerce.orders o on o.id=i.order_id and o.mode=$2
         and o.status in ('pending','paid') and (l.since is null or o.created_at>=l.since)
         and ($3::uuid is null or o.status<>'pending' or o.request_key<>$3::uuid)
       group by l.slug`,
      [
        JSON.stringify(
          limited.map((p) => ({
            slug: p.slug,
            since: p.stockUpdatedAt ?? null,
          })),
        ),
        options.mode ?? stripeConfiguration()?.mode ?? 'live',
        options.excludeRequestKey ?? null,
      ],
    );
    const counts = new Map(claimed.rows.map((row) => [row.slug, row.claimed]));
    catalog.promotions = catalog.promotions.map((p) =>
      p.stock === undefined
        ? p
        : {
            ...p,
            remainingStock: Math.max(0, p.stock - (counts.get(p.slug) ?? 0)),
          },
    );
  }
  return catalog;
}
