import type { Metadata } from 'next';
import { StripeTestResult } from '@/components/stripe-test-result';

export const metadata: Metadata = {
  title: 'Test payment result',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <StripeTestResult />;
}
