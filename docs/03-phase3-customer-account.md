# Phase 3: Customer Account, Identity & Session Isolation

> **Status:** LOCKED (Phase 3 complete)
> **Scope note:** Designed now for clean long-term architecture; backend implementation ships when customer accounts are enabled.

---

## 1. Complete Audit of Customer Creation Paths (Backend)

Every place `customers` is created or queried in `rooqx_seller_service_backend`:

| Source | Identifier Available | Current Assumption |
| :--- | :--- | :--- |
| WhatsApp Inbound (`whatsapp-inbound.service.ts`) | `phoneNumber` | `phone_number NOT NULL` |
| WhatsApp Templates (`whatsapp-templates.service.ts`) | `phoneNumber` | `phone_number NOT NULL` |
| AI Agent Session (`ai-customer-session.service.ts`) | `phoneNumber` | `phone_number NOT NULL` |
| Appointments (`appointments.service.ts`) | `phoneNumber` | `phone_number NOT NULL` |
| Seller CRM Dashboard (`customers.service.ts`) | `phoneNumber` (optional `name`, `email`) | Falls back `name \|\| phoneNumber` |
| Storefront Guest Checkout (`storefront.service.ts`) | `email` + `phone` + `name` | Creates/attaches customer |
| **NEW: Storefront Web Signup / Google OAuth** | `email` (no phone yet) | **Blocked if `phone_number` stays `NOT NULL`** |

### Schema Evolution (Zero Tech Debt)
- Make `customers.phone_number` **nullable**, guarded by a DB check constraint:
  `CHECK (phone_number IS NOT NULL OR email IS NOT NULL)`
- Add columns to `customers`: `email_verified_at`, `phone_verified_at`, `marketing_consent_at`, `last_login_at`, `token_version int NOT NULL DEFAULT 1` (keep existing `customers.name` as the single full-name field).
- Partial unique indexes (both scoped to `tenant_id` and `deleted_at IS NULL`):
  - `uq_customers_tenant_phone` (`WHERE phone_number IS NOT NULL`)
  - `uq_customers_tenant_email` on `(tenant_id, lower(email))` (`WHERE email IS NOT NULL`)
- Safe CRM fallback: `displayName = customer.name || customer.phoneNumber || customer.email`.
- WhatsApp/Appointments keep requiring a phone number at their own service boundary.

### Deduplication & Safe Merge Rules
1. **Guest checkout:** Look up by `(tenant_id, lower(email))` first, then `(tenant_id, phone_number)`. Attach order without overwriting existing verified contact info (only fill blank fields). No password or login created.
2. **Email/Password signup or Google login:** Only claims an existing guest `customers` row on **verified email** match — exposing prior guest orders safely.
3. **WhatsApp phone vs. Web email mismatch:** **Never auto-merge on unverified phone.** Keep separate rows until the customer verifies the phone or the seller explicitly merges in CRM. Prevents account takeover via spoofed phone at checkout.

---

## 2. Session Isolation Architecture (Seller vs. Storefront Customer)

Complete separation between Rooqx platform `users` (sellers/staff) and storefront `customers` (shoppers):

| Layer | Rooqx Seller (`users`) | Storefront Shopper (`customers`) |
| :--- | :--- | :--- |
| **DB Tables** | `users`, `auth_identities`, `refresh_tokens` | `customers`, `customer_identities`, `customer_sessions`, `customer_addresses` |
| **JWT Signing Secret** | `JWT_SECRET` | Dedicated `CUSTOMER_JWT_SECRET` |
| **JWT Claims** | `aud: 'rooqx-seller'` | `aud: 'storefront-customer'`, `sub: customerId`, `tid: tenantId`, `tv: tokenVersion` |
| **NestJS Guard** | `JwtAuthGuard` (rejects `storefront-customer`) | `StorefrontCustomerGuard` (verifies `aud` + `token.tid === routeStoreId`) |
| **Cookies** | Dashboard auth cookies | Host-only `__Host-rqx_cust_at` (15m) + `__Host-rqx_cust_rt` (30d, rotating `familyId`) |
| **Cookie Scope** | Dashboard domain | **Host-only** (no `Domain=` attribute) — works identically on `brand.rooqx.com` AND `shop.brand.com` with zero cross-tenant bleed |
- **Unified across goods & services:** The exact same `storefront-customer` session serves both product buyers and service clients (both are `customers` scoped by `tenant_id`). `/account` tabs adapt via `tenant_modules` (Orders for goods, Bookings/Appointments for services, or both) — no second auth system.
- **Custom domain cookies:** Host-only cookies (no `Domain=` attribute) require zero per-domain configuration. Connecting a new custom domain works immediately once HTTPS is live (shoppers on an old subdomain simply sign in once on the new domain).

### AI Concierge Guest Sessions (No CRM Pollution)
- Anonymous concierge chats must **not** create `customers` rows.
- Use an ephemeral `sessionId` (browser `sessionStorage` + backend Redis/TTL cache, e.g. 24h).
- Only create/attach a `customers` row at a real conversion point: checkout/booking (email/phone provided), explicit human handoff/callback with contact info, or an already signed-in customer session.

---

## 3. Auth Flows & Security Controls

### Guest Order Tracking
- `orders` already has `uq_orders_tenant_order_number` on `(tenant_id, order_number)`.
- Public tracking by `orderNumber` alone is allowed **only** if:
  1. `orderNumber` is high-entropy / non-sequential (e.g. `RQX-8F4K2M9A`), not `ORD-0001`.
  2. Response returns **non-PII status only** (order status, timeline milestones, item names/quantities, carrier/ETA) — never buyer name, address, phone, or email.
- Rate-limited per IP + store.

### Email + Password Signup & Security
- **Email verification:** Required only on **signup** (before unlocking claimed order history) and **forgot-password** (one-time expiring link/code).
- **Password policy:** Min 6 chars, Argon2id hashing, per-IP + per-email rate limiting. No over-engineering for v1.
- **Rate limits & lockout:** Per-IP + per-email throttling on signup, login, forgot-password, and verification resend; generic error messages ("Invalid email or password" / "If an account exists, we sent a link") to prevent email enumeration.
- **Bot protection:** Invisible Turnstile / hCaptcha challenge on signup, forgot-password, and high-rate login attempts.

### Google OAuth on Custom Domains (Reusing Existing Google Credentials)
- Reuse the existing Google OAuth Client ID/Secret and `OAuthVerifierService`.
- Because Google requires pre-registered redirect URIs, route all storefronts through **one central callback**: `https://auth.rooqx.com/api/auth/google/callback`.
- Flow:
  1. Shopper clicks "Continue with Google" on `shop.brandA.com`.
  2. Redirects to `auth.rooqx.com` with HMAC-signed `state` (`storeId`, `returnOrigin` validated against `storefront_domains`, nonce).
  3. Google returns to `auth.rooqx.com` → verifies ID token & `email_verified` → mints a **single-use 30s handoff code**.
  4. Redirects to `https://shop.brandA.com/api/auth/callback?code=...`.
  5. Storefront Next.js BFF exchanges code server-to-server for host-only `httpOnly` customer cookies.

---

## 4. Data Export & Account Deletion (NDPR / GDPR)

- **Data Export ("Download my data"):** Authenticated shopper downloads a JSON summary of their profile, saved addresses, and order history for that store.
- **Delete Account:** Soft-deletes & anonymizes PII (`name`, `email`, `phone_number`, `addresses`), deletes `customer_identities`, revokes all `customer_sessions`, while preserving anonymized order totals/line items for merchant accounting/tax compliance.
- Schema supports both from day one; UI buttons can ship with `/account` Profile tab.
