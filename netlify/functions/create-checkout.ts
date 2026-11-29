import Stripe from 'stripe';
import { quoteCheckout, type CheckoutItem } from '../../lib/checkout-quote';
import type { Language } from '../../lib/language';

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });

export default async function createCheckout(request: Request) {
  if (request.method !== 'POST')
    return json({ error: 'method_not_allowed' }, 405);
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin)
    return json({ error: 'invalid_origin' }, 403);
  if (!request.headers.get('content-type')?.includes('application/json'))
    return json({ error: 'invalid_request' }, 415);

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !/^(?:sk|rk)_test_/.test(secretKey))
    return json({ error: 'test_checkout_unavailable' }, 503);

  let payload: {
    items?: CheckoutItem[];
    language?: Language;
    expectedTotalCents?: number;
  };
  try {
    const text = await request.text();
    if (text.length > 10_000) return json({ error: 'invalid_request' }, 413);
    payload = JSON.parse(text);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
      return json({ error: 'invalid_request' }, 400);
  } catch {
    return json({ error: 'invalid_request' }, 400);
  }

  const language = payload.language === 'es' ? 'es' : 'en';
  let quote: ReturnType<typeof quoteCheckout>;
  try {
    quote = quoteCheckout(payload.items || [], language);
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : 'invalid_cart' },
      409,
    );
  }
  if (payload.expectedTotalCents !== quote.totalCents)
    return json({ error: 'cart_changed' }, 409);

  try {
    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      billing_address_collection: 'required',
      adaptive_pricing: { enabled: false },
      line_items: quote.lines.map((line) => ({
        price_data: {
          currency: 'usd',
          unit_amount: line.unitPriceCents,
          product_data: {
            name: line.name,
            description:
              language === 'es'
                ? 'Dulce de guayaba sin THC, CBD ni cannabinoides.'
                : 'Guava candy with no THC, CBD, or cannabinoids.',
          },
        },
        quantity: line.quantity,
      })),
      shipping_address_collection: { allowed_countries: ['MX', 'US'] },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: {
              amount: quote.shippingCents,
              currency: 'usd',
            },
            display_name:
              language === 'es'
                ? quote.shippingCents === 0
                  ? 'Envío gratis'
                  : 'Envío estándar'
                : quote.shippingCents === 0
                  ? 'Free shipping'
                  : 'Standard shipping',
          },
        },
      ],
      locale: language,
      success_url: `${origin}/cart/complete?lang=${language}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cart?lang=${language}`,
      metadata: {
        source: 'cuatesfarmz',
        product_type: 'guava_candy',
        fulfillment: 'manual',
      },
    });
    if (!session.url) return json({ error: 'checkout_unavailable' }, 502);
    return json({ url: session.url, sessionId: session.id });
  } catch {
    return json({ error: 'checkout_unavailable' }, 502);
  }
}
