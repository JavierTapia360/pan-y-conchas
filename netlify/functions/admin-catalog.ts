import { randomUUID } from 'node:crypto';
import { adminJson, currentAdmin, validCsrf } from '../admin-auth';
import { adminDatabase, adminTransaction } from '../admin-database';
import { expirePromotionCheckouts } from '../promotion-checkouts';
import type { Product } from '../../data/products';
import type { PromotionSettings } from '../../data/promotion';
import {
  defaultCommerceCatalog,
  productSettingsSchema,
  promotionSettingsSchema,
} from '../../lib/catalog-settings';
export default async function catalog(request: Request) {
  if (!['GET', 'PUT'].includes(request.method))
    return adminJson({ error: 'method_not_allowed' }, 405);
  try {
    const identity = await currentAdmin(request);
    if (!identity) return adminJson({ error: 'unauthorized' }, 401);
    if (request.method === 'GET') {
      const rows = await adminDatabase().query(
        'select key,version,updated_at,updated_by from cuates_commerce.catalog_settings',
      );
      const activity = await adminDatabase().query(
        'select * from cuates_commerce.catalog_activity order by created_at desc limit 50',
      );
      return adminJson({ settings: rows.rows, activity: activity.rows });
    }
    if (!validCsrf(request, identity))
      return adminJson({ error: 'invalid_csrf' }, 403);
    if (!request.headers.get('content-type')?.includes('application/json'))
      return adminJson({ error: 'invalid_request' }, 415);
    const body = await request.text();
    if (body.length > 100000)
      return adminJson({ error: 'invalid_request' }, 413);
    let payload: { kind?: string; value?: unknown; expectedVersion?: number };
    try {
      payload = JSON.parse(body);
    } catch {
      return adminJson({ error: 'invalid_request' }, 400);
    }
    if (
      !payload ||
      !['product', 'promotion'].includes(payload.kind || '') ||
      !Number.isInteger(payload.expectedVersion) ||
      payload.expectedVersion! < 0
    )
      return adminJson({ error: 'invalid_request' }, 400);
    const defaults = defaultCommerceCatalog();
    let value: Product | PromotionSettings;
    if (payload.kind === 'product') {
      const parsed = productSettingsSchema.safeParse(payload.value);
      if (!parsed.success) return adminJson({ error: 'invalid_product' }, 400);
      const original = defaults.products.find(
        (p) => p.slug === parsed.data.slug,
      );
      if (!original) return adminJson({ error: 'unknown_product' }, 400);
      value = {
        ...parsed.data,
        video: parsed.data.video || original.video,
        available: Object.values(parsed.data.stocks).some((n) => n > 0),
        updatedAt: new Date().toISOString(),
      };
    } else {
      const parsed = promotionSettingsSchema.safeParse(payload.value);
      if (!parsed.success)
        return adminJson({ error: 'invalid_promotion' }, 400);
      const original = defaults.promotions.find(
        (p) => p.slug === parsed.data.slug,
      );
      if (!original) return adminJson({ error: 'unknown_promotion' }, 400);
      // Package contents stay fixed so the artwork and fulfillment snapshot agree.
      value = {
        ...parsed.data,
        components: original.components,
        includedVarieties: original.includedVarieties,
        updatedAt: new Date().toISOString(),
      };
    }
    const key = payload.kind + ':' + value.slug;
    const version = await adminTransaction(async (client) => {
      await client.query('select pg_advisory_xact_lock(hashtext($1))', [key]);
      const current = (
        await client.query(
          'select version,value from cuates_commerce.catalog_settings where key=$1',
          [key],
        )
      ).rows[0];
      if ((current?.version || 0) !== payload.expectedVersion)
        throw new Error('version_conflict');
      if (payload.kind === 'promotion') {
        const promotion = promotionSettingsSchema.parse(value);
        const previous =
          current?.value ??
          defaults.promotions.find((p) => p.slug === promotion.slug)!;
        const stockChanged =
          promotion.stock !== previous.stock ||
          promotion.stockUpdatedAt !== previous.stockUpdatedAt;
        const shippingChanged =
          promotion.shippingIncluded !== previous.shippingIncluded;
        await client.query('select pg_advisory_xact_lock(hashtext($1))', [
          'promotion-stock:' + promotion.slug,
        ]);
        if (stockChanged || shippingChanged)
          await expirePromotionCheckouts(client, promotion.slug);
        value = {
          ...promotion,
          stockUpdatedAt:
            promotion.stock === undefined
              ? undefined
              : stockChanged
                ? (
                    await client.query<{ at: Date }>(
                      'select clock_timestamp() as at',
                    )
                  ).rows[0].at.toISOString()
                : previous.stockUpdatedAt,
        };
      }
      const saved = (
        await client.query(
          `insert into cuates_commerce.catalog_settings(key,value,updated_by) values($1,$2,$3) on conflict(key) do update set value=$2,version=catalog_settings.version+1,updated_at=now(),updated_by=$3 returning version`,
          [key, JSON.stringify(value), identity.email],
        )
      ).rows[0];
      await client.query(
        'insert into cuates_commerce.catalog_activity(id,key,actor,version) values($1,$2,$3,$4)',
        [randomUUID(), key, identity.email, saved.version],
      );
      return saved.version;
    });
    return adminJson({ value, version });
  } catch (error) {
    return adminJson(
      {
        error:
          error instanceof Error && error.message === 'version_conflict'
            ? 'version_conflict'
            : 'admin_unavailable',
      },
      error instanceof Error && error.message === 'version_conflict'
        ? 409
        : 503,
    );
  }
}
