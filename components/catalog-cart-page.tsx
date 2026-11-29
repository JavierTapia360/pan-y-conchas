'use client';

import Image from 'next/image';
import Link from '@/components/static-link';
import { useState } from 'react';
import { ShoppingBag, ShoppingCart } from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import {
  getCatalogPresentationLabel,
  getCatalogPrice,
} from '@/data/catalog-cart';
import { checkoutSnapshotKey } from '@/lib/checkout-return';

export function CatalogCartPage() {
  const { copy, language } = useLanguage();
  const { items, products, subtotalCents, shippingCents, totalCents } =
    useCatalogCart();
  const [stripeBusy, setStripeBusy] = useState(false);
  const [stripeError, setStripeError] = useState('');
  const currency = new Intl.NumberFormat(
    language === 'es' ? 'es-US' : 'en-US',
    { style: 'currency', currency: 'USD' },
  );
  const lines = items.flatMap((item) => {
    const product = products.find((entry) => entry.slug === item.slug);
    return product && item.quantity > 0 ? [{ ...item, product }] : [];
  });

  async function startStripeTestCheckout() {
    if (stripeBusy || lines.length === 0) return;
    setStripeBusy(true);
    setStripeError('');
    try {
      const fingerprint = JSON.stringify({ items, language, totalCents });
      let requestKey = crypto.randomUUID();
      try {
        const saved = JSON.parse(
          window.sessionStorage.getItem('gf_checkout_request') || 'null',
        );
        if (
          saved?.fingerprint === fingerprint &&
          typeof saved.requestKey === 'string' &&
          Date.now() - saved.createdAt < 30 * 60 * 1000
        )
          requestKey = saved.requestKey;
        else
          window.sessionStorage.setItem(
            'gf_checkout_request',
            JSON.stringify({ fingerprint, requestKey, createdAt: Date.now() }),
          );
      } catch {
        /* Checkout remains usable without browser storage. */
      }
      const response = await fetch('/.netlify/functions/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          requestKey,
          items: items.map(({ slug, presentation, quantity }) => ({
            slug,
            presentation,
            quantity,
          })),
          expectedTotalCents: totalCents,
        }),
      });
      const result = (await response.json()) as {
        url?: string;
        sessionId?: string;
        error?: string;
      };
      if (!response.ok || !result.url) {
        if (
          [
            'checkout_finished',
            'checkout_request_changed',
            'cart_changed',
          ].includes(result.error || '')
        ) {
          try {
            window.sessionStorage.removeItem('gf_checkout_request');
          } catch {
            // A fresh checkout remains available without browser storage.
          }
        }
        throw new Error(result.error);
      }
      const checkoutUrl = new URL(result.url);
      if (checkoutUrl.hostname !== 'checkout.stripe.com')
        throw new Error('invalid_checkout_url');
      if (result.sessionId) {
        try {
          window.sessionStorage.setItem(
            checkoutSnapshotKey(result.sessionId),
            JSON.stringify(items),
          );
        } catch {
          // Checkout remains available when browser storage is disabled.
        }
      }
      window.location.assign(checkoutUrl.href);
    } catch {
      setStripeError(copy.cart.stripeError);
      setStripeBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page">
        <header>
          <p className="section-kicker">CUATESFARMZ / CART</p>
          <h1>{copy.cart.summary}</h1>
          <p>{copy.cart.summaryDescription}</p>
        </header>

        {lines.length === 0 ? (
          <section className="catalog-summary-empty">
            <h2>{copy.cart.empty}</h2>
            <p>{copy.cart.emptyBody}</p>
            <Link className="button button-red" href="/flower" prefetch={false}>
              <ShoppingBag aria-hidden="true" />
              {copy.cart.emptyContinue}
            </Link>
          </section>
        ) : (
          <div className="catalog-summary-layout">
            <section className="catalog-summary-items">
              <div className="catalog-summary-heading" aria-hidden="true">
                <span>{copy.cart.product}</span>
                <span>{copy.cart.presentation}</span>
                <span>{copy.cart.quantity}</span>
                <span>{copy.cart.price}</span>
                <span>{copy.cart.lineSubtotal}</span>
              </div>
              {lines.map(({ product, presentation, quantity }) => {
                const price = getCatalogPrice(product, presentation) || 0;
                return (
                  <article key={`${product.slug}:${presentation}`}>
                    <Link href={product.href} prefetch={false}>
                      <span className="catalog-summary-image">
                        <Image
                          src={product.images[0]}
                          alt=""
                          fill
                          sizes="88px"
                        />
                      </span>
                      <strong>{product.name}</strong>
                    </Link>
                    <span data-label={copy.cart.presentation}>
                      {getCatalogPresentationLabel(presentation, language)}
                    </span>
                    <span data-label={copy.cart.quantity}>{quantity}</span>
                    <span data-label={copy.cart.price}>
                      {currency.format(price / 100)}
                    </span>
                    <b data-label={copy.cart.lineSubtotal}>
                      {currency.format((price * quantity) / 100)}
                    </b>
                  </article>
                );
              })}
              <div className="catalog-summary-total">
                <span>{copy.cart.subtotal}</span>
                <strong>{currency.format(subtotalCents / 100)}</strong>
                <span>
                  {shippingCents === 0
                    ? copy.cart.shippingIncluded
                    : copy.cart.standardShipping}
                </span>
                <strong>{currency.format(shippingCents / 100)}</strong>
                <span className="catalog-grand-total">{copy.cart.total}</span>
                <strong className="catalog-grand-total">
                  {currency.format(totalCents / 100)}
                </strong>
              </div>
            </section>

            <section
              className="catalog-checkout-panel"
              aria-label={copy.cart.stripeDetailsTitle}
            >
              <p className="section-kicker">{copy.cart.stripeDetailsTitle}</p>
              <h2>{copy.cart.stripeDetailsHeading}</h2>
              <p>{copy.cart.stripeDetailsBody}</p>
              <p>{copy.cart.stripeDataNote}</p>
              <p className="catalog-checkout-currency">
                {copy.cart.stripeCurrency}
              </p>
              {process.env.NEXT_PUBLIC_STRIPE_TEST_ENABLED === 'true' ? (
                <div className="catalog-test-payment">
                  <p>{copy.cart.stripeCandyDisclosure}</p>
                  <p>{copy.cart.stripeTestNote}</p>
                  <button
                    className="button button-red"
                    type="button"
                    disabled={stripeBusy}
                    onClick={startStripeTestCheckout}
                  >
                    {stripeBusy
                      ? copy.cart.stripeLoading
                      : copy.cart.stripeTestPay}
                  </button>
                  {stripeError ? <p role="alert">{stripeError}</p> : null}
                </div>
              ) : null}
              {process.env.NEXT_PUBLIC_STRIPE_TEST_ENABLED !== 'true' ? (
                <p>{copy.cart.stripeUnavailable}</p>
              ) : null}
            </section>
          </div>
        )}

        {lines.length > 0 ? (
          <nav className="catalog-summary-actions">
            <Link className="text-link" href="/flower" prefetch={false}>
              <ShoppingCart aria-hidden="true" />
              {copy.cart.addMore}
            </Link>
          </nav>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
