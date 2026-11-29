'use client';

import { useEffect, useRef, useState } from 'react';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import {
  cartMatchesCheckout,
  checkoutSnapshotKey,
} from '@/lib/checkout-return';

export function StripeTestResult() {
  const { copy } = useLanguage();
  const { clear, items } = useCatalogCart();
  const cartRef = useRef({ clear, items });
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
    fetch(
      `/.netlify/functions/verify-checkout?session_id=${encodeURIComponent(sessionId)}`,
      { signal: controller.signal },
    )
      .then(async (response) =>
        response.ok ? ((await response.json()) as { paid?: boolean }) : null,
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result?.paid) {
          try {
            const key = checkoutSnapshotKey(sessionId);
            const snapshot = window.sessionStorage.getItem(key);
            window.sessionStorage.removeItem(key);
            if (cartMatchesCheckout(cartRef.current.items, snapshot))
              cartRef.current.clear();
          } catch {
            // Confirm the payment even when browser storage is unavailable.
          }
          setStatus('verified');
        } else setStatus('pending');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('pending');
      });
    return () => controller.abort();
  }, []);

  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page">
        <header>
          <p className="section-kicker">CUATESFARMZ / STRIPE TEST</p>
          <h1>{copy.cart.summary}</h1>
          <output>
            {status === 'checking'
              ? copy.cart.stripeChecking
              : status === 'verified'
                ? copy.cart.stripeVerified
                : copy.cart.stripePending}
          </output>
          <Link className="button button-dark" href="/flower" prefetch={false}>
            {copy.cart.continue}
          </Link>
        </header>
      </main>
      <SiteFooter />
    </>
  );
}
