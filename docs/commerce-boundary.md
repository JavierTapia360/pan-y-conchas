# Commerce boundary

Flower products may be gathered in the browser-only `gf_cart_v1` cart by presentation. The experience supports quantities, current price, subtotal and stock limits, then ends at a visual order summary.

The storefront currently runs Stripe test Checkout only. Cart actions never decrement stock. The cart summary continues to Stripe, which collects email, phone, billing and delivery addresses; the former Telegram order form has been removed. Real charges remain disabled pending a complete test and account activation.

Stripe test Checkout uses Netlify Functions to quote the checked-in catalog, create a test session and verify its result. Stripe collects the test email, phone and shipping address. Paid orders and delivery details are stored in the private Supabase backend through a signed webhook. Dispatch is manual; there is no automatic inventory decrement. Test Checkout does not incorporate browser-local Admin overrides.

General Telegram links in the menu, contact page, footer and cart drawer do not attach cart or personal data.

The separate merch placeholder is also non-transactional in this phase.
