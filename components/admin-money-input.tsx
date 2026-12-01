'use client';
import { useState } from 'react';
export function AdminMoneyInput({
  cents,
  onChange,
  required = false,
  label,
  id,
}: {
  cents: number | null;
  onChange: (cents: number | null) => void;
  required?: boolean;
  label?: string;
  id?: string;
}) {
  const [text, setText] = useState(
    cents === null ? '' : (cents / 100).toFixed(2),
  );
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      aria-label={label}
      required={required}
      maxLength={10}
      pattern="[0-9]+([.,][0-9]{1,2})?"
      value={text}
      placeholder={required ? '0.00' : 'Sin precio'}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^\d{0,6}([.,]\d{0,2})?$/.test(next)) return;
        event.currentTarget.setCustomValidity(
          Number(next.replace(',', '.')) > 100000
            ? 'El precio máximo es $100,000.00 USD.'
            : '',
        );
        setText(next);
        const value = next.replace(',', '.');
        onChange(
          value === '' || value === '.'
            ? null
            : Math.round(Number(value) * 100),
        );
      }}
      onBlur={() => {
        if (text && cents !== null) setText((cents / 100).toFixed(2));
      }}
    />
  );
}
