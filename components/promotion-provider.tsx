'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  promotionDefaults,
  promotions as defaults,
  type PromotionSettings,
} from '@/data/promotion';
import {
  COMMERCE_UPDATED,
  currentCommerceCatalog,
  fetchCommerceCatalog,
  saveCommerceSetting,
} from '@/lib/commerce-store';
type PromotionContextValue = {
  promotion: PromotionSettings;
  promotions: readonly PromotionSettings[];
  savePromotion: (
    promotion: PromotionSettings,
    version?: number,
  ) => Promise<void>;
};
const PromotionContext = createContext<PromotionContextValue | null>(null);
export function PromotionProvider({ children }: { children: React.ReactNode }) {
  const [promotions, setPromotions] = useState<PromotionSettings[]>([
    ...defaults,
  ]);
  const refresh = useCallback(() => {
    void fetchCommerceCatalog()
      .then((catalog) => setPromotions(catalog.promotions))
      .catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const update = () => setPromotions(currentCommerceCatalog().promotions);
    window.addEventListener(COMMERCE_UPDATED, update);
    return () => window.removeEventListener(COMMERCE_UPDATED, update);
  }, [refresh]);
  const value = useMemo(
    () => ({
      promotions,
      promotion:
        promotions.find((p) => p.slug === promotionDefaults.slug) ||
        promotionDefaults,
      async savePromotion(promotion: PromotionSettings, version?: number) {
        await saveCommerceSetting('promotion', promotion, version);
        setPromotions(currentCommerceCatalog().promotions);
      },
    }),
    [promotions],
  );
  return (
    <PromotionContext.Provider value={value}>
      {children}
    </PromotionContext.Provider>
  );
}
export function usePromotionStore() {
  const context = useContext(PromotionContext);
  if (!context) throw new Error('PromotionProvider required');
  return context;
}
