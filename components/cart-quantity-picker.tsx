'use client';

// Native buttons avoid the numeric keyboard and Safari's number-input controls.
// Preserve an existing larger cart value until the buyer chooses a new one.
export function CartQuantityPicker({
  value,
  label,
  limit,
  onChange,
}: {
  value: number;
  label: string;
  limit: number | null;
  onChange: (quantity: number) => void;
}) {
  const choices = Array.from({ length: 10 }, (_, index) => index + 1);
  if (value > 10) choices.push(value);
  return (
    <span className="cart-quantity-options" aria-label={label}>
      {choices.map((quantity) => (
        <button
          key={quantity}
          type="button"
          aria-label={`${label}: ${quantity}`}
          aria-pressed={quantity === value}
          disabled={limit !== null && quantity > limit}
          onClick={() => onChange(quantity)}
        >
          {quantity}
        </button>
      ))}
    </span>
  );
}
