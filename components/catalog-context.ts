'use client';

import { createContext, useContext } from 'react';
import type { Product } from '@/data/products';

type CatalogContextValue = {
  products: Product[];
  catalogSettled: boolean;
  saveProduct: (product: Product, version?: number) => Promise<void>;
  resetCatalog: () => void;
};

export const CatalogContext = createContext<CatalogContextValue | null>(null);

export function useCatalogStore() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('CatalogProvider required');
  return context;
}
