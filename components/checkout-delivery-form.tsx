'use client';

import { useRef, useState, type SubmitEvent } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react';
import { useLanguage } from '@/components/language-context';
import { deliverySchema, type CheckoutDelivery } from '@/lib/checkout-delivery';
import { useCheckoutConfig } from '@/components/use-checkout-config';
import { usStates } from '@/lib/us-address';

type Props = {
  value: CheckoutDelivery;
  onChange: (value: CheckoutDelivery) => void;
  onSubmit: (value: CheckoutDelivery) => Promise<void>;
  onBack: () => void;
  busy: boolean;
  error: string;
};

export function CheckoutDeliveryForm({
  value,
  onChange,
  onSubmit,
  onBack,
  busy,
  error,
}: Props) {
  const { copy } = useLanguage();
  const text = copy.checkoutFlow;
  const checkoutConfig = useCheckoutConfig();
  const [errors, setErrors] = useState<
    Partial<Record<keyof CheckoutDelivery, string>>
  >({});
  const formRef = useRef<HTMLFormElement>(null);

  function update(key: keyof CheckoutDelivery, next: string) {
    onChange({ ...value, [key]: next });
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const result = deliverySchema.safeParse(value);
    if (!result.success) {
      const next: typeof errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof CheckoutDelivery;
        next[key] = !value[key]?.trim()
          ? text.required
          : key === 'email'
            ? text.invalidEmail
            : key === 'phone'
              ? text.invalidPhone
              : key === 'postalCode'
                ? text.invalidPostal
                : text.invalid;
      }
      setErrors(next);
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    setErrors({});
    await onSubmit(result.data);
  }
  function input(
    key: Exclude<keyof CheckoutDelivery, 'country' | 'state'>,
    label: string,
    autoComplete: string,
    type = 'text',
    wide = false,
  ) {
    const problem = errors[key];
    return (
      <div
        className={
          wide ? 'delivery-field delivery-field-wide' : 'delivery-field'
        }
      >
        <label htmlFor={`delivery-${key}`}>{label}</label>
        <input
          id={`delivery-${key}`}
          name={key}
          type={type}
          autoComplete={autoComplete}
          value={value[key]}
          required={key !== 'line2'}
          maxLength={key === 'email' ? 254 : key === 'phone' ? 30 : 180}
          inputMode={key === 'postalCode' ? 'numeric' : undefined}
          placeholder={key === 'postalCode' ? '94105' : undefined}
          aria-invalid={Boolean(problem)}
          aria-describedby={
            problem
              ? `delivery-${key}-error`
              : key === 'phone'
                ? 'delivery-phone-hint'
                : undefined
          }
          onChange={(event) => update(key, event.target.value)}
        />
        {key === 'phone' && !problem ? (
          <small id="delivery-phone-hint">{text.phoneHint}</small>
        ) : null}
        {problem ? (
          <small id={`delivery-${key}-error`} className="delivery-field-error">
            {problem}
          </small>
        ) : null}
      </div>
    );
  }
  return (
    <form
      className="checkout-delivery-form"
      ref={formRef}
      onSubmit={submit}
      noValidate
      aria-busy={busy}
    >
      <div className="delivery-form-heading">
        <p className="section-kicker">02 / {text.delivery}</p>
        <h2 tabIndex={-1} id="delivery-heading">
          {text.deliveryTitle}
        </h2>
      </div>
      <fieldset disabled={busy}>
        <legend>{text.contact}</legend>
        <div className="delivery-fields">
          {input('name', text.name, 'shipping name', 'text', true)}
          {input('email', text.email, 'email', 'email')}
          {input('phone', text.phone, 'tel', 'tel')}
        </div>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>{text.address}</legend>
        <div className="delivery-fields">
          <div className="delivery-field delivery-field-wide">
            <label htmlFor="delivery-country">{text.country}</label>
            <select
              id="delivery-country"
              name="country"
              autoComplete="shipping country"
              value={value.country}
              disabled
            >
              <option value="US">{text.usa}</option>
            </select>
          </div>
          {input('line1', text.line1, 'shipping address-line1', 'text', true)}
          {input('line2', text.line2, 'shipping address-line2', 'text', true)}
          {input('city', text.city, 'shipping address-level2')}
          <div className="delivery-field">
            <label htmlFor="delivery-state">{text.state}</label>
            <select
              id="delivery-state"
              name="state"
              autoComplete="shipping address-level1"
              value={value.state}
              onChange={(event) => update('state', event.target.value)}
              required
              aria-invalid={Boolean(errors.state)}
              aria-describedby={
                errors.state ? 'delivery-state-error' : undefined
              }
            >
              <option value="">{text.selectState}</option>
              {usStates.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name} ({state.code})
                </option>
              ))}
            </select>
            {errors.state ? (
              <small id="delivery-state-error" className="delivery-field-error">
                {errors.state}
              </small>
            ) : null}
          </div>
          {input('postalCode', text.postalCode, 'shipping postal-code')}
        </div>
      </fieldset>
      <p className="delivery-privacy">
        <LockKeyhole size={17} aria-hidden="true" />
        {text.saved}
      </p>
      {Object.values(errors).some(Boolean) ? (
        <p className="checkout-error" role="alert">
          {text.errorHeading}
        </p>
      ) : null}
      {error ? (
        <p className="checkout-error" role="alert">
          {error}
        </p>
      ) : null}
      {checkoutConfig?.mode === 'test' ? (
        <p className="delivery-test-note">{copy.cart.stripeTestNote}</p>
      ) : null}
      <button className="button button-red" type="submit" disabled={busy}>
        {busy ? copy.cart.stripeLoading : text.deliveryNext}
        <ArrowRight size={18} aria-hidden="true" />
      </button>
      <button
        className="checkout-back"
        type="button"
        disabled={busy}
        onClick={onBack}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {text.back}
      </button>
    </form>
  );
}
