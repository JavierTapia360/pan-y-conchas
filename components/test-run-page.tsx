'use client';

import { useState } from 'react';
import Link from '@/components/static-link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';
import {
  isCatalogPresentationAvailable,
  TEST_RUN_SAMPLE_CENTS,
  TEST_RUN_SAMPLES_PER_PACK,
} from '@/data/catalog-cart';

const sampleSlots = Array.from(
  { length: TEST_RUN_SAMPLES_PER_PACK },
  (_, i) => i + 1,
);

export function TestRunPage() {
  const { products, addSamples } = useCatalogCart();
  const { copy, language } = useLanguage();
  const es = language === 'es';
  const [selected, setSelected] = useState(sampleSlots.map(() => ''));
  const [failed, setFailed] = useState(false);
  const varieties = products.filter(
    (p) =>
      p.prices.testRunSample != null &&
      isCatalogPresentationAvailable(p, 'testRunSample'),
  );
  const currency = new Intl.NumberFormat(es ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const total = currency.format(
    (TEST_RUN_SAMPLE_CENTS * TEST_RUN_SAMPLES_PER_PACK) / 100,
  );
  const complete = selected.every((slug) =>
    varieties.some((item) => item.slug === slug),
  );

  return (
    <>
      <SiteHeader />
      <main className="catalog-summary-page checkout-page">
        <header>
          <div>
            <p className="section-kicker">
              CUATESFARMZ / {es ? 'VARIEDADES' : 'VARIETIES'}
            </p>
            <h1>Test Run</h1>
          </div>
          <p>
            {es
              ? `Arma un paquete con cuatro muestras de 3.5 g por ${total} USD. Puedes repetir una variedad o mezclar las disponibles.`
              : `Build a pack of four 3.5 g samples for ${total} USD. Repeat a variety or mix the available options.`}
          </p>
        </header>
        <section
          className="manual-order-panel test-run-form"
          aria-labelledby="test-run-choices"
        >
          <h2 id="test-run-choices">
            {es ? 'Elige cuatro muestras' : 'Choose four samples'}
          </h2>
          {varieties.length ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (addSamples(selected)) {
                  setSelected(sampleSlots.map(() => ''));
                  setFailed(false);
                } else {
                  setFailed(true);
                }
              }}
            >
              {sampleSlots.map((slot, index) => (
                <label key={slot}>
                  {es ? 'Muestra' : 'Sample'} {slot}
                  <select
                    required
                    value={
                      varieties.some((item) => item.slug === selected[index])
                        ? selected[index]
                        : ''
                    }
                    onChange={(event) => {
                      const slug = event.target.value;
                      setSelected((previous) =>
                        previous.map((value, i) =>
                          i === index ? slug : value,
                        ),
                      );
                      setFailed(false);
                    }}
                  >
                    <option value="">
                      {es ? 'Elige una variedad' : 'Choose a variety'}
                    </option>
                    {varieties.map(({ slug, name }) => (
                      <option value={slug} key={slug}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button
                className="button button-red"
                type="submit"
                disabled={!complete}
              >
                {copy.cart.add}
              </button>
              {failed && (
                <p role="alert">
                  {es
                    ? 'Revisa la disponibilidad o las cantidades de tu carrito.'
                    : 'Check availability or the quantities in your cart.'}
                </p>
              )}
            </form>
          ) : (
            <p>{copy.status.soldOut}</p>
          )}
        </section>
        <Link className="manual-order-back" href="/flower" prefetch={false}>
          {copy.actions.backFlower}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
