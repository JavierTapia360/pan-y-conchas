'use client';

import type { ReactNode } from 'react';
import { CartProvider } from '@/components/cart-provider';
import { CatalogCartProvider } from '@/components/catalog-cart-provider';
import { CatalogProvider } from '@/components/catalog-provider';
import { PromotionProvider } from '@/components/promotion-provider';

export function CommerceProviders({ children }: { children: ReactNode }) {
  return (
    <CatalogProvider>
      <PromotionProvider>
        <CartProvider>
          <CatalogCartProvider>{children}</CatalogCartProvider>
        </CartProvider>
      </PromotionProvider>
    </CatalogProvider>
  );
}
