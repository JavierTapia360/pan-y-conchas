'use client';

import { useState } from 'react';
import { useLanguage } from '@/components/language-context';
import { siteConfig } from '@/data/site';
import {
  calculateDemoOrder,
  DEMO_MINIMUM_CENTS,
  DEMO_SHIPPING_CENTS,
  DEMO_UNIT_PRICE_CENTS,
} from '@/lib/demo-order';

const samples = [
  { es: 'Rollo de guayaba · Muestra A', en: 'Guava roll · Sample A' },
  { es: 'Rollo de guayaba · Muestra B', en: 'Guava roll · Sample B' },
  { es: 'Rollo de guayaba · Muestra C', en: 'Guava roll · Sample C' },
] as const;

const referenceVarieties = [
  { name: 'Black Candy Crush', initials: 'BC' },
  { name: 'Toad Venom', initials: 'TV' },
  { name: 'Candy Gumbo', initials: 'CG' },
] as const;

export function CartDemo() {
  const { language } = useLanguage();
  const es = language === 'es';
  const [quantities, setQuantities] = useState([0, 0, 0]);
  const [reviewed, setReviewed] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const order = calculateDemoOrder(quantities);
  const money = (cents: number) =>
    new Intl.NumberFormat(es ? 'es-US' : 'en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);

  function changeQuantity(index: number, quantity: number) {
    setQuantities((current) =>
      current.map((value, position) => (position === index ? quantity : value)),
    );
    setReviewed(false);
    setSimulated(false);
  }

  const message = [
    es
      ? 'DEMO ACADÉMICA — NO ES UN PEDIDO REAL'
      : 'ACADEMIC DEMO — NOT A REAL ORDER',
    '',
    ...samples.flatMap((sample, index) =>
      quantities[index] > 0
        ? [`${sample[language]} × ${quantities[index]}`]
        : [],
    ),
    '',
    `Subtotal: ${money(order.subtotalCents)}`,
    `${es ? 'Descuento' : 'Discount'} (${order.discountPercent}%): −${money(order.discountCents)}`,
    `${es ? 'Envío simulado' : 'Simulated shipping'}: ${money(order.shippingCents)}`,
    `${es ? 'Total simulado' : 'Simulated total'}: ${money(order.totalCents)}`,
    '',
    es
      ? 'Destinataria ficticia: Ana Ejemplo, 123 Example St, Austin, TX 78701'
      : 'Fictional recipient: Ana Example, 123 Example St, Austin, TX 78701',
    es
      ? 'NO ENVIADO A TELEGRAM · NO COBRAR'
      : 'NOT SENT TO TELEGRAM · DO NOT CHARGE',
  ].join('\n');
  const telegramDemoUrl = `${siteConfig.socials.telegram}?text=${encodeURIComponent(message)}`;

  return (
    <>
      <div className="order-demo-grid">
        <section
          className="order-demo-panel"
          aria-labelledby="demo-samples-title"
        >
          <p className="section-kicker">
            01 / {es ? 'SELECCIÓN' : 'SELECTION'}
          </p>
          <h2 id="demo-samples-title">
            {es ? 'Productos de muestra' : 'Sample products'}
          </h2>
          <p>
            {es
              ? 'Puedes elegir varias piezas de la misma muestra. Estos artículos no son el catálogo real.'
              : 'You can choose several pieces of the same sample. These are not real catalog items.'}
          </p>
          <div className="order-demo-products">
            {samples.map((sample, index) => (
              <label
                key={sample.en}
                htmlFor={`demo-quantity-${index}`}
                className="order-demo-product"
              >
                <span>
                  <strong>{sample[language]}</strong>
                  <small>
                    {money(DEMO_UNIT_PRICE_CENTS)} /{' '}
                    {es ? 'pieza ficticia' : 'fictional piece'}
                  </small>
                </span>
                <span className="order-demo-select-wrap">
                  <span className="sr-only">
                    {es ? 'Cantidad' : 'Quantity'} — {sample[language]}
                  </span>
                  <select
                    id={`demo-quantity-${index}`}
                    aria-label={`${es ? 'Cantidad' : 'Quantity'} — ${sample[language]}`}
                    value={quantities[index]}
                    onChange={(event) =>
                      changeQuantity(index, Number(event.target.value))
                    }
                  >
                    {Array.from({ length: 11 }, (_, count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            ))}
          </div>
          <p className="order-demo-rules">
            {es
              ? `Reglas simuladas: mínimo ${money(DEMO_MINIMUM_CENTS)} antes del envío; 15 % de descuento desde 5 piezas, 12 % desde 10 piezas; envío ${money(DEMO_SHIPPING_CENTS)}.`
              : `Demo rules: ${money(DEMO_MINIMUM_CENTS)} minimum before shipping; 15% off from 5 pieces, 12% off from 10 pieces; ${money(DEMO_SHIPPING_CENTS)} shipping.`}
          </p>
        </section>

        <aside
          className="order-demo-panel order-demo-summary"
          aria-labelledby="demo-summary-title"
        >
          <p className="section-kicker">02 / {es ? 'RESUMEN' : 'SUMMARY'}</p>
          <h2 id="demo-summary-title">
            {es ? 'Resumen simulado' : 'Simulated summary'}
          </h2>
          <dl>
            <div>
              <dt>{es ? 'Piezas' : 'Pieces'}</dt>
              <dd>{order.pieces}</dd>
            </div>
            <div>
              <dt>Subtotal</dt>
              <dd>{money(order.subtotalCents)}</dd>
            </div>
            <div>
              <dt>
                {es ? 'Descuento' : 'Discount'} ({order.discountPercent}%)
              </dt>
              <dd>−{money(order.discountCents)}</dd>
            </div>
            <div>
              <dt>{es ? 'Envío' : 'Shipping'}</dt>
              <dd>{money(order.shippingCents)}</dd>
            </div>
            <div className="order-demo-total">
              <dt>Total</dt>
              <dd>{money(order.totalCents)}</dd>
            </div>
          </dl>
          {!order.meetsMinimum && (
            <output className="order-demo-minimum">
              {es
                ? `Selecciona al menos ${money(DEMO_MINIMUM_CENTS)} en muestras después del descuento para continuar la simulación.`
                : `Select at least ${money(DEMO_MINIMUM_CENTS)} in samples after the discount to continue the simulation.`}
            </output>
          )}
          <button
            className="button button-red"
            type="button"
            disabled={!order.meetsMinimum}
            onClick={() => {
              setReviewed(true);
              setSimulated(false);
            }}
          >
            {es ? 'REVISAR DEMO' : 'REVIEW DEMO'}
          </button>
        </aside>
      </div>

      {reviewed && (
        <section
          className="order-demo-preview"
          aria-labelledby="demo-preview-title"
        >
          <p className="section-kicker">
            03 / {es ? 'VISTA PREVIA' : 'PREVIEW'}
          </p>
          <h2 id="demo-preview-title">
            {es ? 'Así se vería el mensaje' : 'How the message would look'}
          </h2>
          <pre>{message}</pre>
          <a
            className="button button-dark"
            href={telegramDemoUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setSimulated(true)}
          >
            {es ? 'ABRIR DEMO EN TELEGRAM' : 'OPEN DEMO IN TELEGRAM'}
          </a>
          {simulated && (
            <output className="order-demo-confirmation">
              {es
                ? 'Telegram se abrió con datos ficticios. El mensaje solo se envía si lo confirmas allí.'
                : 'Telegram opened with fictional details. The message is sent only if you confirm it there.'}
            </output>
          )}
        </section>
      )}

      <section
        className="order-demo-varieties"
        aria-labelledby="demo-varieties-title"
      >
        <p className="section-kicker">
          {reviewed ? '04' : '03'} /{' '}
          {es ? 'VARIEDADES DE REFERENCIA' : 'REFERENCE VARIETIES'}
        </p>
        <h2 id="demo-varieties-title">
          {es ? 'Nuevas variedades' : 'New varieties'}
        </h2>
        <p>
          {es
            ? 'Fichas de ejemplo basadas en los nombres de la hoja. Sin imágenes, precios ni disponibilidad asignados.'
            : 'Sample cards based on the names in the sheet. No images, prices or availability assigned.'}
        </p>
        <div className="order-demo-variety-grid">
          {referenceVarieties.map((variety, index) => (
            <article className="order-demo-variety" key={variety.name}>
              <span className="order-demo-variety-art" aria-hidden="true">
                {variety.initials}
              </span>
              <span className="order-demo-variety-index">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3>{variety.name}</h3>
              <p>{es ? 'Ficha de demostración' : 'Demonstration card'}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
