# Architecture

The storefront is statically exported by Vinext/Next.js. Optional Netlify Functions create and verify Stripe test Checkout sessions. There is no server authentication, shared database or production payment flow.

`data/products.ts` is the canonical checked-in catalog. `CatalogProvider` applies validated overrides from `gf_catalog_local_v1` and exposes one catalog context to Home, Flower, product detail, cart and Admin. The browser cannot add arbitrary products or change stable slugs.

Cart data is client-side under `gf_cart_v1`. Reconciliation clamps each product/presentation quantity to current stock and removes hidden, invalid, unavailable or unpriced lines. Adding to the cart never decrements stock.

Messages, newsletter entries and consented anonymous metrics are browser-local conveniences, not submissions to a remote service. The optional Stripe function recalculates prices, shipping and stock from the checked-in catalog before creating a test session. Local Admin overrides are not a server-side source of truth. A real multi-user Admin would require a separate future backend project and is intentionally out of scope.
