# Technical Blueprint: Multi-Template Storefront Implementation

> **Companion docs:** [RFC-001](RFC-001-multi-template-architecture.md) · [RFC-002](RFC-002-vertical-agnostic-catalog-and-auth.md) · [ADRs](ADRs.md)
> **Rule:** Execute in order. Do not rewrite working `storefront-engine` modules; refactor only at the boundaries listed below.

---

## Stage 1 — Backend Foundation (`rooqx_seller_service_backend`)

1. **Migrations (Drizzle):**
   - `products`: add `product_type text`, `details jsonb` (Zod-validated caps: ≤8 highlights, ≤60 attributes, ≤10 sections, ≤12 faqs).
   - `storefront_config_versions`: append-only `(id, tenant_id, version, theme_id, config_snapshot, published_by_user_id, created_at)` with RLS + unique `(tenant_id, version)`.
   - *(Deferred to Account Milestone)* `customers` nullable `phone_number` + `CHECK` + email unique index + `customer_identities`, `customer_sessions`, `customer_addresses`.
2. **Public Storefront API Upgrades (`public-storefront.controller.ts`):**
   - Serializer: include `product.options[]`, `product.variants[]`, `product.videoUrl`, `product.details` in snapshot & product responses.
   - `GET :storeId/products`: keyset cursor `(sortValue, id)`, `q`, `category`, `sort`, `price_min`, `price_max`, `in_stock`, `on_sale`, `opt[...]`, plus dynamic facet counts.
   - `POST :storeId/quote`: server-side subtotal, shipping, tax, promo validation from tenant presets.
   - `POST :storeId/checkout`: accept per-line `variantId`, read payment methods from `tenant_payment_settings` (no hardcoded `pod`), keep POD `payment_status = 'unpaid'`.
   - `GET :storeId/orders/:orderNumber/track`: non-PII status/timeline/items only (verify non-sequential order numbers).
   - `POST /api/v1/storefront/rollback`: republish `targetVersion` as `publishedVersion + 1`.
   - **AI Concierge:** switch guest chat to ephemeral `sessionId` (Redis/TTL); create `customers` row only on conversion/handoff.
3. **Dashboard Category Presets:** Ship `presets/product-presets.json` (`tech`, `fashion`, `jewelry`, `beauty`, `home`, `baby`, `general`) to pre-fill `options` + `details` form fields.

---

## Stage 2 — Engine Core Refactor (`storefront-engine`)

1. **Contracts & Validation (`types.ts`, `validation.ts`, `theme-registry.ts`):**
   - Expand `ThemeId = 'modern-care' | 'gadjet-store'`.
   - Bump `StorefrontConfig` to `schemaVersion: 2` with `migrateConfigV1ToV2()`, canonical `SectionKind`s, `videoUrl`, `productId`, `tokensByTheme`, and expanded `copy` keys.
   - Update `Product` with `options[]`, `variants[]`, `videoUrl`, `details`; update `CartLine` to store `variantId` + `optionsLabel`.
   - Enforce WCAG 4.5:1 contrast on both `light` and `dark` palettes in `assertSnapshot`.
2. **Shared Commerce & Theme Shell (`src/engine/ui/shared/`):**
   - Decouple `commerce.tsx` and `StorefrontPanels.tsx` from `.mc-*` → neutral `.sf-*` styled strictly via `--sf-*` CSS vars.
   - Delete hardcoded `WELCOME10`, free-shipping threshold, `popularSearches`, and baby-care empty states; wire to backend quote + `merchant.currency` (`Intl.NumberFormat`).
   - Add pre-paint theme script (`rooqx:theme:{storeId}`, default `system`).
   - Build shared `<StoreMedia />` (image + reduced-motion/saveData-aware video) and `<MobileBottomNav />` (5 labeled items, safe-area, auto-hide on checkout/keyboard).
   - Refactor `Storefront.tsx` into a thin dispatcher routing `plan.themeId` to `templates/modern-care` or `templates/gadjet-store`.

---

## Stage 3 — Fine-Tune `Modern-care` (Template #1)

1. Strip all hardcoded baby/nursery strings from `Storefront.tsx` & `ModernCareClient.tsx` (`Age Stage`, `GOTS Organic`, `$40/$65`, hardcoded category slug order/labels, `"Conscious Childhood Luxury"`, `"Maison"`, `"Families"`).
2. Wire BuyBox to dynamic `product.options` + `product.variants` (live price/stock/image).
3. Wire PDP accordions to generic `product.details` (`highlights`, grouped `attributes`, `sections` incl. tables, `faqs`); auto-hide empty blocks & Reviews.
4. Wire Shop page to server-side cursor pagination (infinite scroll + "Load more") and dynamic facets.
5. Add derived dark palette (`defaults.dark`) + mobile bottom nav integration.

---

## Stage 4 — 1:1 Port of `gadjet-store` (Template #2)

1. Configure Tailwind v4 in `storefront-engine` with `gs:` prefix, utilities-only, no global preflight, scoped `@source` to `src/engine/templates/gadjet-store/**`.
2. Port layout & sections 1:1 from `gadjet store/src/` to `src/engine/templates/gadjet-store/`:
   - Single-row navbar + light/dark toggle + mobile bottom nav.
   - Homepage sections mapped to canonical `SectionConfig[]`: split dark `Hero` (`<StoreMedia />`), bento `collections`, `featured` grid, 2-col `showcase` (`<StoreMedia />` + top 4 `attributes`), `new_arrivals` horizontal rail, `benefits` (4-col pillars, no 3D), `story`, `promo`.
   - PDP: image/video gallery (no 3D), dynamic `BuyBox` (no hardcoded `"Storage"` or `"$499"`), `ProductTabs` (Overview / Specifications / FAQ — empty tabs auto-hide).
   - Shop: `gadjet-store` card/grid + shared cursor infinite scroll & dynamic facets.
3. Connect cart/wishlist/search/account triggers to the shared engine drawers/pages (zero duplicate cart code).

---

## Stage 5 — Studio, Quality Gates & Verification

1. **Studio (`Studio.tsx`):**
   - Enable template switcher (`THEMES.length > 1`) preserving `tokensByTheme` + `homepage[]` + `copy`.
   - Add editable copy fields, hero/showcase `videoUrl` input, and version history + Rollback button.
2. **SEO, Analytics & Security:**
   - Per-tenant `<title>`, OpenGraph, canonical URLs, `Product` JSON-LD, `/sitemap.xml`, `/robots.txt`.
   - Consent-gated analytics/pixels (NDPR/GDPR) and per-template 404/error boundaries.
3. **Verification Checklist (Must Pass Before Ship):**
   - `pnpm typecheck`, `pnpm test`, `pnpm lint:security`, `pnpm build`.
   - Unit tests: v1→v2 migration, `tokensByTheme` zero-loss switching, `CartLine.variantId` checkout payload, dual-palette WCAG contrast, `<StoreMedia />` saveData/reduced-motion fallback.
   - **Visual Regression:** Playwright screenshot-diff at `1440px` and `390px` (light + dark) proving 1:1 fidelity for both `Modern-care` and `gadjet-store`.
   - **Mobile Check:** iOS Safari + Android Chrome bottom-nav / sticky-ATC / keyboard / AI Concierge clearance.
   - **Post-Port CSS Audit:** Measure `gadjet-store` gzipped CSS; schedule `modern-care` + shared core Tailwind migration before Template #3.
