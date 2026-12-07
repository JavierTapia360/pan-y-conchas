import Stripe from 'stripe';
import { stripeConfiguration } from '../stripe-config';
import { promotionPrice, registeredPromotionSlugs } from '../promotion-prices';
import { loadCommerceCatalog } from '../commerce-catalog';
import { deliverySchema, deliveryAddress } from '../../lib/checkout-delivery';
import { quoteCheckout, type CheckoutItem } from '../../lib/checkout-quote';
import { attachSession, prepareOrder, validateSessionOrder } from '../orders';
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

  const config = stripeConfiguration();
  if (!config) return json({ error: 'checkout_not_configured' }, 503);
  const { secretKey, mode } = config;

  let payload: {
    items?: CheckoutItem[];
    language?: Language;
    expectedTotalCents?: number;
    requestKey?: string;
    delivery?: unknown;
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

  if (
    typeof payload.requestKey !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      payload.requestKey,
    )
  )
    return json({ error: 'invalid_request' }, 400);
  const parsedDelivery = deliverySchema.safeParse(payload.delivery);
  if (!parsedDelivery.success) return json({ error: 'invalid_delivery' }, 400);
  const delivery = parsedDelivery.data;
  const language = payload.language === 'es' ? 'es' : 'en';
  let quote: ReturnType<typeof quoteCheckout>;
  try {
    quote = quoteCheckout(
      payload.items || [],
      language,
      await loadCommerceCatalog(),
    );
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error &&
          ['invalid_cart', 'unavailable_item'].includes(error.message)
            ? error.message
            : 'catalog_unavailable',
      },
      409,
    );
  }
  if (payload.expectedTotalCents !== quote.totalCents)
    return json({ error: 'cart_changed' }, 409);

  try {
    const stripe = new Stripe(secretKey);
    if (mode === 'live') {
      const account = (await stripe.rawRequest(
        'GET',
        '/v1/account',
      )) as Stripe.Account;
      if (
        account.id !== config.accountId ||
        !account.charges_enabled ||
        account.capabilities?.card_payments !== 'active'
      )
        return json({ error: 'merchant_not_ready' }, 503);
    }
    const order = await prepareOrder(
      payload.requestKey,
      quote,
      language,
      delivery,
      mode,
    );
    if (order.stripe_session_id) {
      const existing = await stripe.checkout.sessions.retrieve(
        order.stripe_session_id,
      );
      validateSessionOrder(existing, order);
      if (existing.status === 'open' && existing.url)
        return json({ url: existing.url, sessionId: existing.id });
      return json({ error: 'checkout_finished' }, 409);
    }
    const productLines: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
    for (const line of quote.lines) {
      if (registeredPromotionSlugs.has(line.slug)) {
        productLines.push({
          price: await promotionPrice(stripe, line),
          quantity: line.quantity,
        });
      } else {
        productLines.push({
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
        });
      }
    }
    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        // Card wallets (Apple Pay and Google Pay) and Link are controlled in
        // the Stripe Dashboard; do not constrain their dynamic presentation.
        billing_address_collection: 'auto',
        customer_email: delivery.email,
        integration_identifier: 'cuatesfarmz_delivery_first_zhkqvxnm',
        payment_intent_data: {
          shipping: {
            name: delivery.name,
            phone: delivery.phone,
            address: deliveryAddress(delivery),
          },
        },
        custom_text: {
          submit: {
            message:
              language === 'es'
                ? 'Paso 3 de 3 · Pago. Tus datos de entrega ya están guardados con tu pedido.'
                : 'Step 3 of 3 · Payment. Your delivery details are already saved with your order.',
          },
        },
        adaptive_pricing: { enabled: false },
        line_items: [
          ...productLines,
          // Delivery is collected on our form, so represent its fixed fee as a
          // separate line instead of enabling Checkout's shipping-address step.
          {
            price_data: {
              currency: 'usd',
              unit_amount: quote.shippingCents,
              product_data: {
                name:
                  language === 'es'
                    ? quote.shippingCents === 0
                      ? 'Envío gratis'
                      : 'Envío estándar'
                    : quote.shippingCents === 0
                      ? 'Free shipping'
                      : 'Standard shipping',
              },
            },
            quantity: 1,
          },
        ],
        locale: language,
        success_url: `${origin}/cart/complete?lang=${language}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/cart?step=delivery&lang=${language}`,
        metadata: {
          source: 'cuatesfarmz',
          product_type: 'guava_candy',
          fulfillment: 'database',
          delivery_flow: 'address_first_v1',
          order_id: order.id,
        },
      },
      { idempotencyKey: `cuates-order-${order.id}` },
    );
    if (!session.url) return json({ error: 'checkout_unavailable' }, 502);
    await attachSession(order.id, session.id);
    return json({ url: session.url, sessionId: session.id });
  } catch (error) {
    if (error instanceof Error && error.message === 'checkout_request_changed')
      return json({ error: 'checkout_request_changed' }, 409);
    return json({ error: 'checkout_unavailable' }, 502);
  }
}
