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
  TEST_RUN_MINIMUM_SAMPLES,
} from '@/data/catalog-cart';

const initialSelection = () => Array<string>(TEST_RUN_MINIMUM_SAMPLES).fill('');

export function TestRunPage() {
  const { products, addSamples } = useCatalogCart();
  const { copy, language } = useLanguage();
  const es = language === 'es';
  const [selected, setSelected] = useState(initialSelection);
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
  const unitPrice = currency.format(TEST_RUN_SAMPLE_CENTS / 100);
  const total = currency.format(
    (TEST_RUN_SAMPLE_CENTS * selected.length) / 100,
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
              ? `Cada muestra de 3.5 g cuesta ${unitPrice} USD. Elige al menos cinco. Puedes repetir una variedad o mezclar las disponibles.`
              : `Each 3.5 g sample costs ${unitPrice} USD. Choose at least five. Repeat a variety or mix the available options.`}
          </p>
        </header>
        <section
          className="manual-order-panel test-run-form"
          aria-labelledby="test-run-choices"
        >
          <h2 id="test-run-choices">
            {es ? 'Elige tus muestras' : 'Choose your samples'}
          </h2>
          {varieties.length ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (addSamples(selected)) {
                  setSelected(initialSelection());
                  setFailed(false);
                } else {
                  setFailed(true);
                }
              }}
            >
              {selected.map((slug, index) => (
                <label key={index}>
                  {es ? 'Muestra' : 'Sample'} {index + 1}
                  <select
                    required
                    value={
                      varieties.some((item) => item.slug === slug) ? slug : ''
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
              <div className="test-run-actions">
                <button
                  type="button"
                  className="button button-dark"
                  onClick={() => setSelected((previous) => [...previous, ''])}
                >
                  {es ? 'Añadir otra muestra' : 'Add another sample'}
                </button>
                {selected.length > TEST_RUN_MINIMUM_SAMPLES && (
                  <button
                    type="button"
                    className="manual-order-back"
                    onClick={() =>
                      setSelected((previous) => previous.slice(0, -1))
                    }
                  >
                    {es ? 'Quitar la última muestra' : 'Remove last sample'}
                  </button>
                )}
              </div>
              <output>
                {es ? 'Total de muestras' : 'Sample total'} · {total} USD
              </output>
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
