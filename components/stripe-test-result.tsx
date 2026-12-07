'use client';

import { useEffect, useRef, useState } from 'react';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import { deliveryDraftKey } from '@/lib/checkout-delivery';
import { CheckoutSteps } from '@/components/checkout-steps';
import {
  cartMatchesCheckout,
  checkoutSnapshotKey,
} from '@/lib/checkout-return';

export function StripeTestResult() {
  const { copy } = useLanguage();
  const { clear, items } = useCatalogCart();
  const cartRef = useRef({ clear, items });
  const [orderNumber, setOrderNumber] = useState('');
  const [live, setLive] = useState<boolean | null>(null);
  const [status, setStatus] = useState<'checking' | 'verified' | 'pending'>(
    'checking',
  );

  useEffect(() => {
    cartRef.current = { clear, items };
  }, [clear, items]);

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get(
      'session_id',
    );
    if (!sessionId) {
      queueMicrotask(() => setStatus('pending'));
      return;
    }
    const controller = new AbortController();
    const verify = async () => {
      for (
        let attempt = 0;
        attempt < 5 && !controller.signal.aborted;
        attempt++
      ) {
        try {
          const response = await fetch(
            `/.netlify/functions/verify-checkout?session_id=${encodeURIComponent(sessionId)}`,
            { signal: controller.signal },
          );
          const result = response.ok
            ? ((await response.json()) as {
                paid?: boolean;
                livemode?: boolean;
                orderNumber?: string;
              })
            : null;
          if (controller.signal.aborted) return;
          if (result?.paid) {
            try {
              const key = checkoutSnapshotKey(sessionId);
              const snapshot = window.sessionStorage.getItem(key);
              window.sessionStorage.removeItem(key);
              if (cartMatchesCheckout(cartRef.current.items, snapshot)) {
                window.sessionStorage.removeItem('gf_checkout_request');
                window.sessionStorage.removeItem(deliveryDraftKey);
                cartRef.current.clear();
              }
            } catch {
              /* Payment remains confirmed when browser storage is unavailable. */
            }
            setLive(result.livemode === true);
            setOrderNumber(result.orderNumber || '');
            setStatus('verified');
            return;
          }
        } catch {
          if (controller.signal.aborted) return;
        }
        if (attempt < 4)
          await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      if (!controller.signal.aborted) setStatus('pending');
    };
    void verify();
    return () => controller.abort();
  }, []);

  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page">
        <CheckoutSteps current={3} />
        <header>
          <p className="section-kicker">CUATESFARMZ / STRIPE</p>
          <h1>{copy.cart.summary}</h1>
          <output>
            {status === 'checking'
              ? copy.cart.stripeChecking
              : status === 'verified'
                ? live
                  ? copy.cart.stripePaid
                  : copy.cart.stripeVerified
                : copy.cart.stripePending}
          </output>
          {orderNumber ? (
            <p className="catalog-order-number">
              {copy.cart.orderNumber}: {orderNumber}
            </p>
          ) : null}
          <Link className="button button-dark" href="/flower" prefetch={false}>
            {copy.cart.continue}
          </Link>
        </header>
      </main>
      <SiteFooter />
    </>
  );
}
