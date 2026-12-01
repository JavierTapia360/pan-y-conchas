# Deployment

The existing Netlify site publishes the statically exported client from `dist/client` and packages `netlify/functions/` separately. Checkout availability is controlled by the private server configuration, without a public build-time flag. The server key must be a test key in Netlify's environment settings. The local adapter loads an ignored `.env.stripe-local` file; never add a Stripe key to the client or Git.

Before publishing, run `npm run qa` and visually verify Home, Flower, every product detail, Wax, cart summary and the private admin route at desktop, tablet and mobile widths. Confirm no Stripe key is in client output. For Stripe test Checkout, run a complete test session with a Stripe test card, check shipping and line items in Stripe, and verify the return page clears the cart only for a paid test session.

The private Admin uses authenticated server functions and shared Supabase data for orders and catalog changes. Configure `ADMIN_DATABASE_URL`, `ADMIN_PASSWORD_HASH` and the optional legacy principal label `ADMIN_LOGIN_NAME` in Netlify. Never publish credentials. The ordinary `/admin` paths return 404; use the private route recorded in the admin guide.

`ADMIN_LOGIN_NAME` is a public legacy identifier (the login form asks only for the password). Netlify excludes only that identifier from secret-value matching to avoid matching common UI copy. Real credentials, including the password hash, database URLs and Stripe keys, remain covered by secret scanning.
