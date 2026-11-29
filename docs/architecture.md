# Architecture

The storefront is statically exported by Vinext/Next.js. Optional Netlify Functions create and verify Stripe test Checkout sessions. A private Supabase Postgres schema persists orders. There is no public orders API or production payment flow yet.

`data/products.ts` is the canonical checked-in catalog. `CatalogProvider` applies validated overrides from `gf_catalog_local_v1` and exposes one catalog context to Home, Flower, product detail, cart and Admin. The browser cannot add arbitrary products or change stable slugs.

Cart data is client-side under `gf_cart_v1`. Reconciliation clamps each product/presentation quantity to current stock and removes hidden, invalid, unavailable or unpriced lines. Adding to the cart never decrements stock.

Messages, newsletter entries and consented anonymous metrics are browser-local conveniences, not submissions to a remote service. The optional Stripe function recalculates prices, shipping and stock from the checked-in catalog before creating a test session. Local Admin overrides are not a server-side source of truth. A real multi-user Admin would require a separate future backend project and is intentionally out of scope.

Server-only database code lives in `netlify/`. `stripe-webhook` verifies Stripe signatures and retrieves the authoritative session before recording a paid order. The return-page verifier uses that same transaction. Secret credentials never enter the exported storefront.
