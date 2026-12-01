import { describe, expect, it } from 'vitest';
import {
  deliverySchema,
  deliveryAddress,
  restoreDeliveryDraft,
  adminDeliverySchema,
} from '@/lib/checkout-delivery';
const input = {
  name: '  QA Recipient ',
  email: 'qa@example.com',
  phone: '+1 (415) 555-0100',
  country: 'US',
  line1: 'Test 123',
  line2: 'Apt 4',
  city: 'San Francisco',
  state: 'CA',
  postalCode: '94105',
};
describe('delivery validation shared by the form and checkout server', () => {
  it('normalizes contact details and preserves apartment data', () => {
    const result = deliverySchema.parse(input);
    expect(result.name).toBe('QA Recipient');
    expect(result.phone).toBe('+14155550100');
    expect(deliveryAddress(result)).toMatchObject({
      line2: 'Apt 4',
      postal_code: '94105',
      country: 'US',
    });
  });
  it('rejects missing, invalid and unsupported destinations', () => {
    for (const patch of [
      { name: '' },
      { email: 'wrong' },
      { phone: '123' },
      { country: 'FR' },
      { country: 'MX' },
      { state: 'CDMX' },
      { state: '' },
      { line1: 'Test\n123' },
      { postalCode: '1234' },
    ])
      expect(deliverySchema.safeParse({ ...input, ...patch }).success).toBe(
        false,
      );
  });
  it('accepts US ZIP+4, and an address without an apartment', () => {
    expect(
      deliverySchema.safeParse({
        ...input,
        country: 'US',
        postalCode: '94105-1234',
        line2: '',
      }).success,
    ).toBe(true);
    expect(
      deliverySchema.safeParse({
        ...input,
        country: 'MX',
        postalCode: '94105-1234',
      }).success,
    ).toBe(false);
  });
});

describe('US delivery drafts and historical orders', () => {
  it('normalizes autofilled state names and preserves leading ZIP zeroes', () => {
    expect(
      deliverySchema.parse({
        ...input,
        state: ' new york ',
        postalCode: '00501',
      }),
    ).toMatchObject({ state: 'NY', postalCode: '00501' });
    expect(
      deliverySchema.parse({
        ...input,
        state: 'District of Columbia',
        postalCode: '20001',
      }).state,
    ).toBe('DC');
  });
  it('recovers partially completed US forms without requiring them to be valid yet', () => {
    expect(
      restoreDeliveryDraft({
        name: 'Recipient',
        country: 'US',
        state: 'California',
        postalCode: '94',
      }),
    ).toMatchObject({
      name: 'Recipient',
      country: 'US',
      state: 'CA',
      postalCode: '94',
      email: '',
    });
  });
  it('does not silently turn an old Mexican address into a US destination', () => {
    expect(
      restoreDeliveryDraft({
        ...input,
        country: 'MX',
        city: 'CDMX',
        state: 'CDMX',
      }),
    ).toMatchObject({
      name: input.name,
      country: 'US',
      line1: '',
      city: '',
      state: '',
      postalCode: '',
    });
    expect(
      adminDeliverySchema.safeParse({
        ...input,
        country: 'MX',
        city: 'CDMX',
        state: 'CDMX',
        postalCode: '06000',
      }).success,
    ).toBe(true);
    expect(restoreDeliveryDraft(['invalid'])).toEqual(
      restoreDeliveryDraft(null),
    );
  });
});
