# Commerce boundary

Flower products may be gathered in the browser-only `gf_cart_v1` cart by presentation. The experience supports quantities, current price, subtotal and stock limits, then ends at a visual order summary.

The production storefront does not charge customers or reserve inventory. Cart actions never decrement stock. The order-summary form remains browser-only; only after the visitor explicitly presses **Request order / Solicitar pedido** does the site open the official Telegram chat with a prefilled draft containing the cart and delivery details. Telegram still requires the visitor to review and send the message.

An optional, disabled-by-default Stripe test Checkout uses Netlify Functions to quote the checked-in catalog, create a test session and verify its result. Stripe collects the test email, phone and shipping address. Fulfillment is manual; there is no webhook or automatic inventory decrement. Test Checkout does not incorporate browser-local Admin overrides.

General Telegram links in the menu, contact page, footer and cart drawer do not attach cart or personal data.

The separate merch placeholder is also non-transactional in this phase.
