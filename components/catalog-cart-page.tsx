'use client';

import Image from 'next/image';
import { ProductPhoto } from '@/components/product-photo';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage } from '@/components/language-context';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { getCatalogPresentationLabel } from '@/data/catalog-cart';
import {
  buildManualOrderDraft,
  MAX_ORDER_LINE_QUANTITY,
  ORDER_MINIMUM_CENTS,
} from '@/lib/manual-order';
import { buildTelegramDraftUrl } from '@/lib/telegram';
import { useState } from 'react';

export function CatalogCartPage() {
  const { copy, language } = useLanguage();
  const es = language === 'es';
  const cart = useCatalogCart();
  const [reviewedDraft, setReviewedDraft] = useState('');
  const currency = new Intl.NumberFormat(es ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const money = (cents: number) => currency.format(cents / 100);
  const draft = buildManualOrderDraft(
    cart.lines.map(({ product, ...line }) => ({ ...line, name: product.name })),
    cart,
    language,
  );
  const canRequest =
    cart.ready &&
    cart.lines.length > 0 &&
    !cart.remainingMinimumCents &&
    !cart.remainingSamples;
  const reviewed = canRequest && reviewedDraft === draft;

  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page checkout-page manual-cart">
        <header>
          <div>
            <p className="section-kicker">CUATESFARMZ / {copy.cart.short}</p>
            <h1>{copy.checkoutFlow.cartTitle}</h1>
          </div>
          <p>
            {es
              ? 'Revisa tu selección y abre el pedido en Telegram. Cuates confirma por chat la disponibilidad, la entrega y el pago.'
              : 'Review your selection and open the order in Telegram. Cuates confirms availability, delivery and payment in chat.'}
          </p>
        </header>
        {!cart.ready ? (
          <output className="manual-order-status">
            {es ? 'Cargando carrito…' : 'Loading cart…'}
          </output>
        ) : cart.lines.length === 0 ? (
          <section className="catalog-summary-empty">
            <h2>{copy.cart.empty}</h2>
            <Link className="button button-red" href="/flower" prefetch={false}>
              {copy.cart.emptyContinue}
            </Link>
          </section>
        ) : (
          <>
            <section
              className="catalog-summary-items"
              aria-label={copy.cart.title}
            >
              <div className="catalog-summary-heading" aria-hidden="true">
                <span>{copy.cart.product}</span>
                <span>{copy.cart.presentation}</span>
                <span>{copy.cart.quantity}</span>
                <span>{copy.cart.price}</span>
                <span>{copy.cart.lineSubtotal}</span>
              </div>
              {cart.lines.map(
                ({ product, presentation, quantity, unitPriceCents }) => {
                  const label = getCatalogPresentationLabel(
                    presentation,
                    language,
                  );
                  return (
                    <article key={`${product.slug}:${presentation}`}>
                      <Link
                        href={
                          presentation === 'testRunSample'
                            ? '/flower/test-run'
                            : product.href
                        }
                        prefetch={false}
                      >
                        <span className="catalog-summary-image">
                          {product.kind === 'flower' ? (
                            <ProductPhoto
                              slug={product.slug}
                              src={product.images[0]}
                              alt=""
                              sizes="76px"
                            />
                          ) : (
                            <Image
                              src={product.images[0]}
                              alt=""
                              fill
                              sizes="76px"
                            />
                          )}
                        </span>
                        <strong>{product.name}</strong>
                      </Link>
                      <span data-label={copy.cart.presentation}>{label}</span>
                      <span
                        data-label={copy.cart.quantity}
                        className="manual-cart-line-quantity"
                      >
                        <span className="manual-cart-line-actions">
                          <select
                            value={quantity}
                            aria-label={`${copy.cart.quantity}: ${product.name} · ${label}`}
                            onChange={(event) =>
                              cart.setQuantity(
                                product.slug,
                                presentation,
                                Number(event.target.value),
                              )
                            }
                          >
                            {Array.from(
                              { length: MAX_ORDER_LINE_QUANTITY },
                              (_, index) => index + 1,
                            ).map((count) => (
                              <option key={count} value={count}>
                                {count}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              cart.remove(product.slug, presentation)
                            }
                            aria-label={`${copy.cart.remove} ${product.name} · ${label}`}
                          >
                            {copy.cart.remove}
                          </button>
                        </span>
                      </span>
                      <span data-label={copy.cart.price}>
                        {money(unitPriceCents)}
                      </span>
                      <b data-label={copy.cart.lineSubtotal}>
                        {money(unitPriceCents * quantity)}
                      </b>
                    </article>
                  );
                },
              )}
            </section>
            <div className="manual-cart-review">
              <section
                className="manual-order-panel manual-order-summary"
                aria-labelledby="manual-order-summary"
              >
                <h2 id="manual-order-summary">{copy.cart.summary}</h2>
                <dl>
                  <div>
                    <dt>{copy.cart.subtotal}</dt>
                    <dd>{money(cart.subtotalCents)}</dd>
                  </div>
                  {cart.discountCents > 0 && (
                    <div>
                      <dt>
                        {es ? 'Descuento por piezas' : 'Piece discount'} (
                        {cart.discountPercent} %)
                      </dt>
                      <dd>−{money(cart.discountCents)}</dd>
                    </div>
                  )}
                  {cart.waxSavingsCents > 0 && (
                    <div>
                      <dt>{es ? 'Ahorro por packs' : 'Pack savings'}</dt>
                      <dd>−{money(cart.waxSavingsCents)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>{copy.cart.shipping}</dt>
                    <dd>{money(cart.shippingCents)}</dd>
                  </div>
                  <div className="manual-order-total">
                    <dt>{copy.cart.total} USD</dt>
                    <dd>{money(cart.totalCents)}</dd>
                  </div>
                </dl>
                <p>
                  {es
                    ? 'El descuento por volumen se aplica desde 5 P y aumenta desde 10 P. Puedes repetir o combinar variedades.'
                    : 'Volume pricing starts at 5 P, with a larger discount at 10 P. Repeat or mix varieties.'}
                </p>
                {cart.remainingMinimumCents > 0 && (
                  <output className="manual-order-status">
                    {es
                      ? `Agrega ${money(cart.remainingMinimumCents)} para llegar al mínimo de ${money(ORDER_MINIMUM_CENTS)} en productos después del descuento.`
                      : `Add ${money(cart.remainingMinimumCents)} to reach the ${money(ORDER_MINIMUM_CENTS)} product minimum after discounts.`}
                  </output>
                )}
                {cart.remainingSamples > 0 && (
                  <output className="manual-order-status">
                    {es
                      ? `Faltan ${cart.remainingSamples} muestras para completar tu Test Run. Puedes ajustar la cantidad o quitar las muestras del carrito.`
                      : `Select ${cart.remainingSamples} more samples to complete your Test Run. You can adjust quantities or remove samples from your cart.`}
                  </output>
                )}
                <button
                  className="button button-red"
                  type="button"
                  disabled={!canRequest}
                  onClick={() => setReviewedDraft(draft)}
                >
                  {es ? 'Revisar mensaje' : 'Review message'}
                </button>
              </section>
              {reviewed && (
                <section
                  className="manual-order-preview"
                  aria-labelledby="manual-order-message"
                >
                  <h2 id="manual-order-message">
                    {es ? 'Tu mensaje' : 'Your message'}
                  </h2>
                  <pre>{draft}</pre>
                  <a
                    className="button button-dark"
                    href={buildTelegramDraftUrl(draft)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {es ? 'Abrir en Telegram' : 'Open in Telegram'}
                  </a>
                  <p>
                    {es
                      ? 'Toca Enviar en Telegram cuando hayas revisado el mensaje.'
                      : 'Tap Send in Telegram after reviewing the message.'}
                  </p>
                </section>
              )}
            </div>
          </>
        )}
        <Link className="manual-order-back" href="/flower" prefetch={false}>
          {copy.cart.addMore}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
