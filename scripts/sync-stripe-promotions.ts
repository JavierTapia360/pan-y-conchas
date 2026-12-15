// Run with the intended private STRIPE_SECRET_KEY in the process environment.
// This creates catalog entries only; it never creates or pays an order.
import Stripe from 'stripe';
import { quoteCheckout } from '../lib/checkout-quote';
import { getPromotion } from '../data/promotion';
import {
  promotionPrice,
  registeredPromotionSlugs,
} from '../netlify/promotion-prices';
const key = process.env.STRIPE_SECRET_KEY || '';
if (!/^(sk|rk)_(test|live)_/.test(key))
  throw new Error('Missing private Stripe key');
const stripe = new Stripe(key);
const account = (await stripe.rawRequest(
  'GET',
  '/v1/account',
)) as Stripe.Account;
if (
  process.env.STRIPE_ACCOUNT_ID &&
  account.id !== process.env.STRIPE_ACCOUNT_ID
)
  throw new Error('Wrong Stripe account');
console.log(
  'Catalog account verified:',
  account.id,
  key.includes('_live_') ? 'live' : 'test',
);
for (const slug of registeredPromotionSlugs) {
  if (!getPromotion(slug)?.available) continue;
  const quote = quoteCheckout(
    [{ slug, presentation: 'bundle', quantity: 1 }],
    'en',
  );
  const id = await promotionPrice(stripe, quote.lines[0]);
  console.log(slug, id, quote.totalCents, 'USD cents; free shipping');
}
