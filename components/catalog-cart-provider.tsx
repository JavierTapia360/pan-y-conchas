'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Product } from '@/data/products';
import {
  getCatalogPrice,
  getCatalogStockLimit,
  isCatalogPresentation,
  isCatalogPresentationAvailable,
  toCatalogCartProduct,
  TEST_RUN_SAMPLES_PER_PACK,
  type CatalogCartProduct,
  type CatalogPresentation,
} from '@/data/catalog-cart';
import { useCatalogStore } from '@/components/catalog-provider';
import { sluggersProduct } from '@/data/wax';
import { track } from '@/lib/analytics';
import { usePromotionStore } from '@/components/promotion-provider';
import {
  calculateManualOrder,
  MAX_ORDER_LINE_QUANTITY,
} from '@/lib/manual-order';

export type CatalogCartItem = {
  slug: string;
  presentation: CatalogPresentation;
  quantity: number;
};
export type CatalogCartNotice = {
  id: number;
  kind: 'added' | 'limit' | 'adjusted' | 'sold-out' | 'price';
  name: string;
  presentation?: CatalogPresentation;
  stock?: number;
};

const CART_KEY = 'gf_cart_v1';
export const catalogCartItemKey = (
  item: Pick<CatalogCartItem, 'slug' | 'presentation'>,
) => `${item.slug}:${item.presentation}`;

export function reconcileCartItems(
  items: CatalogCartItem[],
  products: Array<
    Pick<CatalogCartProduct, 'slug' | 'stocks' | 'prices' | 'hidden'> &
      Partial<Pick<CatalogCartProduct, 'available' | 'inventoryMode'>>
  >,
) {
  const productBySlug = new Map(products.map((item) => [item.slug, item]));
  const seen = new Set<string>();
  let changed = false;
  let adjustment: {
    slug: string;
    presentation: CatalogPresentation;
    stock: number;
  } | null = null;
  const next: CatalogCartItem[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      changed = true;
      continue;
    }
    const candidate = productBySlug.get(item.slug);
    const product = candidate
      ? {
          ...candidate,
          available: candidate.available ?? true,
          inventoryMode: candidate.inventoryMode ?? 'numeric',
        }
      : undefined;
    const key = isCatalogPresentation(item.presentation)
      ? catalogCartItemKey(item)
      : '';
    const valid =
      typeof item.slug === 'string' &&
      isCatalogPresentation(item.presentation) &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0 &&
      product != null &&
      getCatalogPrice(product, item.presentation) != null &&
      isCatalogPresentationAvailable(product, item.presentation) &&
      !product.hidden &&
      !seen.has(key);
    if (!valid) {
      changed = true;
      continue;
    }
    seen.add(key);
    const stock = getCatalogStockLimit(product, item.presentation);
    const quantity =
      stock === null
        ? Math.min(item.quantity, MAX_ORDER_LINE_QUANTITY)
        : Math.min(item.quantity, stock);
    if (quantity !== item.quantity) {
      changed = true;
      adjustment ||= {
        slug: item.slug,
        presentation: item.presentation,
        stock: stock || 0,
      };
    }
    if (quantity > 0)
      next.push(quantity === item.quantity ? item : { ...item, quantity });
  }
  return { items: changed ? next : items, adjustment };
}

const CatalogCartContext = createContext<
  | ({
      items: CatalogCartItem[];
      products: CatalogCartProduct[];
      count: number;
      ready: boolean;
      lines: Array<
        CatalogCartItem & {
          product: CatalogCartProduct;
          unitPriceCents: number;
        }
      >;
      open: boolean;
      notice: CatalogCartNotice | null;
      setOpen: (open: boolean) => void;
      add: (
        product: Product | CatalogCartProduct,
        presentation: CatalogPresentation,
      ) => void;
      addSamples: (slugs: readonly string[]) => boolean;
      remove: (slug: string, presentation: CatalogPresentation) => void;
      setQuantity: (
        slug: string,
        presentation: CatalogPresentation,
        quantity: number,
      ) => void;
      clear: () => void;
      dismissNotice: () => void;
    } & ReturnType<typeof calculateManualOrder>)
  | null
>(null);

export function CatalogCartProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { products: catalogProducts, catalogSettled } = useCatalogStore();
  const { promotion } = usePromotionStore();
  const testRunAvailable =
    promotion.active &&
    promotion.available &&
    !promotion.hidden &&
    (promotion.remainingStock ?? promotion.stock ?? 1) > 0;
  const products = useMemo<CatalogCartProduct[]>(
    () => [
      ...catalogProducts.map((product) =>
        toCatalogCartProduct(product, testRunAvailable),
      ),
      sluggersProduct,
    ],
    [catalogProducts, testRunAvailable],
  );
  const [items, setItems] = useState<CatalogCartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<CatalogCartNotice | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(
        window.localStorage.getItem(CART_KEY) || '[]',
      ) as CatalogCartItem[];
      queueMicrotask(() => {
        setItems(Array.isArray(stored) ? stored : []);
        setHydrated(true);
      });
    } catch {
      queueMicrotask(() => setHydrated(true));
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* The cart remains usable for the current page session. */
    }
  }, [hydrated, items]);

  useEffect(() => {
    if (!hydrated || !catalogSettled) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setItems((current) => {
        const reconciled = reconcileCartItems(current, products);
        if (reconciled.adjustment) {
          const product = products.find(
            (item) => item.slug === reconciled.adjustment?.slug,
          );
          if (product)
            setNotice({
              id: Date.now(),
              kind: 'adjusted',
              name: product.name,
              presentation: reconciled.adjustment.presentation,
              stock: reconciled.adjustment.stock,
            });
        }
        return reconciled.items;
      });
    });
    return () => {
      active = false;
    };
  }, [hydrated, catalogSettled, products]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const add = useCallback(
    (
      requested: Product | CatalogCartProduct,
      presentation: CatalogPresentation,
    ) => {
      const normalizedRequested =
        'inventoryMode' in requested
          ? requested
          : toCatalogCartProduct(requested);
      const product =
        products.find((item) => item.slug === requested.slug) ||
        normalizedRequested;
      const stock =
        getCatalogStockLimit(product, presentation) ?? MAX_ORDER_LINE_QUANTITY;
      if (!isCatalogPresentationAvailable(product, presentation)) {
        setNotice({
          id: Date.now(),
          kind: 'sold-out',
          name: product.name,
          presentation,
        });
        return;
      }
      if (getCatalogPrice(product, presentation) == null) {
        setNotice({ id: Date.now(), kind: 'price', name: product.name });
        return;
      }
      const key = catalogCartItemKey({ slug: product.slug, presentation });
      const existing = items.find((item) => catalogCartItemKey(item) === key);
      if ((existing?.quantity || 0) >= stock) {
        setNotice({
          id: Date.now(),
          kind: 'limit',
          name: product.name,
          presentation,
          stock,
        });
        return;
      }
      setItems(
        existing
          ? items.map((item) =>
              catalogCartItemKey(item) === key
                ? { ...item, quantity: item.quantity + 1 }
                : item,
            )
          : [...items, { slug: product.slug, presentation, quantity: 1 }],
      );
      setNotice({
        id: Date.now(),
        kind: 'added',
        name: product.name,
        presentation,
      });
      track('add_to_cart', {
        slug: product.slug,
        presentation,
      });
      setOpen(true);
    },
    [items, products],
  );

  const addSamples = useCallback(
    (slugs: readonly string[]) => {
      if (slugs.length !== TEST_RUN_SAMPLES_PER_PACK) return false;
      const presentation = 'testRunSample' as const;
      const additions = new Map<string, number>();
      for (const slug of slugs) {
        const product = products.find((entry) => entry.slug === slug);
        if (
          !product ||
          !isCatalogPresentationAvailable(product, presentation) ||
          getCatalogPrice(product, presentation) == null
        )
          return false;
        additions.set(slug, (additions.get(slug) ?? 0) + 1);
      }
      const next = [...items];
      for (const [slug, added] of additions) {
        const index = next.findIndex(
          (line) => line.slug === slug && line.presentation === presentation,
        );
        const quantity = (next[index]?.quantity ?? 0) + added;
        if (quantity > MAX_ORDER_LINE_QUANTITY) return false;
        const line = { slug, presentation, quantity };
        if (index >= 0) next[index] = line;
        else next.push(line);
      }
      setItems(next);
      setOpen(true);
      return true;
    },
    [items, products],
  );

  const setQuantity = useCallback(
    (
      slug: string,
      presentation: CatalogPresentation,
      requestedQuantity: number,
    ) => {
      const product = products.find((item) => item.slug === slug);
      if (!product) return;
      if (!Number.isFinite(requestedQuantity)) return;
      const quantity = Math.max(0, Math.trunc(requestedQuantity));
      const key = catalogCartItemKey({ slug, presentation });
      if (quantity <= 0) {
        setItems((current) =>
          current.filter((item) => catalogCartItemKey(item) !== key),
        );
        return;
      }
      setItems((current) => {
        const maximum =
          getCatalogStockLimit(product, presentation) ??
          MAX_ORDER_LINE_QUANTITY;
        if (quantity > maximum) {
          setNotice({
            id: Date.now(),
            kind: 'limit',
            name: product.name,
            presentation,
            stock: maximum,
          });
        }
        return current.map((item) =>
          catalogCartItemKey(item) === key
            ? {
                ...item,
                quantity: Math.min(quantity, maximum),
              }
            : item,
        );
      });
    },
    [products],
  );

  const value = useMemo(() => {
    const lines = reconcileCartItems(items, products).items.flatMap((item) => {
      const product = products.find((entry) => entry.slug === item.slug);
      const unitPriceCents = product
        ? getCatalogPrice(product, item.presentation)
        : null;
      return product && unitPriceCents !== null
        ? [{ ...item, product, unitPriceCents }]
        : [];
    });
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    return {
      items,
      products,
      count,
      ready: hydrated && catalogSettled,
      lines,
      ...calculateManualOrder(lines),
      open,
      notice,
      setOpen,
      add,
      addSamples,
      remove(slug: string, presentation: CatalogPresentation) {
        const key = catalogCartItemKey({ slug, presentation });
        setItems((current) =>
          current.filter((item) => catalogCartItemKey(item) !== key),
        );
      },
      setQuantity,
      clear() {
        setItems([]);
      },
      dismissNotice() {
        setNotice(null);
      },
    };
  }, [
    add,
    addSamples,
    items,
    notice,
    open,
    products,
    setQuantity,
    hydrated,
    catalogSettled,
  ]);

  return (
    <CatalogCartContext.Provider value={value}>
      {children}
    </CatalogCartContext.Provider>
  );
}

export function useCatalogCart() {
  const context = useContext(CatalogCartContext);
  if (!context)
    throw new Error('useCatalogCart must be used within CatalogCartProvider');
  return context;
}
