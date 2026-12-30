import { describe, expect, it } from 'vitest';
import {
  buildManualOrderDraft,
  calculateManualOrder,
} from '@/lib/manual-order';

const piece = (
  quantity: number,
  unitPriceCents: number,
  name = 'ZKITTLEZ',
) => ({ name, presentation: 'piece' as const, quantity, unitPriceCents });

describe('manual order rules', () => {
  it('counts mixed or repeated P and applies only the active volume tier', () => {
    expect(calculateManualOrder([piece(5, 106250)])).toMatchObject({
      discountPercent: 15,
      discountCents: 79688,
      shippingCents: 3000,
      totalCents: 454562,
    });
    const lines = [piece(4, 106250), piece(6, 112500, 'CANDY GUMBO')];
    const totals = calculateManualOrder(lines);
    expect(totals).toMatchObject({
      discountPercent: 12,
      discountCents: 132000,
      totalCents: 971000,
    });
    expect(buildManualOrderDraft(lines, totals, 'es')).toContain(
      'Total: $9710.00 USD',
    );
  });

  it('compares the product subtotal after discounts with the minimum and requires complete Test Run packs', () => {
    const sample = {
      presentation: 'testRunSample' as const,
      quantity: 3,
      unitPriceCents: 1625,
    };
    const wax = {
      presentation: 'waxPack' as const,
      quantity: 5,
      unitPriceCents: 10000,
    };
    expect(calculateManualOrder([sample])).toMatchObject({
      remainingMinimumCents: 15125,
      remainingSamples: 1,
    });
    expect(
      calculateManualOrder([{ ...sample, quantity: 4 }, wax]),
    ).toMatchObject({
      remainingMinimumCents: 0,
      remainingSamples: 0,
      waxSavingsCents: 7500,
      discountCents: 0,
      totalCents: 52000,
    });
  });
});
