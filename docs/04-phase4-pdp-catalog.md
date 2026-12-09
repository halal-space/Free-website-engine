# Phase 4: Product Page (PDP), Variants, Category Presets, Reviews, Catalog Filters

> PDP = Product Detail Page (single product). PLP = Product Listing Page (shop/collection grid).
> Status: **LOCKED (Phase 4 complete)**. Reviews deferred to v2; static JSON presets in v1.

## 1. Variants (backend already supports it — no reinvention)
Use existing `product_options`, `product_option_values`, `variants` (price, stock, low-stock threshold, image), `variant_option_values`, `products.video_url`.
- Storefront reads `options[]` + `variants[]`; labels come from the seller's option names (Storage, Size, Metal, Volume…). Option named Color/Finish (or with `swatchHex`) renders swatches; others render pills.
- `CartLine = { productId, variantId, quantity }` (+ display label snapshot). Fixes current bug: checkout sends `product.defaultVariantId` instead of the chosen variant.
- Stock text from real `stockQuantity` vs `lowStockThreshold`.

## 2. Product details: structured, preset-driven, vertical-agnostic
**Problem:** tech needs grouped specs; fashion needs size guide/fabric/care; others need rich descriptions. Hardcoding fields per vertical does not scale.
**Design:** one generic shape on the product + **category presets** that make it easy for sellers to fill.

`products.details` (JSONB, strict Zod, size/item caps) and `products.product_type` (text, preset key):
```
details: {
  highlights?: string[]                       // ≤8
  attributes?: { key, label, value, group?, filterable? }[]   // ≤60; groups = "Display", "Performance", "Material"…
  sections?: { title, body?: markdown-lite, items?: string[], table?: {head:string[], rows:string[][]} }[]  // ≤10; e.g. In the box, Size guide, Ingredients, Care, Warranty
  faqs?: { q, a }[]                           // ≤12
}
```
- **Rich description:** `description` stays plain text; long-form goes in `sections` with a sanitized markdown subset (bold, lists, links, tables). No raw HTML.
- **Specs** = `attributes` grouped by `group` (tech spec table, jewelry carat/metal, apparel fabric/fit). **Size guide** = a `sections` entry with a `table`.
- `filterable: true` attributes become catalog facets (e.g. RAM, Brand) — flat key/value, no duplicate structure.
- Empty parts auto-hide. Templates only choose layout: modern-care → accordions; gadjet-store → Overview / Specifications / Reviews / FAQ tabs (tab hidden if empty).

**Presets (v1 = versioned JSON shipped with backend, used by the dashboard product form; storefront never needs to know the preset):**
| Pack | Types | Pre-filled attributes / sections / suggested options |
| --- | --- | --- |
| Tech | phones, laptops/computers, audio, wearables, accessories (power banks, cables), gaming, smart home | Display, Chip/CPU, RAM, Storage, Battery, Camera, OS, Connectivity, Ports, Warranty; In the box; options Storage/Color |
| Fashion | clothing, shoes, bags, accessories/jewelry | Material, Fit, Care, Origin; Size guide table; options Size/Color (Metal/Ring size for jewelry) |
| Beauty & skincare | skincare, makeup, fragrance | Key ingredients, Skin type, Volume, Usage; Ingredients section; option Volume/Shade |
| Home & living | furniture, decor, kitchen | Dimensions, Material, Weight, Assembly; Care |
| Baby & kids | essentials, clothing, toys | Age range, Material, Safety certifications; Care |
| General | anything else | Highlights, free-form attributes/sections |
Upgrade path: move presets/attribute definitions into tenant-editable tables only when sellers need custom definitions (shortcut: static JSON, upgrade when requested).

## 3. Reviews — DEFERRED (v2)
Dropped from v1 (Ponytail: avoid extra table/moderation scope before launch). Both templates auto-hide the Reviews section/tab when `reviews` is empty. Future v2 design: `product_reviews` table scoped by `tenant_id` with verified-buyer gating and denormalized `rating_avg`/`rating_count`.

## 4. Catalog (PLP) filters & pagination
- Universal: category, price range (from catalog min/max in `merchant.currency`), in-stock, on-sale, sort (featured/newest/price/rating).
- Dynamic facets: product **options** (Size, Color, Storage…) and `filterable` attributes present in the catalog. No hardcoded Age/GOTS/$ buckets.
- API: `GET /api/v1/public/storefronts/:storeId/products?cursor&category&q&sort&price_min&price_max&in_stock&opt[...]` keyset cursor `(sortValue, id)`; URL-synced filters; infinite scroll with visible "Load more" fallback; facets endpoint returns counts.

## Open ❓
1. Reviews: verified buyers only (recommended) vs any signed-in customer.
2. Confirm presets as static JSON in v1.
