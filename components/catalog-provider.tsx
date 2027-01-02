'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CatalogContext } from '@/components/catalog-context';
import type { Product } from '@/data/products';
import { getDefaultCatalog } from '@/lib/local-catalog';
import {
  COMMERCE_UPDATED,
  currentCommerceCatalog,
  fetchCommerceCatalog,
  saveCommerceSetting,
} from '@/lib/commerce-store';
export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(getDefaultCatalog);
  const [catalogSettled, setCatalogSettled] = useState(false);
  const refresh = useCallback(() => {
    void fetchCommerceCatalog()
      .then((catalog) => setProducts(catalog.products))
      .catch(() => {})
      .finally(() => setCatalogSettled(true));
  }, []);
  useEffect(() => {
    refresh();
    const update = () => setProducts(currentCommerceCatalog().products);
    const focus = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(COMMERCE_UPDATED, update);
    window.addEventListener('focus', focus);
    const interval = window.setInterval(focus, 30000);
    return () => {
      window.removeEventListener(COMMERCE_UPDATED, update);
      window.removeEventListener('focus', focus);
      clearInterval(interval);
    };
  }, [refresh]);
  const value = useMemo(
    () => ({
      products,
      catalogSettled,
      async saveProduct(product: Product, version?: number) {
        await saveCommerceSetting('product', product, version);
        setProducts(currentCommerceCatalog().products);
      },
      resetCatalog: refresh,
    }),
    [products, refresh, catalogSettled],
  );
  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  );
}
