import { assets } from '@/data/assets';

export type Product = {
  slug: string;
  name: string;
  stocks: ProductStocks;
  available: boolean;
  updatedAt: string | null;
  prices: ProductPrices;
  orderPrices?: OrderPrices;
  accent: 'candy' | 'pink' | 'ice' | 'green';
  images: readonly string[];
  cardImage?: string;
  mobileImage?: string;
  video?: string;
  videoPoster?: string;
  campaignImage?: string;
  description: { en: string; es: string };
  attributes: { en: readonly string[]; es: readonly string[] };
  featured: boolean;
  hidden: boolean;
  sortOrder: number;
};

export const productPresentationOrder = ['halfOz', 'oz', 'qp'] as const;
export const adminPresentationOrder = ['qp', 'oz', 'halfOz'] as const;
export type ProductPresentation = (typeof productPresentationOrder)[number];
export type ProductPrices = Record<ProductPresentation, number | null>;
export type ProductStocks = Record<ProductPresentation, number>;

export const orderPresentationOrder = ['piece', 'hp', 'qp'] as const;
export type OrderPresentation = (typeof orderPresentationOrder)[number];
export type OrderPrices = Record<OrderPresentation, number | null>;
export const orderPresentationLabels: Record<OrderPresentation, string> = {
  piece: '1 P',
  hp: 'HP',
  qp: 'QP',
};
export const noOrderPrices: OrderPrices = { piece: null, hp: null, qp: null };

const prices850: OrderPrices = { piece: 106250, hp: 53125, qp: 26562 };
const prices900: OrderPrices = { piece: 112500, hp: 56250, qp: 28125 };

export const productPresentationLabels: Record<ProductPresentation, string> = {
  qp: 'QP',
  oz: 'Oz',
  halfOz: '1/2 Oz',
};

export const hasAvailablePresentation = (stocks: ProductStocks) =>
  productPresentationOrder.some((presentation) => stocks[presentation] > 0);

const initialStocks = (stock: number): ProductStocks => ({
  halfOz: stock,
  oz: stock,
  qp: stock,
});

type RefreshedVariety = keyof typeof assets.varietyRefresh;

function refreshedMedia(slug: RefreshedVariety) {
  const { logo, photos, video } = assets.varietyRefresh[slug];
  return {
    images: [logo, ...photos],
    cardImage: photos[0],
    video,
    videoPoster: photos[0],
  };
}

export function refreshLegacyProductMedia(product: Product): Product {
  if (!Object.hasOwn(assets.varietyRefresh, product.slug)) return product;
  const slug = product.slug as RefreshedVariety;
  const media = refreshedMedia(slug);
  const priorImages =
    slug === 'skittles'
      ? new Set([assets.skittles.cover, ...assets.skittles.images] as string[])
      : new Set([`/assets/demo/varieties/${slug}.webp`]);
  const priorVideo =
    slug === 'skittles' && product.video === assets.skittles.video;
  const galleryChanged =
    product.images.length === 0 ||
    product.images.every((image) => priorImages.has(image));

  return {
    ...product,
    images: galleryChanged ? media.images : product.images,
    cardImage:
      !product.cardImage || priorImages.has(product.cardImage)
        ? media.cardImage
        : product.cardImage,
    mobileImage:
      product.mobileImage && priorImages.has(product.mobileImage)
        ? undefined
        : product.mobileImage,
    video: !product.video || priorVideo ? media.video : product.video,
    videoPoster:
      !product.videoPoster || priorImages.has(product.videoPoster)
        ? media.videoPoster
        : product.videoPoster,
  };
}

// Single source of truth for the static storefront. Prices are stored in cents.
export const products: Product[] = [
  {
    slug: 'skittles',
    name: 'ZKITTLEZ',
    orderPrices: prices850,
    stocks: initialStocks(8),
    available: true,
    updatedAt: null,
    prices: { halfOz: 6499, oz: 11999, qp: 32250 },
    accent: 'candy',
    ...refreshedMedia('skittles'),
    campaignImage: assets.skittles.campaignImage,
    description: {
      en: 'ZKITTLEZ brings together a colorful visual identity and a gallery showing the product from several angles.',
      es: 'ZKITTLEZ reúne una identidad visual colorida y una galería que muestra el producto desde varios ángulos.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 2,
  },
  {
    slug: 'jelly-donut',
    name: 'JELLY DONUT',
    orderPrices: prices850,
    stocks: initialStocks(0),
    available: false,
    updatedAt: '2026-12-15T00:00:00.000Z',
    prices: { halfOz: 6499, oz: 11999, qp: 32250 },
    accent: 'pink',
    images: [assets.jellyDonut.cover, ...assets.jellyDonut.images.slice(1)],
    cardImage: assets.jellyDonut.cover,
    video: assets.jellyDonut.video,
    videoPoster: assets.jellyDonut.cover,
    campaignImage: assets.jellyDonut.campaignImage,
    description: {
      en: 'JELLY DONUT pairs its red and pink artwork with detailed views of the product and its presentation.',
      es: 'JELLY DONUT combina su identidad en rojos y rosas con vistas detalladas del producto y su presentación.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 1,
  },
  {
    slug: 'frosted-fuel',
    name: 'FROSTED FUEL',
    stocks: initialStocks(8),
    available: true,
    updatedAt: null,
    prices: { halfOz: 8000, oz: 17000, qp: 45000 },
    accent: 'ice',
    images: [assets.frostedFuel.cover, ...assets.frostedFuel.images.slice(1)],
    cardImage: assets.frostedFuel.cover,
    video: assets.frostedFuel.video,
    videoPoster: assets.frostedFuel.cover,
    campaignImage: assets.frostedFuel.campaignImage,
    description: {
      en: 'FROSTED FUEL features blue artwork and a gallery with close-up views of the product.',
      es: 'FROSTED FUEL destaca por su identidad azul y una galería con vistas cercanas del producto.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: true,
    sortOrder: 3,
  },
  {
    slug: 'mac-1',
    name: 'SNOWBALL',
    stocks: initialStocks(0),
    available: false,
    updatedAt: '2026-12-15T00:00:00.000Z',
    prices: { halfOz: 6499, oz: 11999, qp: 32250 },
    accent: 'green',
    images: [assets.mac1.cover, ...assets.mac1.images.slice(1)],
    cardImage: assets.mac1.cover,
    video: assets.mac1.video,
    videoPoster: assets.mac1.cover,
    campaignImage: assets.mac1.campaignImage,
    description: {
      en: 'SNOWBALL combines green, black and red artwork with several detailed product views.',
      es: 'SNOWBALL combina una identidad en verde, negro y rojo con varias vistas detalladas del producto.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 0,
  },
  {
    slug: 'bubble-gum',
    name: 'BUBBLEGUM GELATO',
    orderPrices: prices900,
    stocks: initialStocks(0),
    available: false,
    updatedAt: '2026-12-15T00:00:00.000Z',
    prices: { halfOz: 5999, oz: 10499, qp: 28999 },
    accent: 'pink',
    images: assets.bubbleGum.images,
    cardImage: assets.bubbleGum.images[0],
    video: assets.bubbleGum.video,
    videoPoster: assets.bubbleGum.images[0],
    description: {
      en: 'BUBBLEGUM GELATO shows its presentation through a detail gallery and its product video.',
      es: 'BUBBLEGUM GELATO muestra su presentación en una galería de detalles y en su video de producto.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 4,
  },
  {
    slug: 'cereal-milk',
    name: 'CEREAL MILK',
    stocks: initialStocks(0),
    available: false,
    updatedAt: '2026-12-15T00:00:00.000Z',
    prices: { halfOz: 5999, oz: 10499, qp: 28999 },
    accent: 'candy',
    images: assets.cerealMilk.images,
    cardImage: assets.cerealMilk.images[0],
    video: assets.cerealMilk.video,
    videoPoster: assets.cerealMilk.images[0],
    description: {
      en: 'CEREAL MILK pairs cereal-inspired artwork with several detailed views of the product.',
      es: 'CEREAL MILK combina una identidad inspirada en el cereal con varias vistas detalladas del producto.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 5,
  },
  {
    slug: 'white-gummies',
    name: 'WHITE GUMMIES',
    orderPrices: prices900,
    stocks: initialStocks(10),
    available: true,
    updatedAt: null,
    prices: { halfOz: 6499, oz: 11999, qp: 32250 },
    accent: 'candy',
    images: assets.whiteGummies.images,
    cardImage: assets.whiteGummies.images[0],
    video: assets.whiteGummies.video,
    videoPoster: assets.whiteGummies.images[0],
    description: {
      en: 'WHITE GUMMIES brings together colorful artwork, detailed product photography and its video.',
      es: 'WHITE GUMMIES reúne una identidad colorida, fotografías de detalle del producto y su video.',
    },
    attributes: { en: [], es: [] },
    featured: true,
    hidden: false,
    sortOrder: 6,
  },
  variant('black-candy-crush', 'Black Candy Crush', prices850, 'pink', 7),
  variant('toad-venom', 'TOAD VENOM', prices900, 'green', 8),
  variant('candy-gumbo', 'CANDY GUMBO', prices900, 'candy', 9),
];

function variant(
  slug: Exclude<RefreshedVariety, 'skittles'>,
  name: string,
  orderPrices: OrderPrices,
  accent: Product['accent'],
  sortOrder: number,
): Product {
  return {
    slug,
    name,
    stocks: initialStocks(1),
    available: true,
    updatedAt: null,
    prices: { halfOz: null, oz: null, qp: null },
    orderPrices,
    accent,
    ...refreshedMedia(slug),
    description: {
      es: 'Disponible en P, HP y QP. Confirma existencias al enviar tu solicitud.',
      en: 'Available in P, HP and QP. Confirm stock when you send your request.',
    },
    attributes: { es: [], en: [] },
    featured: false,
    hidden: false,
    sortOrder,
  };
}

export function getProduct(slug: string) {
  return products.find((product) => product.slug === slug);
}
