# RFC-002: Vertical-Agnostic Catalog, PDP, Commerce & Storefront Customer Auth

- **Status:** Accepted
- **Scope:** `rooqx_seller_service_backend` (NestJS + Drizzle/Postgres) & `storefront-engine`

---

## 1. Vertical-Agnostic Product & PDP Model

### A. Variants (Reuse Existing Backend Tables)
Expose existing `product_options`, `product_option_values`, `variants` (`id`, `sku`, `sellingPriceMinor`, `discountPercentage`, `stockQuantity`, `lowStockThreshold`, `imageUrl`), `variant_option_values`, and `products.video_url` directly to the storefront:
- Storefront renders option selectors dynamically using `option.name` (`Storage`, `Size`, `Metal`, `Volume`, `Color`) — swatches if `swatchHex` exists (or name is Color/Finish), pills otherwise.
- Stock status comes from real `stockQuantity` vs `lowStockThreshold`.
- **Cart Fix:** `CartLine = { productId, variantId, quantity, optionsLabel? }`. Checkout submits the selected `variantId` (fixing the current `defaultVariantId` bug).

### B. Structured Product Details + Category Presets
Add two columns to `products`: `product_type text` and `details jsonb` (strictly Zod-validated with item/length caps):
```ts
interface ProductDetails {
  highlights?: string[];                                                        // max 8
  attributes?: { key: string; label: string; value: string; group?: string; filterable?: boolean }[]; // max 60
  sections?: { title: string; body?: string; items?: string[]; table?: { head: string[]; rows: string[][] } }[]; // max 10 (sanitized markdown-lite, no raw HTML)
  faqs?: { q: string; a: string }[];                                           // max 12
}
```
- **Templates adapt cleanly without vertical hardcoding:**
  - `Modern-care` renders `details` as editorial accordions; `gadjet-store` renders Overview / Specifications / FAQ tabs. Empty blocks/tabs auto-hide.
- **Category Presets (static versioned JSON in v1):** Seller dashboard pre-populates relevant fields & suggested options when creating a product (`tech.*`, `fashion.clothing|shoes|bags|jewelry`, `beauty.*`, `home.*`, `baby.*`, `general`). Storefront never branches on preset names.
- **Reviews:** Deferred to v2. Both templates auto-hide Reviews when empty.

---

## 2. Server-Side Catalog, Search & Infinite Scroll
- Endpoint: `GET /api/v1/public/storefronts/:storeId/products?cursor&q&category&sort&price_min&price_max&in_stock&on_sale&opt[...]`
- **Keyset cursor pagination** on stable `(sortValue, id)` powering infinite scroll (`IntersectionObserver`) with a visible **"Load more"** fallback, URL-synced filters/sort, scroll/cursor restoration on back, and reachable footer.
- **Dynamic Facets:** Category, catalog-derived price range (in `merchant.currency`), availability, on-sale, plus top `product_options` and `filterable: true` attributes. Delete hardcoded Age/GOTS/$ filters.

---

## 3. Commerce Integration (Zero Hardcoded Demo Rules)
- **Payments:** Driven by tenant payment config (hosted gateway / pay-on-delivery / WhatsApp). Pay-on-delivery stays `payment_status = 'unpaid'` until seller marks paid. Online payments confirm only via verified webhook.
- **Pricing, Shipping, Tax & Promos:** Computed via backend quote endpoint using seller/service-provider presets. Delete hardcoded `WELCOME10` and free-shipping threshold constants from `cart-offers.ts`.
- **Server-Side Cart:** Backed by existing `draft_orders` / `draft_order_items` for signed-in customers (local-first merge on login).

---

## 4. Storefront Customer Identity & Session Isolation (Designed Now, Built Later)

### A. Unified Customer Table Evolution (`customers`)
Make `customers.phone_number` **nullable** with `CHECK (phone_number IS NOT NULL OR email IS NOT NULL)`.
- Add columns: `email_verified_at`, `phone_verified_at`, `marketing_consent_at`, `last_login_at`, `token_version int DEFAULT 1` (keep existing `customers.name` as the single full-name field).
- Partial unique indexes (both `WHERE deleted_at IS NULL`): `(tenant_id, phone_number)` when not null; `(tenant_id, lower(email))` when not null.
- CRM fallback: `name || phoneNumber || email`. WhatsApp/Appointments keep requiring phone at their service boundary.

### B. Safe Creation, Claim & Concierge Rules
- **Guest Checkout:** Never requires sign-in or OTP. Looks up `(tenant_id, lower(email))` then `(tenant_id, phone_number)`, attaching order without overwriting verified fields.
- **Account Claim:** Signup (email + password, min 6 chars, Argon2id) requires **email verification** (signup & forgot-password only). Verified email claims matching guest customer row and unlocks order history. **Never auto-merge on unverified phone.**
- **Google OAuth:** Reuses existing Google OAuth client & `OAuthVerifierService` via one central callback (`https://auth.rooqx.com/api/auth/google/callback`) + HMAC-signed `state` (`storeId`, verified `returnOrigin`) + 30s single-use handoff code back to the merchant domain. **No WhatsApp OTP.**
- **AI Concierge Guests:** Anonymous chat uses an ephemeral `sessionId` (`sessionStorage` + backend Redis/TTL) — **zero `customers` rows created** until checkout/booking or explicit handoff with contact details.
- **Guest Order Tracking:** Uses existing `uq_orders_tenant_order_number`. Requires non-sequential high-entropy order numbers and returns **non-PII status/timeline/items only**.

### C. Strict Session Isolation (Works for Both Sellers & Service Providers)
- **Separate tables:** `customer_identities`, `customer_sessions`, `customer_addresses` (never share `users`/`refresh_tokens` with Rooqx staff).
- **Separate JWT:** Dedicated `CUSTOMER_JWT_SECRET`, `aud: 'storefront-customer'`, `tid: tenantId`, `tv: tokenVersion`. `StorefrontCustomerGuard` checks `aud` + `tid === routeStoreId`; seller `JwtAuthGuard` rejects `storefront-customer`.
- **Host-only `httpOnly` cookies:** `__Host-rqx_cust_at` (15m) + `__Host-rqx_cust_rt` (30d rotating `familyId`), `Secure; SameSite=Lax; Path=/`, **no `Domain=` attribute** → zero cross-tenant bleed, zero friction on new custom domains.
- **Unified goods + services:** Same session powers `/account` for both sellers (Orders, Addresses, Wishlist, Profile) and service providers (Bookings/Appointments, Profile) via `tenant_modules`.
- **Privacy (NDPR/GDPR):** Profile includes JSON Data Export and Account Deletion (soft-delete + PII anonymization while preserving anonymized order records).
