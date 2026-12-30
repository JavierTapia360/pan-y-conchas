import type { Metadata } from 'next';
import { WaxPage } from '@/components/wax-page';
export const metadata: Metadata = {
  title: 'WAX',
  description: 'Sluggers Super Switch 3G, gallery and pack quantities.',
  alternates: { canonical: '/wax' },
};
export default function Page() {
  return <WaxPage />;
}
