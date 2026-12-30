import type { Metadata } from 'next';
import { CatalogCartPage } from '@/components/catalog-cart-page';

export const metadata: Metadata = {
  title: 'Academic order demonstration',
  description:
    'A fictional order preview with a prefilled Telegram demo message.',
  alternates: { canonical: '/cart' },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <CatalogCartPage />;
}
