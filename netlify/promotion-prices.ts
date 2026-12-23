import type Stripe from 'stripe';
import type { CheckoutQuote } from '../lib/checkout-quote';

export const registeredPromotionSlugs = new Set([
  'lupeso',
  'christmas-white-gummies-zkittlez',
  'christmas-jelly-bubblegum-qp',
  'christmas-white-gummies-zkittlez-qp',
]);
// IDs and lookup keys are stable per Stripe account (test and live are isolated).
// Prices are immutable; an admin price change selects/creates a new USD price.
export async function promotionPrice(
  stripe: Stripe,
  line: CheckoutQuote['lines'][number],
) {
  const productId = `cuates_${line.slug.replaceAll('-', '_')}`;
  try {
    const product = await stripe.products.retrieve(productId);
    if (!product.deleted && (product.name !== line.name || product.description))
      await stripe.products.update(productId, {
        name: line.name,
        description: '',
      });
  } catch (error) {
    if (
      !error ||
      typeof error !== 'object' ||
      !('statusCode' in error) ||
      error.statusCode !== 404
    )
      throw error;
    await stripe.products.create(
      {
        id: productId,
        name: line.name,
        metadata: { source: 'cuatesfarmz', slug: line.slug },
      },
      { idempotencyKey: `${productId}-create-v1` },
    );
  }
  const lookup = `${productId}_usd_${line.unitPriceCents}`;
  const prices = await stripe.prices.list({
    lookup_keys: [lookup],
    active: true,
    limit: 1,
  });
  const existing = prices.data[0];
  if (existing) {
    if (
      existing.currency !== 'usd' ||
      existing.unit_amount !== line.unitPriceCents ||
      existing.product !== productId ||
      existing.type !== 'one_time'
    )
      throw new Error('stripe_price_mismatch');
    return existing.id;
  }
  const price = await stripe.prices.create(
    {
      product: productId,
      currency: 'usd',
      unit_amount: line.unitPriceCents,
      lookup_key: lookup,
    },
    { idempotencyKey: lookup },
  );
  return price.id;
}
