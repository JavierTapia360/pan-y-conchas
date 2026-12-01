# Deployment

The existing Netlify site publishes the statically exported client from `dist/client` and packages `netlify/functions/` separately. Checkout availability is controlled by the private server configuration, without a public build-time flag. The server key must be a test key in Netlify's environment settings. The local adapter loads an ignored `.env.stripe-local` file; never add a Stripe key to the client or Git.

Before publishing, run `npm run qa` and visually verify Home, Flower, every product detail, Wax, cart summary and `/admin` at desktop, tablet and mobile widths. Confirm no Stripe key is in client output. For Stripe test Checkout, run a complete test session with a Stripe test card, check shipping and line items in Stripe, and verify the return page clears the cart only for a paid test session.

The current local Admin is not a production CMS and is not shared between devices. A future decision to add global editing or authentication would be a separate architecture change requiring explicit approval.
