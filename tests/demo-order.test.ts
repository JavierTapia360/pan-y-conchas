import { describe, expect, it } from 'vitest';
import { calculateDemoOrder } from '@/lib/demo-order';

describe('isolated order demonstration', () => {
  it('accepts repeated sample items and applies the five-piece tier', () => {
    expect(calculateDemoOrder([5, 0, 0])).toMatchObject({
      pieces: 5,
      subtotalCents: 25000,
      discountPercent: 15,
      discountCents: 3750,
      shippingCents: 3000,
      totalCents: 24250,
      meetsMinimum: true,
    });
  });

  it('uses the ten-piece tier and checks the minimum before shipping', () => {
    expect(calculateDemoOrder([10, 0, 0])).toMatchObject({
      discountPercent: 12,
      totalCents: 47000,
    });
    expect(calculateDemoOrder([3, 0, 0])).toMatchObject({
      meetsMinimum: false,
      shippingCents: 3000,
    });
    expect(calculateDemoOrder([4, 0, 0])).toMatchObject({
      meetsMinimum: true,
    });
  });
});
