import { z } from 'zod';
import { products, type Product } from '@/data/products';
import { promotions, type PromotionSettings } from '@/data/promotion';
const mediaPath = z
  .string()
  .max(2048)
  .refine((value) => {
    if (Array.from(value).some((character) => character.charCodeAt(0) < 32))
      return false;
    if (
      (value.startsWith('/assets/') &&
        new URL(value, 'https://catalog.invalid').pathname.startsWith(
          '/assets/',
        )) ||
      /^\/\.netlify\/functions\/catalog-media\?id=[a-f0-9-]{36}$/.test(value)
    )
      return true;
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && !u.username && !u.password;
    } catch {
      return false;
    }
  });
const translation = z.object({
  es: z.string().trim().min(1).max(5000),
  en: z.string().trim().min(1).max(5000),
});
const price = z.number().int().min(0).max(10000000).nullable();
const stock = z.number().int().min(0).max(1000000);
export const productSettingsSchema = z.object({
  slug: z.string(),
  name: z.string().trim().min(1).max(120),
  stocks: z.object({ halfOz: stock, oz: stock, qp: stock }),
  available: z.boolean(),
  updatedAt: z.string().nullable(),
  prices: z.object({ halfOz: price, oz: price, qp: price }),
  orderPrices: z.object({ piece: price, hp: price, qp: price }).optional(),
  accent: z.enum(['candy', 'pink', 'ice', 'green']),
  images: z.array(mediaPath).min(1).max(30),
  cardImage: mediaPath.or(z.literal('')).optional(),
  mobileImage: mediaPath.or(z.literal('')).optional(),
  video: mediaPath.or(z.literal('')).optional(),
  videoPoster: mediaPath.or(z.literal('')).optional(),
  campaignImage: mediaPath.or(z.literal('')).optional(),
  description: translation,
  attributes: z.object({
    es: z.array(z.string().max(120)).max(20),
    en: z.array(z.string().max(120)).max(20),
  }),
  featured: z.boolean(),
  hidden: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
});
export const promotionSettingsSchema = z
  .object({
    slug: z.string(),
    names: translation,
    descriptions: translation,
    image: mediaPath,
    gallery: z.array(mediaPath).min(1).max(10).optional(),
    componentMedia: z.boolean().optional(),
    priceCents: z.number().int().min(1).max(10000000),
    normalPriceCents: z.number().int().min(0).max(10000000).optional(),
    shippingIncluded: z.boolean(),
    inventorySource: z.enum(['components', 'package']).optional(),
    stock: stock.optional(),
    stockUpdatedAt: z.iso.datetime().optional(),
    includedVarieties: z
      .array(
        z.object({
          slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
          name: z.string().trim().min(1).max(120),
        }),
      )
      .min(1)
      .max(10)
      .optional(),
    active: z.boolean(),
    available: z.boolean(),
    hidden: z.boolean(),
    updatedAt: z.string().nullable(),
    components: z
      .array(
        z.object({
          slug: z.string(),
          presentation: z.enum(['halfOz', 'oz', 'qp', 'sample3_5g']),
          quantity: z.literal(1),
        }),
      )
      .min(0)
      .max(10),
  })
  .refine(
    (value) =>
      (value.components.length > 0 ||
        Boolean(value.includedVarieties?.length)) &&
      (!value.includedVarieties?.length || value.inventorySource === 'package'),
    {
      message:
        'A package must have contents; named varieties require package inventory.',
    },
  );
export type CommerceCatalog = {
  products: Product[];
  promotions: PromotionSettings[];
  versions?: Record<string, number>;
};
export const defaultCommerceCatalog = (): CommerceCatalog => ({
  products: structuredClone(products),
  promotions: structuredClone([...promotions]),
});
