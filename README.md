# CUATESFARMZ

Premium bilingual static catalog with a browser-only cart and local editing panel.

## Stack

Vinext/Next.js App Router, React 19, TypeScript, Motion, Zod and optional Netlify Functions for Stripe test Checkout. Orders are persisted in private Supabase Postgres tables. Payments remain in test mode until the Stripe account is ready.

## Run locally

1. Install Node.js 22.13+.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open the local URL shown in the terminal.

## Commands

- `npm run dev` — development
- `npm run verify-assets` — media integrity
- `npm run verify-content` — catalog and architecture integrity
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `npm run qa` — complete automated check

## Local source of truth

- Product defaults, variants, stock, prices, bilingual descriptions and media: `data/products.ts`
- Asset paths: `data/assets.ts`
- English and Spanish UI: `locales/en.ts` and `locales/es.ts`
- Contact/social display values: `data/site.ts`

`CatalogProvider` overlays valid browser-local edits stored under `gf_catalog_local_v1`. Every storefront surface reads that same catalog context. `/admin` edits only this browser; it never claims to publish globally.

The Flower cart is stored under `gf_cart_v1`. It validates every line against current local stock and never changes inventory. The cart now continues to hosted Stripe Checkout, where delivery and payment details are collected together. Stripe Checkout snapshots the checked-in catalog in the orders database and verifies payment before clearing the cart. It does not reserve inventory or dispatch shipments. Contact, newsletter and consented analytics remain local-only.

## Stripe test Checkout

Netlify builds `netlify/functions/` as server functions. Set `STRIPE_SECRET_KEY` to the **test** secret key for the intended Stripe account in the Netlify site's environment settings; do not place it in the repository or a public variable. Set `NEXT_PUBLIC_STRIPE_TEST_ENABLED=true` for the build to display the test payment button. The functions reject live keys. Keep the flag off in the public build until the test flow and Stripe account eligibility are confirmed. Stripe collects delivery details. A signed webhook persists paid orders even when the browser never returns. Shipment preparation is manual. No stock reservation or live charge is configured.

For local end-to-end testing, use Netlify Dev so `/.netlify/functions/` is available; `vinext dev` by itself serves the storefront but not the payment functions.

Original media remains under `public/assets/`. Each Flower variety uses its own official HD video. WAX has no video.

See `docs/` for the local architecture and editing workflow.

## Orders backend

- Set server-only `DATABASE_URL` to the restricted runtime login and `STRIPE_WEBHOOK_SECRET` to the endpoint signing secret in Netlify. Never use a `NEXT_PUBLIC_` variable for either.
- Apply `supabase/migrations/202611290001_orders.sql` with the database owner, using `node --env-file=.env.local scripts/migrate-orders.mjs`. Re-running it is safe.
- Private tables: `cuates_commerce.orders`, `order_items`, `stripe_events`. Public/anonymous roles have no schema access; the runtime login has no access to other application data and cannot delete orders.
- Configure a **test-mode** Stripe webhook to `https://cuatesfarmez.netlify.app/.netlify/functions/stripe-webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.expired`.
- To inspect packing details, use Supabase SQL Editor as the project owner. `orders` stores the recipient, complete shipping address, email, phone, payment/session IDs, USD totals and paid status; join `order_items` by `order_id` for products and bundle contents. Keep these data out of the public, browser-local Admin until server authentication is implemented.
- Verification and webhook processing share the same transactional path. Unique session/event IDs prevent duplicates; a late expired event cannot undo a paid order. Stripe signature failures never touch the database. Database failures return 500 so Stripe retries.
- Run database integration checks with `CUATES_DB_INTEGRATION=true node --env-file=.env.orders-runtime node_modules/vitest/vitest.mjs run tests/orders.integration.test.ts`. Fixtures are rolled back.
