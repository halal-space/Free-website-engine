# Architecture Decision Records (ADRs) — Storefront Engine

Concise record of locked architectural trade-offs across Phases 1–5.

---

### ADR-001: Single CSS System — Prefixed Tailwind v4 Everywhere
- **Decision:** Use Tailwind v4 across shared core (`sf:`), `modern-care` (`mc:`), and `gadjet-store` (`gs:`), utilities-only, no global preflight, `@source`-scoped per template. Ship `gadjet-store` first; migrate `modern-care` + shared core before Template #3.
- **Why:** Maintaining two CSS systems doubles effort; both source templates (and future designs) are Tailwind v4, preserving 1:1 fidelity without hand-rewriting classes. Prefixing eliminates cross-template collisions.
- **Verification:** Playwright screenshot diff against current `modern-care` render and source templates; CSS size budget check (<60 KB gz/template).

### ADR-002: Drop GSAP & Three.js (Images & Video Only)
- **Decision:** Remove all Three.js, `@react-three/*`, and GSAP dependencies when porting `gadjet-store`. Replace the 4 3D slots with `<StoreMedia />` (image + optional video) in the exact 1:1 frames; use lightweight CSS transitions.
- **Why:** Merchants upload photos/videos, not `.glb` 3D models. Dropping Three.js/GSAP cuts hundreds of KB of client JS and eliminates WebGL/mobile jank.

### ADR-003: Mobile Bottom Nav + Minimal Top Bar
- **Decision:** Desktop keeps full header; mobile uses minimal top bar (Logo, Theme, Wishlist, tertiary menu) + 5-item labeled bottom nav (`Home`, `Categories`, `Search`, `Cart` with badge, `Account`). No Search/Cart duplication in top bar.
- **Why:** Prevents header crowding on mobile while keeping core shopping paths in thumb reach. Safe-area/keyboard/checkout hide rules avoid browser chrome clashes.

### ADR-004: Dual-Theme (Light/Dark) Defaulting to Device Setting
- **Decision:** Every template supports light/dark/system, defaulting to `system`, saved per store in `localStorage` (`rooqx:theme:{storeId}`), applied pre-paint. WCAG 4.5:1 enforced on both palettes.
- **Why:** Matches user OS preference with zero theme flash and guarantees accessibility in both modes.

### ADR-005: Separate Storefront Customer Sessions (Unified Across Goods & Services)
- **Decision:** Isolate storefront shoppers from Rooqx staff via separate tables (`customer_identities`, `customer_sessions`, `customer_addresses`), dedicated `CUSTOMER_JWT_SECRET`, `aud: 'storefront-customer'`, `tid` guard check, and host-only `httpOnly` cookies. Use this single shopper session for both product sellers and service providers.
- **Why:** Prevents privilege escalation and global-unique email clashes across tenants, works automatically on custom domains with zero config, and avoids over-engineering a third auth system for service clients.

### ADR-006: Nullable `customers.phone_number` & Verified-Email Claim Rule
- **Decision:** Make `customers.phone_number` nullable with `CHECK (phone_number IS NOT NULL OR email IS NOT NULL)` and partial unique indexes on both phone and `lower(email)` per tenant. Claim guest rows only on verified email; never auto-merge on unverified phone. Anonymous AI Concierge uses ephemeral `sessionId` (no `customers` row).
- **Why:** Enables email/Google web signups without breaking WhatsApp/Appointment flows, prevents account takeover via spoofed checkout phones, and keeps merchant CRM free of anonymous chat noise.

### ADR-007: Central Google OAuth Callback for Custom Domains (No WhatsApp OTP)
- **Decision:** Reuse existing Google OAuth credentials via one central callback (`auth.rooqx.com`) + signed `state` + 30s single-use handoff code to the merchant domain. Drop WhatsApp OTP for storefront login.
- **Why:** Google OAuth cannot register arbitrary merchant custom domains dynamically; WhatsApp OTP adds per-message cost and abuse surface.

### ADR-008: Generic `products.details` JSONB + Static JSON Category Presets (Reviews Deferred)
- **Decision:** Store grouped specs, highlights, rich sections (markdown-lite + tables), and FAQs in one Zod-validated `products.details` JSONB column, assisted by static JSON category presets in the seller dashboard. Defer `product_reviews` to v2.
- **Why:** Supports tech, fashion, jewelry, beauty, and general stores on any template without per-vertical schema bloat or extra moderation scope in v1.

### ADR-009: Zero-Loss Template Switching & Append-Only Publish History
- **Decision:** Canonical `SectionKind`s + `tokensByTheme` preserve all content and per-theme styling across template switches. Store publish snapshots in append-only `storefront_config_versions`; rollback republishes a prior snapshot as a new version.
- **Why:** Lets merchants freely try templates and undo mistakes without losing copy, imagery, or audit history.
