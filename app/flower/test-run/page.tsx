import type { Metadata } from 'next';
import { TestRunPage } from '@/components/test-run-page';

export const metadata: Metadata = {
  title: 'Test Run',
  description: 'Choose at least five samples from the available varieties.',
  alternates: { canonical: '/flower/test-run' },
};

export default function Page() {
  return <TestRunPage />;
}
