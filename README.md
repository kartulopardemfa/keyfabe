# keyfabe — Broadcast Shop

An English-language React storefront for the three original prints. The hero and product cards use an illustrative studio shirt. Confirm garment colors, fit and actual print positions before launch.

## Local setup

Use Node 22.13+ or Node 24. Run `npm ci`, `npm run dev`, then `npm test` and `npm run build`. Serve `dist/` at the domain root. The old cart and designs URLs redirect to the single storefront.

- `catalog.ts` defines the campaign copy, local print assets, Shopify handles and preview variants.
- The hash URLs open the shopping bag, a product, favorites or the print archive directly. The bag and favorites stay in this browser, without customer accounts.
- The WebGL layer is deferred until supported. It uses a spring-driven draped mesh for the front of the shirt. The same art is composited with CSS on unsupported devices. Motion reduction skips the scene and animations.
- Sound is off until enabled. No tracking scripts, remote fonts or AI credentials are used.

## Commerce

With both environment values blank the storefront is in preview mode. The $45 price and S–XXL sizes are examples. No order or payment is submitted. Preview and merchant bags are separate.

1. Publish the products to the Shopify storefront sales channel with handles `spaghetti-wallet`, `sisyphus-sour-spheres`, and `brutal-os`, or edit the handles in catalog.ts to match. Supply real variants, photos, sizing, prices and availability. This curated drop supports up to 100 variants per product.
2. Copy .env.example to .env.local or use the build environment. Set VITE_SHOPIFY_DOMAIN to the shop hostname, e.g. your-store.myshopify.com, and VITE_SHOPIFY_PUBLIC_TOKEN to its **public Storefront API** access token with product and cart access. Values with VITE_ are visible to shoppers. Never add private or Admin credentials. Rebuild.
3. Product information is read from the Storefront API at load. Missing items become unavailable. Partial credentials or a failed catalog request cannot fall back to preview pricing. Checkout creates a Shopify cart using only variant IDs and quantities, checks for warnings and mismatches, and redirects to hosted checkout. Shopify confirms prices, tax, delivery, discounts and payment there.
4. Configure shipping, returns, payment methods, contact details and policies in the merchant account. Add the merchant’s policy and support links to the storefront before launch. Check all three handles, out-of-stock behavior and a test order on a test store.

The integration tests use fixture responses. A merchant account is required to validate live checkout. No order confirmation webhook or account sync is configured. The local bag persists after leaving for hosted checkout.

## Asset notes

The WebP designs are optimized copies of the repository artwork. The neutral studio tee is an AI-generated mockup. Legacy originals are preserved in Git history. The preview does not use the former endorsement-style montages.
