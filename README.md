# CUATESFARMZ

Premium bilingual static catalog with a browser-only cart and local editing panel.

## Stack

Vinext/Next.js App Router, React 19, TypeScript, Motion, Zod and optional Netlify Functions for Stripe test Checkout. There is no shared database or production payment flow.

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

The Flower cart is stored under `gf_cart_v1`. It validates every line against current local stock and never changes inventory. The cart now continues to hosted Stripe Checkout, where delivery and payment details are collected together. An optional Stripe test Checkout creates a session from the checked-in catalog and verifies the returned session before clearing the cart. It does not reserve inventory or fulfill orders. Contact, newsletter and consented analytics remain local-only.

## Stripe test Checkout

Netlify builds `netlify/functions/` as server functions. Set `STRIPE_SECRET_KEY` to the **test** secret key for the intended Stripe account in the Netlify site's environment settings; do not place it in the repository or a public variable. Set `NEXT_PUBLIC_STRIPE_TEST_ENABLED=true` for the build to display the test payment button. The functions reject live keys. Keep the flag off in the public build until the test flow and Stripe account eligibility are confirmed. Test sessions collect shipping details in Stripe, but fulfillment is manual. No webhook, stock reservation or live charge is configured.

For local end-to-end testing, use Netlify Dev so `/.netlify/functions/` is available; `vinext dev` by itself serves the storefront but not the payment functions.

Original media remains under `public/assets/`. Each Flower variety uses its own official HD video. WAX has no video.

See `docs/` for the local architecture and editing workflow.
