# Deployment

The existing Netlify site publishes the statically exported client from `dist/client` and packages `netlify/functions/` separately. Stripe test Checkout is disabled in the public build unless `NEXT_PUBLIC_STRIPE_TEST_ENABLED=true` is set for that build. The server key must be a test key in Netlify's environment settings.

Before publishing, run `npm run qa` and visually verify Home, Flower, every product detail, Wax, cart summary and `/admin` at desktop, tablet and mobile widths. Confirm no Stripe key is in client output. For Stripe test Checkout, run a complete test session with a Stripe test card, check shipping and line items in Stripe, and verify the return page clears the cart only for a paid test session.

The current local Admin is not a production CMS and is not shared between devices. A future decision to add global editing or authentication would be a separate architecture change requiring explicit approval.
