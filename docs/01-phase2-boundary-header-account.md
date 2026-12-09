# Phase 2 — Core/Template Boundary, CSS, Header, Theme, Account

> Status: **Proposed — awaiting user confirmation on items marked ❓**
> Locked earlier: no GSAP/Three.js (images/video only) · 1:1 visual match · keep working engine code · template switching without data loss.

## 1. Core vs Template boundary
| Shared engine core (built once) | Template-owned |
| --- | --- |
| Cart state/drawer/page, checkout, confirmation, tracking, wishlist, search, policies, AI concierge, account panel/page, auth client | Header/footer **layout**, home sections, catalog cards/grid, PDP layout, about/contact |

Shared UI is styled only through semantic CSS vars (`--sf-bg/surface/ink/muted/border/accent/primary/radius/btn-radius/font-*`) mapped from `config.tokens`. Class prefix moves from `.mc-*` → neutral `.sf-*` for shared parts.

## 2. CSS strategy (Tailwind vs plain CSS) — UPDATED: ONE system, not two
User concern: two systems long-term = double maintenance. **Agreed: use one.** Recommendation: **Tailwind v4 everywhere**, one toolchain, one prefix per stylesheet (`sf:` shared core, `mc:` modern-care, `gs:` gadjet-store), utilities only, no global preflight, `@source` scoped per template. Rationale: every new template will come from Tailwind designs (both sources are Tailwind v4); the shared core stays themed via `--sf-*` vars. Cost: `modern-care.css` (622 lines) must be migrated; use the current plain-CSS render as the visual golden (screenshot diff) so 1:1 is proven. Sequence: gadjet-store ships on Tailwind first; modern-care + shared core migrate before template #3. Alternative (all plain CSS) rejected: forces hand-rewriting every future Tailwind design. ❓ final confirm.

(Superseded earlier text below kept for history.)
- Tailwind gives **no runtime perf win** over plain CSS: both ship static CSS. Real perf factors: CSS size per route, no unused CSS, no cross-template leakage.
- Risk in a multi-template engine: Tailwind **preflight** and unprefixed utilities are global → collisions between templates.
- **Decision (proposed):**
  - `modern-care`: keep scoped plain CSS (already done, working).
  - `gadjet-store`: Tailwind v4 **utilities only, no preflight, `gs` prefix**, plus a small reset scoped under `.tpl-gs`. Reason: its ~70 components are Tailwind class strings; 1:1 fidelity by copy is far lower risk than rewriting to hand CSS. Prefixed utilities cannot collide with modern-care.
  - Gate: after first port, measure CSS KB for both templates; if gadjet CSS > ~60 KB gz, revisit.
- ❓ Confirm.

## 3a. Mobile header + bottom nav (UPDATED)
- Desktop: full header (logo, nav, search, account, wishlist, cart, theme toggle).
- Mobile top bar kept minimal: logo, theme toggle, wishlist. **Bottom nav (5 max): Home · Categories (opens sheet) · Search · Cart (badge) · Account.**
- Rules: respect safe-area inset; add bottom padding to page/footer; hide on checkout and when keyboard is open; PDP sticky add-to-cart stacks above it (or replaces it on PDP); AI concierge floating button and toasts must clear it; cart/search/account open as sheets above it.
- **Currency:** always `merchant.currency` via `Intl.NumberFormat` (remove hardcoded `$`, `$40/$65` price buckets → derive from catalog range; cart uses merchant currency not `products[0]`).

## 3. Header contract (all templates)
Required: logo · primary nav (categories) · **search** · **account** · **wishlist** · **cart (live count)** · theme toggle · mobile menu.
Optional (config): announcement bar, currency display, contact link.
Removed/fixed: hardcoded `"Our Ethics"`, `"{currency} ($)"` (shows `$` for every currency), baby-specific category order/labels, `"Conscious Childhood Luxury"`.
Template owns layout only (modern-care 3-tier editorial, gadjet single-row). Cart opens the shared drawer.

## 4. Theme toggle
All templates: light / dark, **default = device setting** (`prefers-color-scheme`), persisted choice per tenant (`localStorage` key `rooqx:theme:{storeId}` = `light|dark|system`, default `system`), applied before paint (inline script on `<html data-theme>`, no flash). Merchant tokens define the light palette; dark palette derived per template (modern-care needs a new dark set — its first; ❓ approve derived dark values later in blueprint).
Contrast validation (`validation.ts`, 4.5:1) must run on **both** palettes.

## 5. Customer account — backend audit (facts)
- `customers` (drizzle `0009`, RLS by `tenant_id`): `id, tenant_id, phone_number NOT NULL, name, email (nullable, **not unique**), notes, last_customer_message_at, created/updated/deleted_at`. Unique only on `(tenant_id, phone_number)`. **WhatsApp-origin CRM record: no credentials, no verification flags, no addresses.**
- `users` + `auth_identities` + `refresh_tokens` = **seller/staff** auth (Argon2id, rotating refresh with `familyId`, `tokenVersion`, Google `oauth/exchange`, WhatsApp `otp/request|verify`). `auth_identities` unique on `(provider, identifier)` **globally** → unsuitable for shoppers who buy from many tenants.
- Public storefront API today: `by-host`, `:storeId/snapshot|products|products/:slug`, `POST :storeId/checkout`. **No customer auth, profile, address, or order-history endpoints.**
- `orders.customer_id` exists, so history can be derived once a shopper maps to a customer.

**Gaps vs a normal store:** no email uniqueness, `phone_number` mandatory (email-only signup impossible), no `email_verified_at`/`phone_verified_at`, no marketing consent, no addresses table, no shopper credential/session store, no first/last name split, no `last_login_at`.

## 6. Account design (proposed)
**Auth methods (shopper):** guest checkout always allowed (never force an account) → sign in with **email one-time code**, **WhatsApp OTP** (fits the platform and local market; reuses existing OTP service pattern), **Google**. Password optional later (adds reset/breach/verify burden; passkeys future). Offer "save my details / create account" **after** order confirmation.
**Do not reuse `users`**: separate shopper identity to avoid staff/shopper privilege mixing and global-unique clash.

**Proposed backend additions (for Blueprint):**
- `customers`: `+ first_name, last_name, email_verified_at, phone_verified_at, marketing_consent_at, last_login_at`; partial unique `(tenant_id, lower(email)) WHERE email IS NOT NULL AND deleted_at IS NULL`; decide `phone_number` nullable vs required at signup ❓.
- `customer_identities` (tenant_id, customer_id, provider, identifier, verified_at; unique `(tenant_id, provider, identifier)`).
- `customer_sessions` (rotating refresh, same pattern as `refresh_tokens`, **tenant-scoped**, httpOnly cookie via storefront BFF).
- `customer_addresses` (label, recipient, phone, line1/2, city, state, postal, country, is_default).
- Endpoints under `/api/v1/public/storefronts/:storeId/customer/*`: otp request/verify, oauth exchange, me, orders (+detail), addresses CRUD, logout, data export/delete. Auto-link WhatsApp customer by **verified** phone only.

**Account UI:**
- Panel (guest): sign in / continue with Google · email code · WhatsApp · "Track an order" (order no + email) · guest note "checking out never needs an account".
- Panel (signed in): greeting, Orders, Wishlist, Addresses, Profile, Sign out.
- `/account` page tabs: **Orders** (thumbs, number, date, total, status badge, timeline, reorder) · **Addresses** (multiple, default, inline edit) · **Profile** (name, email, phone, marketing consent, delete account/export for NDPR/GDPR) · **Wishlist** (synced from local on login).
- Out of scope now: saved cards (gateway-hosted), loyalty, reviews, returns portal.
- Wishlist/cart stay local-first; merge into account on sign-in.

## 7. Open decisions ❓
1. Tailwind v4 prefixed for gadjet-store only (proposed).
2. Shopper auth set: email code + WhatsApp OTP + Google, no password v1.
3. `phone_number` nullable vs mandatory at signup.
4. Dark palette for modern-care: derive automatically then review.
