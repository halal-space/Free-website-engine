# Rooqx storefront engine

One Next.js renderer serves published merchant storefronts. The request host resolves a verified store; a data source loads its published snapshot; the pure assembly layer chooses page content; and the installed template renders it. The same renderer powers public pages and merchant previews.

## Installed template

**Modern-care is the only installed template.** It is a Next.js/React port of the sibling `Modern-care` storefront. The demo fixture preserves Maison Petit’s 12 products, six categories, source imagery, and editorial copy. The template is under `src/engine/ui/Storefront.tsx`, `ModernCareClient.tsx`, and `modern-care.css`. The demo fixture under `src/engine/demo/modern-care` is used only by `mock-data.ts`; the renderer consumes normalized `StorefrontSnapshot` data.

The public page set includes home, shop with filters, collections, product detail, about, contact, search, favorites, cart, checkout preview, confirmation preview, tracking preview, and policy pages. The header includes mobile navigation, search, favorites, and shopping bag drawers. Section visibility, order, headings, text, hero/story imagery, and design tokens are editable in Studio. The theme registry remains extensible for a future template.

## Run the local demonstration

```bash
pnpm install --frozen-lockfile
STOREFRONT_MODE=mock pnpm dev
```

Open `/studio` to edit the Maison Petit demo store. `/stores/maison-petit` is its local storefront preview. Demo publishing works only in the development server; it is in memory and resets when the server restarts. Production builds can show previews but cannot publish demo data. The demo cart is stored per tenant in the browser. Checkout creates only a local demo reference; it never charges a card or creates a real order. Newsletter signup and customer accounts are visibly unavailable until connected to the main backend or mailing service.

Checks: `pnpm typecheck`, `pnpm test`, `pnpm lint:security`, and `STOREFRONT_MODE=mock pnpm build`.

## Integration map

| Module | Responsibility |
| --- | --- |
| `src/engine/types.ts`, `validation.ts`, `theme-registry.ts`, `assemble.ts` | Portable contracts, installed template, validation, page assembly |
| `src/engine/data-source.ts` | Tenant-aware mock source and NestJS gateway interface |
| `src/engine/server-render.tsx` | Next.js host resolution, published page rendering, metadata |
| `src/engine/ui` | Modern-care template, Studio, cart, favorites, demo checkout |
| `src/app` | Public routes, local preview routes, demo publish endpoint |

The main frontend can import engine and UI modules. The main NestJS backend remains authoritative for stores, product prices, inventory, customers, orders, payments, and published configurations. `BackendStorefrontGateway` declares operations without inventing endpoints or payload shapes. Before live deployment, implement that gateway against the actual backend contract and inject it in the server composition root. `getDemoSource()` fails closed in production unless `STOREFRONT_MODE=mock` is explicitly set.

## Live integration work still required

1. Connect verified domain resolution and versioned published snapshots to NestJS, including ownership checks and cache invalidation.
2. Replace the demo cart handoff with backend validation of product options, price, stock, shipping and tax quotes, an idempotent order operation, hosted payment, and verified confirmation.
3. Connect customer session, newsletter consent, and order tracking to the main identity, mailing, and order services. Never accept a browser-provided store ID or order status as authorization.
4. Add paginated catalog queries and search. The local snapshot holds a small demo catalog and is not suitable for a large live inventory.
5. Use the platform's approved media proxy for merchant images, then load-test domains, catalog traffic, and publishing.

Public storefront routes are server rendered. Local `/stores/[storeId]` routes use published data and draft messages only inside the same-origin Studio iframe. Drafts stay in browser storage until explicitly published. Each storefront cart and favorites list has a tenant-specific key.
