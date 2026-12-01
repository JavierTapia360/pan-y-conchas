import { z } from 'zod';
import { normalizeUSState, usZipPattern } from './us-address';

const noControlCharacters = (value: string) =>
  !Array.from(value).some(
    (character) =>
      character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
  );

const text = (max: number) =>
  z.string().trim().min(1).max(max).refine(noControlCharacters);

const deliveryFields = z.object({
  name: text(120),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s().-]{8,30}$/)
    .transform((value) => value.replace(/[\s().-]/g, ''))
    .refine((value) => /^\+?\d{8,15}$/.test(value)),
  country: z.enum(['MX', 'US']),
  line1: text(180),
  line2: z.string().trim().max(180).refine(noControlCharacters),
  city: text(100),
  state: text(100),
  postalCode: z.string().trim(),
});

// Keep historical order corrections compatible with earlier Mexican deliveries.
export const adminDeliverySchema = deliveryFields.superRefine(
  (value, context) => {
    if (
      !(value.country === 'US' ? usZipPattern : /^\d{5}$/).test(
        value.postalCode,
      )
    )
      context.addIssue({
        code: 'custom',
        path: ['postalCode'],
        message: 'invalid_postal_code',
      });
  },
);
export type AdminDelivery = z.infer<typeof adminDeliverySchema>;

// New orders ship exclusively to the United States. The server uses this same
// schema, so changing a request in the browser cannot bypass the restriction.
export const deliverySchema = deliveryFields.extend({
  country: z.literal('US'),
  state: z.string().transform(normalizeUSState).pipe(z.string().min(2)),
  postalCode: z.string().trim().regex(usZipPattern),
});

export type CheckoutDelivery = z.infer<typeof deliverySchema>;
export const deliveryDraftKey = 'gf_checkout_delivery';
export const emptyDelivery: CheckoutDelivery = {
  name: '',
  email: '',
  phone: '',
  country: 'US',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
};

export function deliveryAddress(delivery: AdminDelivery) {
  return {
    line1: delivery.line1,
    line2: delivery.line2 || undefined,
    city: delivery.city,
    state: delivery.state,
    postal_code: delivery.postalCode,
    country: delivery.country,
  };
}

// Recover partial forms and older drafts without relabelling a Mexican address
// as an American one. Contact details remain available when the address resets.
export function restoreDeliveryDraft(saved: unknown): CheckoutDelivery {
  const result = { ...emptyDelivery };
  if (!saved || typeof saved !== 'object' || Array.isArray(saved))
    return result;
  const source = saved as Record<string, unknown>;
  for (const key of Object.keys(result) as (keyof CheckoutDelivery)[]) {
    if (key === 'country' || typeof source[key] !== 'string') continue;
    if (source.country !== 'US' && !['name', 'email', 'phone'].includes(key))
      continue;
    result[key] = (source[key] as string).slice(0, key === 'email' ? 254 : 180);
  }
  result.state = normalizeUSState(result.state);
  return result;
}
