# Commerce boundary

Flower products may be gathered in the browser-only `gf_cart_v1` cart by presentation. The experience supports quantities, current price, subtotal and stock limits, then continues through a three-step purchase: cart → delivery form → Stripe payment.

The storefront currently runs Stripe test Checkout only. Cart actions never decrement stock. The cart continues to a validated delivery form for name, email, phone and full shipping address, then to Stripe for payment and any required billing details; the former Telegram order form has been removed. Real charges remain disabled pending a complete test and account activation.

Stripe test Checkout uses Netlify Functions to quote the shared catalog (checked-in defaults plus validated backend Admin edits), create a test session and verify its result. The server validates delivery before creating the order and passes it to Stripe’s payment intent. A separate shipping line item preserves the fixed fee without enabling a second delivery form in Stripe. Existing sessions with Stripe-collected shipping details remain supported. Paid orders and delivery details are stored in the private Supabase backend through a signed webhook. Dispatch is manual; there is no automatic inventory decrement. Browser-local catalog overrides are no longer applied. The private Admin shares catalog data with the storefront and the server checkout.

General Telegram links in the menu, contact page, footer and cart drawer do not attach cart or personal data.

The separate merch placeholder is also non-transactional in this phase.
