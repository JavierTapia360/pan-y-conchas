'use client';
import { refreshLegacyProductMedia } from '@/data/products';
import {
  defaultCommerceCatalog,
  type CommerceCatalog,
} from '@/lib/catalog-settings';
export const COMMERCE_UPDATED = 'cf-commerce-updated';
let cache: CommerceCatalog | null = null;
let pending: Promise<CommerceCatalog> | null = null;
let revision = 0;
export async function fetchCommerceCatalog() {
  if (pending) return pending;
  const startedAt = revision;
  pending = fetch('/.netlify/functions/storefront-catalog', {
    cache: 'no-store',
  })
    .then(async (response) => {
      if (
        response.status === 401 &&
        response.headers.get('X-Cuates-Access-Required') === '1'
      ) {
        window.location.reload();
      }
      if (!response.ok) throw new Error('catalog_unavailable');
      const result = (await response.json()) as CommerceCatalog;
      if (!Array.isArray(result.products) || !Array.isArray(result.promotions))
        throw new Error('catalog_unavailable');
      if (startedAt !== revision && cache) return cache;
      cache = {
        ...result,
        products: result.products.map(refreshLegacyProductMedia),
      };
      window.dispatchEvent(new Event(COMMERCE_UPDATED));
      return cache;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
export function currentCommerceCatalog() {
  return cache || defaultCommerceCatalog();
}
export async function saveCommerceSetting(
  kind: 'product' | 'promotion',
  value: unknown,
  version?: number,
) {
  const session = await fetch('/.netlify/functions/admin-session', {
    cache: 'no-store',
  });
  if (!session.ok) {
    if (session.status === 401)
      window.dispatchEvent(new Event('cf-admin-unauthorized'));
    throw new Error('session_expired');
  }
  const identity = (await session.json()) as { csrf: string };
  const key = kind + ':' + (value as { slug: string }).slug;
  const expectedVersion =
    version ?? currentCommerceCatalog().versions?.[key] ?? 0;
  const response = await fetch('/.netlify/functions/admin-catalog', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': identity.csrf,
    },
    body: JSON.stringify({ kind, value, expectedVersion }),
  });
  const result = (await response.json()) as {
    value: unknown;
    version: number;
    error?: string;
  };
  if (!response.ok) {
    if (response.status === 401)
      window.dispatchEvent(new Event('cf-admin-unauthorized'));
    throw new Error(result.error || 'save_failed');
  }
  revision++;
  const previous = currentCommerceCatalog();
  cache = {
    ...previous,
    products:
      kind === 'product'
        ? previous.products.map((item) =>
            item.slug === (value as { slug: string }).slug
              ? (result.value as CommerceCatalog['products'][number])
              : item,
          )
        : previous.products,
    promotions:
      kind === 'promotion'
        ? previous.promotions.map((item) =>
            item.slug === (value as { slug: string }).slug
              ? (result.value as CommerceCatalog['promotions'][number])
              : item,
          )
        : previous.promotions,
    versions: { ...previous.versions, [key]: result.version },
  };
  window.dispatchEvent(new Event(COMMERCE_UPDATED));
  return result.value;
}
