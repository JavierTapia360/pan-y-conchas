'use client';

import Image from 'next/image';
import { ProductPhoto } from '@/components/product-photo';
import { useCheckoutConfig } from '@/components/use-checkout-config';
import { CartQuantityPicker } from '@/components/cart-quantity-picker';
import { PromotionArtwork } from '@/components/promotion-artwork';
import Link from '@/components/static-link';
import { useEffect, useState, useRef } from 'react';
import {
  ArrowRight,
  LockKeyhole,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import {
  getCatalogPresentationLabel,
  getCatalogPrice,
  getCatalogStockLimit,
} from '@/data/catalog-cart';
import { checkoutSnapshotKey } from '@/lib/checkout-return';
import { CheckoutSteps } from '@/components/checkout-steps';
import { CheckoutDeliveryForm } from '@/components/checkout-delivery-form';
import {
  deliveryDraftKey,
  restoreDeliveryDraft,
  emptyDelivery,
  type CheckoutDelivery,
} from '@/lib/checkout-delivery';

export function CatalogCartPage() {
  const { copy, language } = useLanguage();
  const checkoutConfig = useCheckoutConfig();
  const {
    items,
    products,
    subtotalCents,
    shippingCents,
    totalCents,
    setQuantity,
  } = useCatalogCart();
  const [step, setStep] = useState<1 | 2>(1);
  const [delivery, setDelivery] = useState<CheckoutDelivery>(emptyDelivery);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [stripeError, setStripeError] = useState('');
  const checkoutInFlight = useRef(false);
  const currency = new Intl.NumberFormat(
    language === 'es' ? 'es-US' : 'en-US',
    { style: 'currency', currency: 'USD' },
  );
  const lines = items.flatMap((item) => {
    const product = products.find((entry) => entry.slug === item.slug);
    return product && item.quantity > 0 ? [{ ...item, product }] : [];
  });
  useEffect(() => {
    const readStep = () =>
      setStep(
        new URLSearchParams(window.location.search).get('step') === 'delivery'
          ? 2
          : 1,
      );
    queueMicrotask(() => {
      readStep();
      try {
        setDelivery(
          restoreDeliveryDraft(
            JSON.parse(
              window.sessionStorage.getItem(deliveryDraftKey) || 'null',
            ),
          ),
        );
      } catch {
        /* A fresh form is available without storage. */
      }
    });
    window.addEventListener('popstate', readStep);
    return () => window.removeEventListener('popstate', readStep);
  }, []);
  function goTo(next: 1 | 2) {
    if (stripeBusy) return;
    setStep(next);
    setStripeError('');
    const url = new URL(window.location.href);
    if (next === 2) url.searchParams.set('step', 'delivery');
    else url.searchParams.delete('step');
    window.history.pushState(null, '', url);
    requestAnimationFrame(() => {
      document.getElementById('checkout-title')?.focus();
      document
        .getElementById('checkout-progress')
        ?.scrollIntoView({ block: 'start' });
    });
  }
  async function startStripeTestCheckout(delivery: CheckoutDelivery) {
    if (checkoutInFlight.current || lines.length === 0) return;
    checkoutInFlight.current = true;
    setStripeBusy(true);
    setStripeError('');
    try {
      const fingerprint = JSON.stringify({
        mode: checkoutConfig?.mode,
        items,
        language,
        totalCents,
        delivery,
      });
      let requestKey = crypto.randomUUID();
      try {
        window.sessionStorage.setItem(
          deliveryDraftKey,
          JSON.stringify(delivery),
        );
      } catch {
        /* Optional draft. */
      }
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
        signal: AbortSignal.timeout(45_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          requestKey,
          delivery,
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
      if (
        checkoutUrl.protocol !== 'https:' ||
        checkoutUrl.hostname !== 'checkout.stripe.com'
      )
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
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      setStripeError(
        [
          'test_checkout_unavailable',
          'checkout_not_configured',
          'merchant_not_ready',
        ].includes(code)
          ? copy.cart.stripeUnavailable
          : [
                'checkout_finished',
                'checkout_request_changed',
                'cart_changed',
                'unavailable_item',
              ].includes(code)
            ? copy.cart.stripeCartChanged
            : code === 'invalid_delivery'
              ? copy.checkoutFlow.errorHeading
              : copy.cart.stripeError,
      );
      checkoutInFlight.current = false;
      setStripeBusy(false);
    }
  }

  function orderSummary(compact = false) {
    return (
      <section
        className={
          compact
            ? 'catalog-summary-items checkout-order-compact'
            : 'catalog-summary-items'
        }
        aria-label={copy.checkoutFlow.cartTitle}
      >
        {compact ? (
          <div className="checkout-order-heading">
            <h2>{copy.checkoutFlow.cartTitle}</h2>
            <button type="button" onClick={() => goTo(1)}>
              {copy.checkoutFlow.edit}
            </button>
          </div>
        ) : null}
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
                  <span className="catalog-line-art">
                    {product.promotion?.gallery?.length ? (
                      <PromotionArtwork
                        promotion={product.promotion}
                        alt=""
                        sizes="76px"
                      />
                    ) : product.kind === 'flower' ? (
                      <ProductPhoto
                        src={product.images[0]}
                        slug={product.slug}
                        alt=""
                        sizes="76px"
                      />
                    ) : (
                      <Image src={product.images[0]} alt="" fill sizes="76px" />
                    )}
                  </span>
                </span>
                <strong>{product.name}</strong>
              </Link>
              <span data-label={copy.cart.presentation}>
                {getCatalogPresentationLabel(presentation, language)}
              </span>
              <span
                data-label={copy.cart.quantity}
                className={compact ? undefined : 'checkout-quantity-cell'}
              >
                {compact ? (
                  quantity
                ) : (
                  <CartQuantityPicker
                    value={quantity}
                    label={`${copy.cart.quantity}: ${product.name}`}
                    limit={getCatalogStockLimit(product, presentation)}
                    onChange={(next) =>
                      setQuantity(product.slug, presentation, next)
                    }
                  />
                )}
              </span>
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
        <p className="checkout-currency-note">{copy.cart.stripeCurrency}</p>
      </section>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page checkout-page">
        <div id="checkout-progress">
          <CheckoutSteps current={step} onCart={() => goTo(1)} />
        </div>
        <header>
          <p className="section-kicker">
            CUATESFARMZ /{' '}
            {step === 1 ? copy.checkoutFlow.cart : copy.checkoutFlow.delivery}
          </p>
          <h1 id="checkout-title" tabIndex={-1}>
            {step === 1
              ? copy.checkoutFlow.cartTitle
              : copy.checkoutFlow.delivery}
          </h1>
          <p>
            {step === 1
              ? copy.checkoutFlow.cartBody
              : copy.checkoutFlow.deliveryBody}
          </p>
        </header>
        {!lines.length ? (
          <section className="catalog-summary-empty">
            <h2>{copy.cart.empty}</h2>
            <p>{copy.cart.emptyBody}</p>
            <Link className="button button-red" href="/flower" prefetch={false}>
              <ShoppingBag aria-hidden="true" />
              {copy.cart.emptyContinue}
            </Link>
          </section>
        ) : step === 1 ? (
          <div className="catalog-summary-layout checkout-cart-layout">
            {orderSummary()}
            <aside className="checkout-next-panel">
              <LockKeyhole size={24} aria-hidden="true" />
              <p className="section-kicker">01 / {copy.checkoutFlow.cart}</p>
              <h2>{copy.checkoutFlow.total}</h2>
              <strong>
                {currency.format(totalCents / 100)} <small>USD</small>
              </strong>
              <p>{copy.cart.stripeDetailsBody}</p>
              <button
                type="button"
                className="button button-red"
                onClick={() => goTo(2)}
              >
                {copy.checkoutFlow.cartNext}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <p className="checkout-security">{copy.checkoutFlow.secure}</p>
            </aside>
          </div>
        ) : (
          <div className="checkout-delivery-layout">
            <CheckoutDeliveryForm
              value={delivery}
              onChange={(next) => {
                setDelivery(next);
                setStripeError('');
                try {
                  window.sessionStorage.setItem(
                    deliveryDraftKey,
                    JSON.stringify(next),
                  );
                } catch {
                  /* Optional draft. */
                }
              }}
              onSubmit={startStripeTestCheckout}
              onBack={() => goTo(1)}
              busy={stripeBusy}
              error={stripeError}
            />
            <aside className="checkout-order-aside">
              {orderSummary(true)}
              <p className="delivery-data-note">{copy.cart.stripeDataNote}</p>
            </aside>
          </div>
        )}
        {lines.length > 0 && step === 1 ? (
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
