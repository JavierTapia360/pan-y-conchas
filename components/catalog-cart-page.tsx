'use client';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage } from '@/components/language-context';
import { CartDemo } from '@/components/cart-demo';
export function CatalogCartPage() {
  const { language } = useLanguage();
  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page checkout-page order-demo-page">
        <header>
          <p className="section-kicker">
            {language === 'es'
              ? 'DEMOSTRACIÓN ACADÉMICA'
              : 'ACADEMIC DEMONSTRATION'}
          </p>
          <h1>
            {language === 'es' ? 'SIMULA UN PEDIDO' : 'SIMULATE AN ORDER'}
          </h1>
          <p>
            {language === 'es'
              ? 'Prueba el recorrido dentro del carrito. Productos, precios y dirección son ficticios. Telegram abre el mensaje de ejemplo; el sitio no envía ni cobra.'
              : 'Try the flow inside the cart. Products, prices and address are fictional. Telegram opens the sample message; the site does not send or charge.'}
          </p>
        </header>
        <CartDemo />
        <Link className="order-demo-back" href="/flower" prefetch={false}>
          {language === 'es' ? 'Volver al catálogo' : 'Back to catalog'}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
