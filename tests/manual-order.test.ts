import { toCatalogCartProduct } from '@/data/catalog-cart';
import { products } from '@/data/products';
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
    expect(calculateManualOrder([piece(5, 112500)])).toMatchObject({
      discountPercent: 8,
      discountCents: 45000,
      shippingCents: 3000,
      totalCents: 520500,
    });
    const lines = [piece(4, 112500), piece(6, 112500, 'CANDY GUMBO')];
    const totals = calculateManualOrder(lines);
    expect(totals).toMatchObject({
      discountPercent: 12.8,
      discountCents: 144000,
      totalCents: 984000,
    });
    expect(buildManualOrderDraft(lines, totals, 'es')).toContain(
      'Total: $9840.00 USD',
    );
  });

  it('compares the product subtotal after discounts with the minimum and enforces the five-sample Test Run minimum', () => {
    const sample = {
      presentation: 'testRunSample' as const,
      quantity: 3,
      unitPriceCents: 1700,
    };
    const wax = {
      presentation: 'waxPack' as const,
      quantity: 5,
      unitPriceCents: 10000,
    };
    expect(calculateManualOrder([sample])).toMatchObject({
      remainingMinimumCents: 14900,
      remainingSamples: 2,
    });
    expect(
      calculateManualOrder([{ ...sample, quantity: 6 }]).remainingSamples,
    ).toBe(0);
    expect(
      calculateManualOrder([{ ...sample, quantity: 5 }, wax]),
    ).toMatchObject({
      remainingMinimumCents: 0,
      remainingSamples: 0,
      waxSavingsCents: 7500,
      discountCents: 0,
      totalCents: 54000,
    });
  });
});

describe('new commercial prices', () => {
  it('uses the seven ODS prices and any available variety for samples', () => {
    const ods = [
      'jelly-donut',
      'skittles',
      'white-gummies',
      'bubble-gum',
      'black-candy-crush',
      'toad-venom',
      'candy-gumbo',
    ];
    expect(
      products
        .filter((p) => p.orderPrices)
        .map((p) => p.slug)
        .sort(),
    ).toEqual([...ods].sort());
    for (const product of products) {
      if (ods.includes(product.slug))
        expect(product.orderPrices).toEqual({
          piece: 112500,
          hp: 56250,
          qp: 28125,
        });
      expect(toCatalogCartProduct(product, true).prices.testRunSample).toBe(
        1700,
      );
    }
  });
});
