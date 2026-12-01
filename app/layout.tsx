import type { Metadata } from 'next';
import { Anton, Inter } from 'next/font/google';
import { LanguageProvider } from '@/components/language-provider';
import { AgeGate } from '@/components/age-gate';
import { CartProvider } from '@/components/cart-provider';
import { CatalogCartProvider } from '@/components/catalog-cart-provider';
import { CatalogCartToast } from '@/components/catalog-cart-toast';
import { AnalyticsProvider } from '@/components/analytics-provider';
import { CatalogProvider } from '@/components/catalog-provider';
import { PromotionProvider } from '@/components/promotion-provider';
import { PromotionModal } from '@/components/promotion-modal';
import './globals.css';
import './marketplace.css';
import './holiday.css';
import './checkout.css';
import './admin-orders.css';
import './admin-ui.css';
import './promotion-artwork.css';

const display = Anton({
  variable: '--font-display',
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
});
const body = Inter({
  variable: '--font-body',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://cuatesfarmz.estradajokabet380.chatgpt.site'),
  title: {
    default: 'CUATESFARMZ — Exclusive Drop & Wax',
    template: '%s — CUATESFARMZ',
  },
  description:
    'Exotic CUATESFARMZ culture. Quality over quantity. Availability subject to applicable law.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-language-ready="false" suppressHydrationWarning>
      <body className={`${display.variable} ${body.variable} holiday-theme`}>
        <noscript>
          <style>{`html body{opacity:1!important}`}</style>
        </noscript>
        <LanguageProvider>
          <CatalogProvider>
            <PromotionProvider>
              <CartProvider>
                <CatalogCartProvider>
                  <a className="skip-link" href="#page-content">
                    Skip to content
                  </a>
                  <AgeGate />
                  <PromotionModal />
                  <AnalyticsProvider />
                  <div id="page-content">{children}</div>
                  <CatalogCartToast />
                </CatalogCartProvider>
              </CartProvider>
            </PromotionProvider>
          </CatalogProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
