import {
  hasAvailablePresentation,
  productPresentationOrder,
  products,
  type Product,
} from '@/data/products';

export const LOCAL_CATALOG_KEY = 'gf_catalog_local_v1';
export const LOCAL_CATALOG_EVENT = 'gf-catalog-local-change';

const retiredPrimaryImages: Partial<Record<Product['slug'], string>> = {
  skittles: '/assets/flower/skittles/principal.png',
  'jelly-donut': '/assets/flower/jelly-donut/principal.png',
  'frosted-fuel': '/assets/flower/frosted-fuel/principal.png',
  'mac-1': '/assets/flower/mac-1/principal.png',
};

export const getDefaultCatalog = () =>
  products.map((product) => ({
    ...product,
    stocks: { ...product.stocks },
    prices: { ...product.prices },
    images: [...product.images],
    description: { ...product.description },
    attributes: {
      en: [...product.attributes.en],
      es: [...product.attributes.es],
    },
  }));

export function normalizeLocalProduct(
  value: unknown,
  fallback: Product,
): Product {
  if (!value || typeof value !== 'object') return fallback;
  const candidate = value as Partial<Product>;
  // Complete catalog snapshots are stored in the browser. Migrate the former
  // untouched FROSTED FUEL default (all zeroes) to the current source value,
  // while preserving any explicit Admin edit identified by its timestamp.
  const isFormerFrostedFuelDefault =
    fallback.slug === 'frosted-fuel' &&
    typeof candidate.updatedAt !== 'string' &&
    productPresentationOrder.every((key) => candidate.stocks?.[key] === 0);
  const hasNewerStockEdit =
    typeof fallback.updatedAt === 'string' &&
    typeof candidate.updatedAt === 'string' &&
    Date.parse(candidate.updatedAt) > Date.parse(fallback.updatedAt);
  const isNewStockDefault =
    typeof fallback.updatedAt === 'string' && !hasNewerStockEdit;
  const candidateStocks =
    isFormerFrostedFuelDefault || isNewStockDefault
      ? fallback.stocks
      : candidate.stocks;
  const retiredPriceSets: Record<string, Product['prices']> = {
    skittles: { halfOz: 9000, oz: 18000, qp: 47000 },
    'jelly-donut': { halfOz: 9000, oz: 18000, qp: 47000 },
    'mac-1': { halfOz: 11000, oz: 20000, qp: 52000 },
    'bubble-gum': { halfOz: 9000, oz: 18000, qp: 47000 },
    'cereal-milk': { halfOz: 9000, oz: 18000, qp: 47000 },
  };
  const retiredPrices = retiredPriceSets[fallback.slug];
  const usesRetiredDefaultPrices =
    retiredPrices != null &&
    productPresentationOrder.every(
      (key) => candidate.prices?.[key] === retiredPrices[key],
    );
  const stocks = Object.fromEntries(
    productPresentationOrder.map((key) => {
      const value = candidateStocks?.[key];
      return [
        key,
        Number.isInteger(value) && Number(value) >= 0
          ? Number(value)
          : fallback.stocks[key],
      ];
    }),
  ) as Product['stocks'];
  const prices = Object.fromEntries(
    productPresentationOrder.map((key) => {
      const value = usesRetiredDefaultPrices
        ? fallback.prices[key]
        : candidate.prices?.[key];
      return [
        key,
        value === null || (Number.isInteger(value) && Number(value) >= 0)
          ? value
          : fallback.prices[key],
      ];
    }),
  ) as Product['prices'];
  const candidateImages = Array.isArray(candidate.images)
    ? candidate.images.filter(
        (item): item is string => typeof item === 'string' && item.length > 0,
      )
    : [...fallback.images];
  const usesRetiredPrimaryImage =
    candidateImages[0] === retiredPrimaryImages[fallback.slug];
  const usesRetiredDefaultGallery =
    (candidateImages[0] === fallback.images[0] || usesRetiredPrimaryImage) &&
    candidateImages.length > 1 &&
    candidateImages.slice(1).every((item) => /\/product-\d+\.png$/.test(item));
  const images = usesRetiredDefaultGallery
    ? [...fallback.images]
    : usesRetiredPrimaryImage
      ? [fallback.images[0], ...candidateImages.slice(1)]
      : candidateImages;
  const usesRetiredDefaultName =
    (fallback.slug === 'mac-1' &&
      typeof candidate.name === 'string' &&
      candidate.name.trim().toUpperCase() === 'MAC 1') ||
    (fallback.slug === 'skittles' &&
      typeof candidate.name === 'string' &&
      candidate.name.trim().toUpperCase() === 'SKITTLES') ||
    (fallback.slug === 'bubble-gum' &&
      typeof candidate.name === 'string' &&
      ['BUBBLE GUM', 'BUBBLE GUM GELATTO'].includes(
        candidate.name.trim().toUpperCase(),
      ));

  return {
    ...fallback,
    name: usesRetiredDefaultName
      ? fallback.name
      : typeof candidate.name === 'string' && candidate.name.trim()
        ? candidate.name.trim()
        : fallback.name,
    stocks,
    prices,
    available: hasAvailablePresentation(stocks),
    updatedAt:
      typeof candidate.updatedAt === 'string'
        ? candidate.updatedAt
        : fallback.updatedAt,
    images: images.length ? images : [...fallback.images],
    cardImage:
      typeof candidate.cardImage === 'string' && candidate.cardImage
        ? candidate.cardImage
        : fallback.cardImage,
    mobileImage:
      typeof candidate.mobileImage === 'string' &&
      images.includes(candidate.mobileImage)
        ? candidate.mobileImage
        : undefined,
    video:
      typeof candidate.video === 'string' && candidate.video
        ? candidate.video
        : undefined,
    videoPoster:
      typeof candidate.videoPoster === 'string' &&
      candidate.videoPoster &&
      !candidate.videoPoster.includes('ChatGPT Image 8 sept 2026')
        ? candidate.videoPoster
        : fallback.videoPoster,
    campaignImage: fallback.campaignImage,
    description: {
      es:
        typeof candidate.description?.es === 'string' &&
        candidate.description.es.trim()
          ? candidate.description.es.trim()
          : fallback.description.es,
      en:
        typeof candidate.description?.en === 'string' &&
        candidate.description.en.trim()
          ? candidate.description.en.trim()
          : fallback.description.en,
    },
    featured:
      typeof candidate.featured === 'boolean'
        ? candidate.featured
        : fallback.featured,
    hidden: fallback.hidden
      ? true
      : typeof candidate.hidden === 'boolean'
        ? candidate.hidden
        : false,
    sortOrder:
      typeof candidate.updatedAt === 'string' &&
      Number.isInteger(candidate.sortOrder) &&
      Number(candidate.sortOrder) >= 0
        ? Number(candidate.sortOrder)
        : fallback.sortOrder,
  };
}

export function readLocalCatalog(): Product[] {
  const defaults = getDefaultCatalog();
  if (typeof window === 'undefined') return defaults;
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(LOCAL_CATALOG_KEY) || '[]',
    ) as unknown;
    if (!Array.isArray(stored)) return defaults;
    const bySlug = new Map(
      stored
        .filter((entry): entry is Partial<Product> & { slug: string } =>
          Boolean(
            entry &&
            typeof entry === 'object' &&
            typeof (entry as Partial<Product>).slug === 'string',
          ),
        )
        .map((entry) => [entry.slug, entry]),
    );
    return defaults
      .map((fallback) =>
        normalizeLocalProduct(bySlug.get(fallback.slug), fallback),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return defaults;
  }
}

export function writeLocalCatalog(next: Product[]) {
  window.localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(LOCAL_CATALOG_EVENT));
}

export function resetLocalCatalog() {
  window.localStorage.removeItem(LOCAL_CATALOG_KEY);
  window.dispatchEvent(new Event(LOCAL_CATALOG_EVENT));
}
