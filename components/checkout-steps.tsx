'use client';

import { Check } from 'lucide-react';
import { useLanguage } from '@/components/language-context';

export function CheckoutSteps({
  current,
  onCart,
}: {
  current: 1 | 2 | 3;
  onCart?: () => void;
}) {
  const { copy } = useLanguage();
  return (
    <nav className="checkout-steps" aria-label={copy.checkoutFlow.label}>
      <ol>
        {[
          copy.checkoutFlow.cart,
          copy.checkoutFlow.delivery,
          copy.checkoutFlow.payment,
        ].map((label, index) => (
          <li
            key={label}
            aria-current={current === index + 1 ? 'step' : undefined}
            data-complete={current > index + 1}
          >
            <span className="checkout-step-number" aria-hidden="true">
              {current > index + 1 ? <Check size={16} /> : `0${index + 1}`}
            </span>
            {index === 0 && current === 2 && onCart ? (
              <button type="button" onClick={onCart}>
                {label}
              </button>
            ) : (
              <span>{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
