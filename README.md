# CUATESFARMZ

Bilingual storefront with a browser cart, private backend administration and Stripe test Checkout.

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

## Catalog source of truth

- Product defaults, variants, stock, prices, bilingual descriptions and media: `data/products.ts`
- Asset paths: `data/assets.ts`
- English and Spanish UI: `locales/en.ts` and `locales/es.ts`
- Contact/social display values: `data/site.ts`

`data/products.ts` and `data/promotion.ts` supply unchanged defaults. Authenticated Admin edits are stored in private `catalog_settings`; the public catalog function exposes only validated product/promotion data. Storefront providers and the server checkout use those shared overrides. Legacy browser-local catalog edits are no longer applied; existing browser storage is left intact. The private Admin route is intentionally absent from navigation and the sitemap; `/admin` and `/admin/login` return 404. See `docs/admin-guide.md`.

The Flower cart is stored under `gf_cart_v1`. It validates every line against current catalog stock and never changes inventory. The purchase path is cart → delivery form → hosted Stripe payment. The delivery form collects contact and recipient details before payment; a tab-scoped sessionStorage draft survives Stripe cancellation and is removed after verified payment. Stripe Checkout snapshots the shared backend catalog in the orders database and verifies payment before clearing the cart. It does not reserve inventory or dispatch shipments. Contact, newsletter and consented analytics remain local-only.

## Stripe test Checkout

Netlify builds `netlify/functions/` as server functions. Set `STRIPE_SECRET_KEY` to the private key for the intended Stripe account in the Netlify site's environment settings; do not place it in the repository or a public variable. The delivery button validates the form and requests checkout from the server; it does not depend on a public build flag. Test mode is the default. Live mode requires `STRIPE_MODE=live`, the expected `STRIPE_ACCOUNT_ID`, a matching live key and a live `STRIPE_WEBHOOK_SECRET`. Live checkout also verifies that the account can accept card payments; an incomplete configuration never falls back to test charges. Missing configuration preserves the cart. For local checks, put only the intended test key in the ignored `.env.stripe-local` file; `npm run dev:functions` loads it alongside the restricted database credentials. Restart that adapter after changing environment files. New orders ship only to the 50 US states and Washington, DC. The same US state/ZIP validation runs in the form and the server. The website validates and stores delivery details before Stripe opens. Stripe receives the recipient via `payment_intent_data.shipping`, prefills email, and only collects payment/billing information. The fixed shipping fee is an explicit USD line item (zero for promotions), so Checkout does not ask for a second delivery address. A signed webhook persists paid orders even when the browser never returns. Shipment preparation is manual. Inventory is managed manually. Do not switch a deployment to live mode until Stripe confirms the merchant account is ready and its signed live webhook is configured.

For local backend testing, start `npm run dev:functions` in a second terminal. Vite proxies `/.netlify/functions/` to the loopback-only server on port 33003. It loads restricted checkout/Admin credentials from ignored local env files; it never loads the database-owner connection. Stripe tests additionally require the intended account’s test secret in the server process environment. Netlify Dev is another option.

Original media remains under `public/assets/`. Each Flower variety uses its own official HD video. WAX has no video.

See `docs/` for the local architecture and editing workflow.

## Orders backend

- Set server-only `DATABASE_URL` to the restricted runtime login and `STRIPE_WEBHOOK_SECRET` to the endpoint signing secret in Netlify. Never use a `NEXT_PUBLIC_` variable for either.
- Apply `supabase/migrations/202611290001_orders.sql` with the database owner, using `node --env-file=.env.local scripts/migrate-orders.mjs`. Re-running it is safe.
- Private tables: `cuates_commerce.orders`, `order_items`, `stripe_events`. Public/anonymous roles have no schema access; the runtime login has no access to other application data and cannot delete orders.
- Configure a **test-mode** Stripe webhook to `https://cuatesfarmez.netlify.app/.netlify/functions/stripe-webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.expired`.
- Authenticated Admin displays recipient, complete delivery address, contact, products/bundle contents, USD totals and verified payment state. Fulfillment, tracking, delivery corrections and their audit history are stored separately. Its restricted database role cannot alter the payment records. No recipient/order data appears in the public catalog API.
- Verification and webhook processing share the same transactional path. Unique session/event IDs prevent duplicates; a late expired event cannot undo a paid order. Stripe signature failures never touch the database. Database failures return 500 so Stripe retries.
- Run database integration checks with `CUATES_DB_INTEGRATION=true node --env-file=.env.orders-runtime node_modules/vitest/vitest.mjs run tests/orders.integration.test.ts`. Fixtures are rolled back.

## Seasonal appearance

`app/holiday.css` and `components/holiday-details.tsx` provide the December layer: pine/cream/red/gold shared surfaces, static header lights, a Christmas poster, and illustrated trees and gifts placed in the homepage and footer gutters. The seasonal logo is a transparent PNG; `assets.extras.permanentLogo` preserves the usual logo for restoring it after the holidays. Typography, product photos, prices and video assets stay unchanged. `app/checkout.css` isolates the three-step checkout layout.

The Christmas bundles `christmas-white-gummies-zkittlez` ($191.99 USD) and `christmas-jelly-bubblegum-qp` ($560.00 USD) have free shipping, six variety photos and two original videos. Their Stripe product IDs and USD price lookup keys are stable per account; changes to price create a new immutable Stripe Price. Run `scripts/sync-stripe-promotions.ts` with the intended private key to prepare their catalog entries without creating payments. Hosted Checkout uses the Dashboard payment-method configuration for card, Apple Pay, Link and Google Pay. Wallet visibility depends on the customer's supported device and wallet.
