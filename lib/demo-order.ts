export const DEMO_UNIT_PRICE_CENTS = 5000;
export const DEMO_SHIPPING_CENTS = 3000;
export const DEMO_MINIMUM_CENTS = 20000;

export function calculateDemoOrder(quantities: readonly number[]) {
  const pieces = quantities.reduce((total, quantity) => {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 10)
      throw new Error('invalid_demo_quantity');
    return total + quantity;
  }, 0);
  const subtotalCents = pieces * DEMO_UNIT_PRICE_CENTS;
  const discountPercent = pieces >= 10 ? 12 : pieces >= 5 ? 15 : 0;
  const discountCents = Math.round((subtotalCents * discountPercent) / 100);
  const afterDiscountCents = subtotalCents - discountCents;
  const shippingCents = pieces > 0 ? DEMO_SHIPPING_CENTS : 0;
  return {
    pieces,
    subtotalCents,
    discountPercent,
    discountCents,
    shippingCents,
    totalCents: afterDiscountCents + shippingCents,
    meetsMinimum: afterDiscountCents >= DEMO_MINIMUM_CENTS,
  };
}
