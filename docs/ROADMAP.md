# Roadmap & Open Topics (living doc)

| Phase | Topic | Status |
| --- | --- | --- |
| 1 | Codebase audit | Done → `00-phase1-audit.md` |
| 2 | Core/template boundary, CSS, header, theme | Done → `01-...`, decisions in `02-decisions-log.md` |
| 3 | **Customer account & storefront auth (full topic)** | Done → `03-phase3-customer-account.md` |
| 4 | Vertical-agnostic PDP, variants, catalog attributes/filters | Done → `04-phase4-pdp-catalog.md` (reviews deferred to v2) |
| 5 | Snapshot schema, template switching, Studio, media (image/video) | Done → `05-phase5-snapshot-studio-switching.md` |
| 6 | RFCs, ADRs, Technical Blueprint (concise) | Done → `RFC-001`, `RFC-002`, `ADRs.md`, `TECHNICAL-BLUEPRINT.md` |

## Cross-cutting topics to place (found in Phase 2 review)
**Auth/security (Phase 3):** cookie/session model on custom domains (httpOnly cookies via Next BFF, CSRF, no tokens in localStorage) · OAuth on custom domains (Google needs registered redirect URIs → central auth domain + one-time-code handoff) · OTP abuse/cost (WhatsApp OTP costs money: per phone/IP/tenant rate limits, caps, who pays) · signup bot protection · account-linking rules · email verification gating · pre-hijack protection.
**Commerce (Phase 3–4):** server-side cart/abandoned cart via existing `draft_orders` · price/stock revalidation at checkout · hosted payment + webhook verification (checkout hardcodes `pod`) · shipping zones/tax quotes · promo codes (demo `WELCOME10` hardcoded) · free-shipping threshold hardcoded in `cart-offers.ts` · variant fix (`CartLine` lacks `variantId`).
**Catalog/Search (Phase 4):** pagination, facet filters from product attributes, search at scale, reviews source, back-in-stock.
**Content/Studio (Phase 5):** hardcoded copy → merchant-editable or i18n dictionary · template switch field mapping · publish versioning/rollback · hero **video** (muted, poster, no autoplay on reduced-motion/data-saver).
**Platform quality (Phase 6):** SEO per tenant (metadata, Product JSON-LD, sitemap/robots, canonicals on custom domains) · analytics/pixels + cookie consent (NDPR/GDPR) · accessibility (focus traps, reduced motion, dual-theme contrast) · performance budgets · **visual-regression (screenshot diff) to prove 1:1** · observability and rate limiting · per-template 404/error pages · transactional notifications (email/WhatsApp).
