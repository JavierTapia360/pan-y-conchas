'use client';

type Props = {
  label: string;
  available: boolean;
  onChange: (available: boolean) => void;
  soldOutLabel?: string;
};

export function AdminAvailabilityControl({
  label,
  available,
  onChange,
  soldOutLabel = 'SOLD OUT',
}: Props) {
  return (
    <fieldset className="admin-availability-control">
      <legend>{label}</legend>
      <button
        type="button"
        className={available ? 'active available' : ''}
        aria-pressed={available}
        onClick={() => onChange(true)}
      >
        Disponible
      </button>
      <button
        type="button"
        className={!available ? 'active sold-out' : ''}
        aria-pressed={!available}
        onClick={() => onChange(false)}
      >
        {soldOutLabel}
      </button>
    </fieldset>
  );
}
