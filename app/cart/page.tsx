import type { Metadata } from 'next';
import { CatalogCartPage } from '@/components/catalog-cart-page';

export const metadata: Metadata = {
  title: 'Order summary',
  description:
    'Review your selection and prepare your order request in Telegram.',
  alternates: { canonical: '/cart' },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <CatalogCartPage />;
}
