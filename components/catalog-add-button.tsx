'use client';

import { useMemo, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import {
  orderPresentationLabels,
  orderPresentationOrder,
  type Product,
  type OrderPresentation,
} from '@/data/products';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { useLanguage } from '@/components/language-context';

export function CatalogAddButton({
  product,
  className = '',
  compact = false,
}: {
  product: Product;
  className?: string;
  compact?: boolean;
}) {
  const { add } = useCatalogCart();
  const { copy, language } = useLanguage();
  const pricedPresentations = useMemo(
    () =>
      orderPresentationOrder.filter(
        (presentation) => product.orderPrices?.[presentation] != null,
      ),
    [product.orderPrices],
  );
  const firstAvailable = pricedPresentations[0] ?? 'piece';
  const [selectedPresentation, setPresentation] =
    useState<OrderPresentation>(firstAvailable);
  const presentation = pricedPresentations.includes(selectedPresentation)
    ? selectedPresentation
    : firstAvailable;

  const soldOut = !product.available;
  const pricePending = pricedPresentations.length === 0;
  const currency = new Intl.NumberFormat(
    language === 'es' ? 'es-US' : 'en-US',
    {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  );
  const status = soldOut ? copy.status.soldOut : copy.status.available;
  if (pricePending) {
    return <p className={className}>{copy.cart.pricePending}</p>;
  }

  return (
    <div
      className={`catalog-purchase-control ${compact ? 'compact' : ''} ${className}`.trim()}
    >
      {!pricePending && (
        <fieldset>
          <legend>{copy.cart.presentation}</legend>
          {compact ? (
            <select
              value={presentation}
              onChange={(event) =>
                setPresentation(event.target.value as OrderPresentation)
              }
              aria-label={`${copy.cart.presentation}: ${product.name}`}
            >
              {pricedPresentations.map((option) => (
                <option value={option} key={option}>
                  {orderPresentationLabels[option]} ·{' '}
                  {currency.format((product.orderPrices?.[option] || 0) / 100)}{' '}
                  · {status}
                </option>
              ))}
            </select>
          ) : (
            <div className="catalog-presentation-options">
              {pricedPresentations.map((option) => (
                <label
                  key={option}
                  aria-label={`${orderPresentationLabels[option]} ${currency.format((product.orderPrices?.[option] || 0) / 100)}`}
                >
                  <input
                    type="radio"
                    name={`presentation-${product.slug}`}
                    value={option}
                    checked={presentation === option}
                    onChange={() => setPresentation(option)}
                  />
                  <span>
                    <b>{orderPresentationLabels[option]}</b>
                    <small>
                      {currency.format(
                        (product.orderPrices?.[option] || 0) / 100,
                      )}
                    </small>
                    <em className={soldOut ? 'sold-out' : ''}>{status}</em>
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
      <button
        type="button"
        className="catalog-add-button"
        disabled={soldOut || pricePending}
        onClick={() => add(product, presentation)}
        aria-label={`${soldOut ? copy.status.soldOut : copy.cart.add} ${product.name} · ${orderPresentationLabels[presentation]}`}
      >
        <ShoppingBag aria-hidden="true" />
        <span>
          <b>{soldOut ? copy.status.soldOut : copy.cart.add}</b>
        </span>
      </button>
    </div>
  );
}
