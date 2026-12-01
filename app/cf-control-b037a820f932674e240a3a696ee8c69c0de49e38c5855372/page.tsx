import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/admin-dashboard';
export const metadata: Metadata = {
  title: 'Administración privada',
  robots: { index: false, follow: false, noarchive: true },
};
export default function Page() {
  return <AdminDashboard />;
}
