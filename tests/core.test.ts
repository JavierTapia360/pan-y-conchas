import { describe, expect, it } from 'vitest';
import { detectLanguageFrom } from '@/lib/language';
import { statusToAvailability } from '@/lib/availability';
import { assertMerchProduct } from '@/lib/commerce-guard';
import {
  hasAvailablePresentation,
  products,
  refreshLegacyProductMedia,
} from '@/data/products';
import { productPhotos } from '@/lib/product-photos';
import { assets } from '@/data/assets';
import {
  getCatalogPresentationLabel,
  getCatalogPrice,
  isPromotionComponentsAvailable,
} from '@/data/catalog-cart';
import { waxProduct } from '@/data/wax';
import {
  contactSchema,
  adminProductSchema,
  inventorySchema,
  merchProductSchema,
  newsletterSchema,
} from '@/lib/validation';
import { normalizeLocalProduct } from '@/lib/local-catalog';
import { normalizeLocalWaxSettings } from '@/lib/local-wax';
import { reconcileCartItems } from '@/components/catalog-cart-provider';
import { buildTelegramOrderText, buildTelegramOrderUrl } from '@/lib/telegram';
import { en } from '@/locales/en';
import { es } from '@/locales/es';
import { promotionDefaults, promotions } from '@/data/promotion';
import { normalizePromotion } from '@/lib/local-promotion';
import { calculateShippingCents } from '@/lib/shipping';
import { shouldShowPromotion } from '@/lib/promotion-visibility';
import {
  quoteStockedCheckout,
  stockedCatalog,
} from './fixtures/stocked-catalog';

describe('core rules', () => {
  it('keeps the previous promotions visible and adds the new QP promotion', () => {
    expect(promotionDefaults).toMatchObject({
      slug: 'test-run',
      priceCents: 6500,
      shippingIncluded: true,
      active: true,
      available: true,
      hidden: false,
    });
    expect(promotionDefaults.names).toEqual({ es: 'TEST RUN', en: 'TEST RUN' });
    expect(
      promotions.map(({ slug, priceCents }) => ({ slug, priceCents })),
    ).toEqual([
      { slug: 'test-run', priceCents: 6500 },
      { slug: 'lupeso', priceCents: 30000 },
      { slug: 'christmas-white-gummies-zkittlez', priceCents: 19199 },
      { slug: 'christmas-jelly-bubblegum-qp', priceCents: 56000 },
      { slug: 'christmas-white-gummies-zkittlez-qp', priceCents: 59200 },
    ]);
  });

  it('applies $17 shipping once and keeps every promotion shipping-free', () => {
    expect(calculateShippingCents([])).toBe(0);
    expect(
      calculateShippingCents([
        { slug: 'christmas-white-gummies-zkittlez', quantity: 1 },
      ]),
    ).toBe(0);
    expect(
      calculateShippingCents([
        { slug: 'christmas-white-gummies-zkittlez', quantity: 2 },
      ]),
    ).toBe(0);
    expect(calculateShippingCents([{ slug: 'test-run', quantity: 1 }])).toBe(0);
    expect(
      calculateShippingCents([
        { slug: 'christmas-jelly-bubblegum-qp', quantity: 1 },
      ]),
    ).toBe(0);
    expect(calculateShippingCents([{ slug: 'cereal-milk', quantity: 1 }])).toBe(
      1700,
    );
    expect(
      calculateShippingCents([
        { slug: 'christmas-white-gummies-zkittlez', quantity: 1 },
        { slug: 'mac-1', quantity: 3 },
      ]),
    ).toBe(1700);
    expect(
      10499 + calculateShippingCents([{ slug: 'cereal-milk', quantity: 1 }]),
    ).toBe(12199);
  });

  it('normalizes local promotion values and rejects invalid prices', () => {
    expect(
      normalizePromotion({ priceCents: 18000, active: false }),
    ).toMatchObject({
      priceCents: 18000,
      active: false,
    });
    expect(normalizePromotion({ priceCents: -1 }).priceCents).toBe(6500);
    expect(normalizePromotion({ priceCents: Number.NaN }).priceCents).toBe(
      6500,
    );
  });

  it('requires every component-backed sampler component to remain available', () => {
    const componentSampler = {
      ...promotionDefaults,
      inventorySource: 'components' as const,
    };
    expect(
      isPromotionComponentsAvailable(
        componentSampler,
        stockedCatalog().products,
      ),
    ).toBe(true);
    const unavailable = stockedCatalog().products.map((product) =>
      product.slug === 'cereal-milk'
        ? { ...product, stocks: { ...product.stocks, halfOz: 0 } }
        : product,
    );
    expect(isPromotionComponentsAvailable(componentSampler, unavailable)).toBe(
      false,
    );
  });

  it('shows the promotion only after age verification and once per session', () => {
    const ready = {
      ageVerified: true,
      seen: false,
      active: true,
      available: true,
      hidden: false,
    };
    expect(shouldShowPromotion(ready)).toBe(true);
    expect(shouldShowPromotion({ ...ready, ageVerified: false })).toBe(false);
    expect(shouldShowPromotion({ ...ready, seen: true })).toBe(false);
    expect(shouldShowPromotion({ ...ready, active: false })).toBe(false);
    expect(shouldShowPromotion({ ...ready, available: false })).toBe(false);
    expect(shouldShowPromotion({ ...ready, hidden: true })).toBe(false);
  });

  it('manual locale wins over browser locale', () =>
    expect(detectLanguageFrom('en', ['es-MX'])).toBe('en'));
  it('detects Spanish and falls back to English', () => {
    expect(detectLanguageFrom(null, ['es-MX', 'en-US'])).toBe('es');
    expect(detectLanguageFrom(null, ['fr-FR'])).toBe('en');
  });
  it('maps every availability state', () => {
    expect(statusToAvailability('AVAILABLE')).toBe(true);
    expect(statusToAvailability('SOLD_OUT')).toBe(false);
    expect(statusToAvailability('HIDDEN')).toBeNull();
  });
  it('keeps product slugs valid and unique', () => {
    const slugs = products.map((product) => product.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.every((slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))).toBe(
      true,
    );
  });
  it('uses the definitive product names, prices and one unique Flower video', () => {
    const bySlug = new Map(products.map((product) => [product.slug, product]));
    expect(bySlug.get('mac-1')).toMatchObject({
      name: 'SNOWBALL',
      prices: { qp: 32250, oz: 11999, halfOz: 6499 },
    });
    expect(bySlug.get('jelly-donut')).toMatchObject({
      name: 'JELLY DONUT',
      prices: { qp: 32250, oz: 11999, halfOz: 6499 },
    });
    expect(bySlug.get('skittles')).toMatchObject({
      name: 'ZKITTLEZ',
      prices: { qp: 32250, oz: 11999, halfOz: 6499 },
    });
    expect(bySlug.get('frosted-fuel')).toMatchObject({
      name: 'FROSTED FUEL',
      prices: { qp: 45000, oz: 17000, halfOz: 8000 },
    });
    for (const slug of ['bubble-gum', 'cereal-milk']) {
      expect(bySlug.get(slug)).toMatchObject({
        stocks: { qp: 0, oz: 0, halfOz: 0 },
        prices: { qp: 28999, oz: 10499, halfOz: 5999 },
      });
    }
    expect(bySlug.get('white-gummies')).toMatchObject({
      name: 'WHITE GUMMIES',
      stocks: { qp: 10, oz: 10, halfOz: 10 },
      prices: { qp: 32250, oz: 11999, halfOz: 6499 },
    });
    expect(bySlug.get('bubble-gum')?.name).toBe('BUBBLEGUM GELATO');
    const videos = products.map((product) => product.video);
    expect(videos.every(Boolean)).toBe(true);
    expect(new Set(videos).size).toBe(10);
    expect(products.every((product) => Boolean(product.videoPoster))).toBe(
      true,
    );
    expect('video' in assets.wax).toBe(false);
  });
  it('uses the bilingual slogan without effect or variety-type claims in product copy', () => {
    expect(es.about.title).toBe(
      'CULTIVANDO SUEÑOS, COSECHANDO LO EXTRAORDINARIO',
    );
    expect(en.about.title).toBe(
      'CULTIVATING DREAMS, HARVESTING THE EXTRAORDINARY',
    );

    expect(
      products.every(
        (product) =>
          product.attributes.es.length === 0 &&
          product.attributes.en.length === 0,
      ),
    ).toBe(true);
    expect(
      JSON.stringify(
        products.map(({ description, attributes }) => ({
          description,
          attributes,
        })),
      ),
    ).not.toMatch(
      /THC|INDICA|ÍNDICA|HYBRID|HÍBRIDA|EUPHORIA|EUFORIA|RELAX|RELAJ|FLOWER|FLORAL/i,
    );
  });
  it('uses the approved bilingual client copy and official brand assets', () => {
    expect(en.announcement).toBe('CUATESFARMZ · Catalog');
    expect(es.announcement).toBe('CUATESFARMZ · Catálogo');
    expect(en.nav.flower).toBe('Exclusive Drop');
    expect(es.nav.flower).toBe('Exclusive Drop');
    expect(en.home.planeLine).toBe('LIFE IS BETTER ON THE PLANE');
    expect(es.home.planeLine).toBe('EN EL AVIÓN LA VIDA ES MEJOR');
    expect(en.home.cloudLine).toBe(
      'FLYING THROUGH THE CLOUDS, WE ALWAYS BRING IT WITH US',
    );
    expect(es.home.cloudLine).toBe(
      'VOLANDO POR LAS NUBES SIEMPRE NOS LA LLEVAMOS',
    );
    expect(assets.extras).toMatchObject({
      logo: '/assets/brand/holiday/cuates-christmas-logo-transparent.png',
      planeDecoration: '/assets/brand/new/decoracion-avion-transparente.png',
      chaseDecoration:
        '/assets/brand/decoracion-persecucion-policia-personajes.jpg',
    });
  });
  it('keeps every current Flower cover first and every gallery source unique', () => {
    const galleryImages = products.flatMap((product) => product.images);
    const bySlug = new Map(products.map((product) => [product.slug, product]));
    expect(bySlug.get('mac-1')?.images).toEqual([
      '/assets/flower/identity/mac-1-cover.png',
      '/assets/flower/mac-1/mac1_secundaria_01.jpg',
      '/assets/flower/mac-1/mac1_secundaria_02.jpg',
      '/assets/flower/mac-1/mac1_secundaria_03.jpg',
    ]);
    expect(bySlug.get('jelly-donut')?.images).toHaveLength(5);
    expect(bySlug.get('frosted-fuel')?.images).toHaveLength(5);
    expect(bySlug.get('jelly-donut')?.images[0]).toBe(
      '/assets/flower/identity/jelly-donut-cover.png',
    );
    expect(bySlug.get('frosted-fuel')?.images[0]).toBe(
      '/assets/flower/identity/frosted-fuel-cover.png',
    );
    expect(
      products
        .filter((product) =>
          ['bubble-gum', 'cereal-milk', 'white-gummies'].includes(product.slug),
        )
        .every((product) => product.images[0].endsWith('/principal.png')),
    ).toBe(true);
    expect(bySlug.get('bubble-gum')?.images).toHaveLength(5);
    expect(bySlug.get('cereal-milk')?.images).toHaveLength(5);
    expect(bySlug.get('white-gummies')?.images).toHaveLength(6);
    for (const [slug, media] of Object.entries(assets.varietyRefresh)) {
      const product = bySlug.get(slug)!;
      expect(product.images[0]).toBe(media.logo);
      expect(productPhotos(product)).toEqual(media.photos);
      expect(product.cardImage).toBe(media.photos[0]);
    }
    expect(new Set(galleryImages).size).toBe(galleryImages.length);
    expect(assets.mac1.video).toBe('/assets/Mac 1/Official MAC 1 HD.mp4');
    expect(assets.mac1.cover).toBe('/assets/flower/identity/mac-1-cover.png');
  });
  it('updates the retired Zkittlez gallery while preserving live inventory and custom media', () => {
    const current = products.find((product) => product.slug === 'skittles')!;
    const retired = {
      ...current,
      available: false,
      stocks: { halfOz: 0, oz: 0, qp: 0 },
      images: [assets.skittles.cover, ...assets.skittles.images.slice(1)],
      cardImage: assets.skittles.cover,
      video: assets.skittles.video,
      videoPoster: assets.skittles.cover,
    };
    expect(refreshLegacyProductMedia(retired)).toMatchObject({
      available: false,
      stocks: retired.stocks,
      orderPrices: current.orderPrices,
      images: current.images,
      cardImage: current.cardImage,
      video: current.video,
      videoPoster: current.videoPoster,
    });
    const custom = {
      ...retired,
      images: ['/assets/custom/photo.webp'],
      video: '/assets/custom/video.mp4',
    };
    expect(refreshLegacyProductMedia(custom)).toMatchObject({
      images: custom.images,
      video: custom.video,
    });
  });
  it('keeps WAX coming soon with the definitive pack prices preserved', () => {
    expect(waxProduct).toMatchObject({
      slug: 'wax',
      status: 'COMING_SOON',
      available: false,
      inventoryMode: 'availability',
      prices: { pieces5: 10000, pieces10: 19000, pieces25: 35000 },
      perPiecePrices: { pieces5: 2000, pieces10: 1900, pieces25: 1400 },
    });
    expect('stocks' in waxProduct).toBe(false);
    expect(getCatalogPresentationLabel('pieces5', 'es')).toBe('5 PIEZAS');
    expect(getCatalogPresentationLabel('pieces5', 'en')).toBe('5 PIECES');
    expect(getCatalogPrice(waxProduct, 'pieces25')).toBe(35000);
  });
  it('normalizes local WAX availability without inventing stock', () => {
    expect(normalizeLocalWaxSettings({ available: false })).toEqual({
      available: false,
      updatedAt: null,
    });
    expect(normalizeLocalWaxSettings({ available: 'no' })).toEqual({
      available: false,
      updatedAt: null,
    });
  });
  it('removes legacy WAX lines while it is coming soon', () => {
    const items = [
      { slug: 'wax', presentation: 'pieces10' as const, quantity: 3 },
    ];
    expect(reconcileCartItems(items, [waxProduct]).items).toEqual([]);
  });
  it('derives the simple product status from presentation availability', () => {
    expect(hasAvailablePresentation({ halfOz: 0, oz: 1, qp: 0 })).toBe(true);
    expect(hasAvailablePresentation({ halfOz: 0, oz: 0, qp: 0 })).toBe(false);
  });
  it('rejects regulated catalog products from merch commerce', () => {
    expect(() =>
      assertMerchProduct({ productType: 'catalog' } as never),
    ).toThrow('REGULATED_CATALOG_PRODUCT_REJECTED');
  });
  it('validates contact payloads', () => {
    expect(
      contactSchema.safeParse({
        name: 'Ana',
        email: 'ana@example.com',
        state: 'CA',
        subject: 'Hello',
        message: 'A general question.',
        language: 'es',
        company_website: '',
      }).success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({
        name: 'A',
        email: 'bad',
        state: '',
        subject: '',
        message: 'x',
        language: 'es',
      }).success,
    ).toBe(false);
  });
  it('requires explicit newsletter consent', () => {
    expect(
      newsletterSchema.safeParse({
        email: 'ana@example.com',
        language: 'es',
        consent: true,
      }).success,
    ).toBe(true);
    expect(
      newsletterSchema.safeParse({
        email: 'ana@example.com',
        language: 'es',
        consent: false,
      }).success,
    ).toBe(false);
  });
  it('accepts only the isolated merch model', () => {
    expect(
      merchProductSchema.safeParse({
        id: 'shirt-1',
        slug: 'shirt-1',
        name: 'Shirt',
        descriptionEs: '',
        descriptionEn: '',
        priceCents: 2500,
        inventory: 2,
        active: false,
        images: [],
        variants: [{ size: 'M' }],
        productType: 'merch',
      }).success,
    ).toBe(true);
    expect(
      merchProductSchema.safeParse({
        id: 'flower',
        slug: 'flower',
        name: 'Flower',
        descriptionEs: '',
        descriptionEn: '',
        priceCents: 1,
        inventory: 1,
        active: true,
        images: [],
        variants: [],
        productType: 'catalog',
      }).success,
    ).toBe(false);
  });
  it('validates inventory without accepting negative or fractional stock', () => {
    expect(
      inventorySchema.safeParse({
        slug: 'skittles',
        stocks: { halfOz: 8, oz: 4, qp: 1 },
      }).success,
    ).toBe(true);
    expect(
      inventorySchema.safeParse({
        slug: 'skittles',
        stocks: { halfOz: -1, oz: 4, qp: 1 },
      }).success,
    ).toBe(false);
    expect(
      inventorySchema.safeParse({
        slug: 'skittles',
        stocks: { halfOz: 1.5, oz: 4, qp: 1 },
      }).success,
    ).toBe(false);
  });
  it('caps a saved cart to current stock and removes sold-out lines', () => {
    const reconciled = reconcileCartItems(
      [
        { slug: 'skittles', presentation: 'qp', quantity: 4 },
        { slug: 'frosted-fuel', presentation: 'halfOz', quantity: 2 },
      ],
      [
        {
          slug: 'skittles',
          stocks: { halfOz: 5, oz: 3, qp: 2 },
          prices: { qp: 47000, oz: 18000, halfOz: 9000 },
          hidden: false,
        },
        {
          slug: 'frosted-fuel',
          stocks: { halfOz: 0, oz: 2, qp: 1 },
          prices: { qp: 45000, oz: 17000, halfOz: 8000 },
          hidden: false,
        },
      ],
    );
    expect(reconciled.items).toEqual([
      { slug: 'skittles', presentation: 'qp', quantity: 2 },
    ]);
    expect(reconciled.adjustment).toEqual({
      slug: 'skittles',
      presentation: 'qp',
      stock: 2,
    });
  });
  it('removes depleted varieties from a saved cart', () => {
    const result = reconcileCartItems(
      [
        { slug: 'bubble-gum', presentation: 'qp', quantity: 12 },
        { slug: 'cereal-milk', presentation: 'oz', quantity: 10 },
      ],
      products,
    );
    expect(result.items).toEqual([]);
  });
  it('keeps JELLY DONUT and SNOWBALL sold out after older local stock snapshots', () => {
    for (const slug of ['jelly-donut', 'mac-1']) {
      const fallback = products.find((product) => product.slug === slug)!;
      const normalized = normalizeLocalProduct(
        {
          ...fallback,
          stocks: { halfOz: 0, oz: 0, qp: 0 },
          available: false,
          updatedAt: '2026-11-24T23:48:05.000Z',
        },
        fallback,
      );
      expect(normalized.stocks).toEqual(fallback.stocks);
      expect(normalized.available).toBe(false);
      expect(
        reconcileCartItems(
          [{ slug, presentation: 'oz', quantity: 1 }],
          products,
        ).items,
      ).toEqual([]);
    }
    expect(
      isPromotionComponentsAvailable(
        promotions.find((p) => p.slug === 'christmas-jelly-bubblegum-qp')!,
        products,
      ),
    ).toBe(false);
  });

  it('quotes checkout totals from catalog data and enforces combined stock', () => {
    expect(
      quoteStockedCheckout(
        [
          {
            slug: 'christmas-white-gummies-zkittlez',
            presentation: 'bundle',
            quantity: 1,
          },
        ],
        'en',
      ),
    ).toMatchObject({
      subtotalCents: 19199,
      shippingCents: 0,
      totalCents: 19199,
    });
    expect(
      quoteStockedCheckout(
        [
          { slug: 'mac-1', presentation: 'oz', quantity: 1 },
          {
            slug: 'christmas-white-gummies-zkittlez',
            presentation: 'bundle',
            quantity: 1,
          },
        ],
        'es',
      ).totalCents,
    ).toBe(19199 + 11999 + 1700);
    expect(() =>
      quoteStockedCheckout(
        [
          {
            slug: 'christmas-white-gummies-zkittlez',
            presentation: 'bundle',
            quantity: 10,
          },
          { slug: 'cereal-milk', presentation: 'oz', quantity: 1 },
        ],
        'en',
      ),
    ).toThrow('unavailable_item');
    expect(() =>
      quoteStockedCheckout(
        [{ slug: 'frosted-fuel', presentation: 'oz', quantity: 1 }],
        'en',
      ),
    ).toThrow('unavailable_item');
  });
  it('updates an untouched local SKITTLES name without changing its stable slug', () => {
    const fallback = products.find((product) => product.slug === 'skittles')!;
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        name: 'SKITTLES',
        videoPoster:
          '/assets/skittles/ChatGPT Image 8 sept 2026, 04_09_42 a.m..webp',
      },
      fallback,
    );
    expect(normalized.name).toBe('ZKITTLEZ');
    expect(normalized.videoPoster).toBe(fallback.videoPoster);
  });
  it('updates the former local BUBBLE GUM default name', () => {
    const fallback = products.find((product) => product.slug === 'bubble-gum')!;
    expect(
      normalizeLocalProduct({ ...fallback, name: 'BUBBLE GUM' }, fallback).name,
    ).toBe('BUBBLEGUM GELATO');
  });
  it('replaces retired local gallery covers with the current principal art', () => {
    const fallback = products.find((product) => product.slug === 'mac-1')!;
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        images: [
          '/assets/flower/mac-1/principal.png',
          ...fallback.images.slice(1),
        ],
      },
      fallback,
    );
    expect(normalized.images).toEqual(fallback.images);
  });
  it('normalizes invalid local edits without accepting negative values', () => {
    const fallback = products[0];
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        name: '  LOCAL NAME  ',
        stocks: { halfOz: -2, oz: 3.4, qp: 2 },
        prices: { halfOz: -100, oz: null, qp: 52000 },
      },
      fallback,
    );
    expect(normalized.name).toBe('LOCAL NAME');
    expect(normalized.stocks).toEqual({
      ...fallback.stocks,
      qp: 2,
    });
    expect(normalized.prices).toEqual({
      ...fallback.prices,
      oz: null,
      qp: 52000,
    });
    expect(normalized.available).toBe(true);
  });
  it('migrates an untouched retired gallery to the approved secondary set', () => {
    const fallback = products.find((product) => product.slug === 'mac-1')!;
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        images: [
          fallback.images[0],
          '/assets/flower/mac-1/product-1.png',
          '/assets/flower/mac-1/product-2.png',
        ],
      },
      fallback,
    );

    expect(normalized.images).toEqual(fallback.images);
  });
  it('migrates the untouched former FROSTED FUEL sold-out default', () => {
    const fallback = products.find(
      (product) => product.slug === 'frosted-fuel',
    )!;
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        stocks: { halfOz: 0, oz: 0, qp: 0 },
        available: false,
        updatedAt: null,
      },
      fallback,
    );

    expect(normalized.stocks).toEqual(fallback.stocks);
    expect(normalized.available).toBe(true);
  });
  it('preserves an explicit Admin sold-out edit for FROSTED FUEL', () => {
    const fallback = products.find(
      (product) => product.slug === 'frosted-fuel',
    )!;
    const updatedAt = '2026-09-17T06:00:00.000Z';
    const normalized = normalizeLocalProduct(
      {
        ...fallback,
        stocks: { halfOz: 0, oz: 0, qp: 0 },
        available: false,
        updatedAt,
      },
      fallback,
    );

    expect(normalized.stocks).toEqual({ halfOz: 0, oz: 0, qp: 0 });
    expect(normalized.available).toBe(false);
    expect(normalized.updatedAt).toBe(updatedAt);
  });
  it('removes hidden products from a saved catalog cart', () => {
    expect(
      reconcileCartItems(
        [{ slug: 'mac-1', presentation: 'oz', quantity: 1 }],
        [
          {
            slug: 'mac-1',
            stocks: { halfOz: 12, oz: 12, qp: 12 },
            prices: { qp: 52000, oz: 20000, halfOz: 11000 },
            hidden: true,
          },
        ],
      ).items,
    ).toEqual([]);
  });
  it('requires stock and nullable presentation prices for admin saves', () => {
    const product = products[0];
    expect(
      adminProductSchema.safeParse({
        slug: product.slug,
        name: product.name,
        status: 'AVAILABLE',
        featured: true,
        active: true,
        sortOrder: 0,
        accent: product.accent,
        descriptionEs: product.description.es,
        descriptionEn: product.description.en,
        stocks: { halfOz: 8, oz: 4, qp: 1 },
        prices: { halfOz: null, oz: 20000, qp: 52000 },
        media: [...product.images],
        video: product.video || '',
      }).success,
    ).toBe(true);
  });
  it('enforces an independent stock limit for each presentation', () => {
    const reconciled = reconcileCartItems(
      [
        { slug: 'mac-1', presentation: 'qp', quantity: 2 },
        { slug: 'mac-1', presentation: 'oz', quantity: 2 },
      ],
      [
        {
          slug: 'mac-1',
          stocks: { halfOz: 0, oz: 3, qp: 1 },
          prices: { qp: 52000, oz: 20000, halfOz: null },
          hidden: false,
        },
      ],
    );
    expect(reconciled.items).toEqual([
      { slug: 'mac-1', presentation: 'qp', quantity: 1 },
      { slug: 'mac-1', presentation: 'oz', quantity: 2 },
    ]);
    expect(reconciled.adjustment).toEqual({
      slug: 'mac-1',
      presentation: 'qp',
      stock: 1,
    });
  });
  it('removes a saved line when its presentation price is null', () => {
    expect(
      reconcileCartItems(
        [{ slug: 'mac-1', presentation: 'halfOz', quantity: 1 }],
        [
          {
            slug: 'mac-1',
            stocks: { halfOz: 12, oz: 12, qp: 12 },
            prices: { qp: 52000, oz: 20000, halfOz: null },
            hidden: false,
          },
        ],
      ).items,
    ).toEqual([]);
  });
  it('builds an encoded Telegram order handoff with cart and customer data', () => {
    const order = {
      language: 'es' as const,
      lines: [
        {
          name: 'MAC 1',
          presentation: 'oz' as const,
          quantity: 2,
          unitPriceCents: 20000,
        },
      ],
      subtotalCents: 40000,
      shippingCents: 1700,
      totalCents: 41700,
      customer: {
        name: 'Ana Pérez',
        address: '123 Main St',
        residenceType: 'apartment' as const,
        apartmentNumber: '4B',
        buildingTower: 'Torre Norte',
        city: 'Los Angeles',
        state: 'California',
        zip: '90001',
        phone: '+1 555 0100',
        notes: 'Tocar el timbre una vez.',
      },
    };
    const text = buildTelegramOrderText(order);
    expect(text).toContain('MAC 1 / Oz');
    expect(text).toContain('Cantidad: 2');
    expect(text).toContain('SUBTOTAL: $400.00');
    expect(text).toContain('Nombre: Ana Pérez');
    expect(text).toContain('Tipo de vivienda: Departamento');
    expect(text).toContain('Número de departamento: 4B');
    expect(text).toContain('Edificio / Torre: Torre Norte');
    expect(text).toContain('Notas de entrega: Tocar el timbre una vez.');
    const url = buildTelegramOrderUrl(order);
    expect(url).toMatch(/^https:\/\/t\.me\/Cuatesfarmzzz\?text=/);
    expect(decodeURIComponent(url.split('?text=')[1])).toBe(text);
  });
  it('translates WAX packs and residence details in the English order text', () => {
    const text = buildTelegramOrderText({
      language: 'en',
      lines: [
        {
          name: 'WAX',
          presentation: 'pieces25',
          quantity: 2,
          unitPriceCents: 35000,
        },
      ],
      subtotalCents: 70000,
      shippingCents: 1700,
      totalCents: 71700,
      customer: {
        name: 'Alex',
        address: '10 Market St',
        residenceType: 'house',
        city: 'San Diego',
        state: 'California',
        zip: '92101',
        phone: '+1 555 0200',
      },
    });
    expect(text).toContain('WAX / 25 PIECES');
    expect(text).toContain('Quantity: 2');
    expect(text).toContain('SUBTOTAL: $700.00');
    expect(text).toContain('Residence type: House');
  });
});
