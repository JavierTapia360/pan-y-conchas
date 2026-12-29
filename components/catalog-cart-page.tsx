'use client';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage } from '@/components/language-context';
export function CatalogCartPage() {
  const { language } = useLanguage();
  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page checkout-page">
        <header>
          <h1>
            {language === 'es'
              ? 'Compras en línea desactivadas'
              : 'Online checkout disabled'}
          </h1>
          <p>
            {language === 'es'
              ? 'El pago con tarjeta ya no está disponible en esta web.'
              : 'Card payments are no longer available on this website.'}
          </p>
          <Link className="button button-dark" href="/flower" prefetch={false}>
            {language === 'es' ? 'Volver al catálogo' : 'Back to catalog'}
          </Link>
        </header>
      </main>
      <SiteFooter />
    </>
  );
}
