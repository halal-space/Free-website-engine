# Phase 2 close-out & Phase 3 inputs — Decisions Log

## Locked
| # | Decision |
| --- | --- |
| D1 | **Tailwind v4 is the single CSS system.** Prefix per stylesheet: `sf:` shared core, `mc:` modern-care, `gs:` gadjet-store; utilities only, no global preflight, `@source` scoped per template. gadjet-store ships first; modern-care + core migrate before template #3, verified by screenshot diff. |
| D2 | Mobile: top bar (logo, theme toggle, wishlist; hamburger only for tertiary links: about, contact, policies) + **bottom nav, labeled, 5 max: Home · Categories · Search · Cart(badge) · Account**. Do not duplicate search/cart in top bar. Hide on checkout & when keyboard open; active state visible; 44×44 hit areas; `env(safe-area-inset-bottom)`; smart-sticky top bar (hide on scroll down, show on scroll up); PDP sticky add-to-cart stacks above nav. Risk noted: mobile-browser chrome overlap → use `dvh`/safe-area, test iOS Safari + Chrome Android. |
| D3 | Currency = `merchant.currency` everywhere (Intl). Price filter ranges derived from catalog. |
| D4 | Theme: light/dark/system, default system, `localStorage rooqx:theme:{storeId}`. |
| D5 | Payments: methods come from **tenant payment config** (online gateway / pay-on-delivery / WhatsApp). Pay-on-delivery orders stay `unpaid` until the seller marks paid. No hardcoded `pod`. |
| D6 | Shipping, tax, promo codes, free-shipping threshold come from **seller/service-provider presets** via a backend quote endpoint; delete client-side constants (`WELCOME10`, threshold). |
| D7 | Catalog: **cursor (keyset) pagination + infinite scroll**; search/filter/sort server-side and properly wired; facets from product attributes. Rules: filters+sort in URL, stable sort key `(sortValue, id)`, auto-load via IntersectionObserver **with a visible "Load more" fallback**, scroll/cursor restoration on back, footer stays reachable. |
| D8 | Studio: all hardcoded text becomes editable `copy` keys with per-template defaults; publish creates immutable versions; **rollback = republish a prior version**. |
| D9 | Hero media = image or video (muted, poster, no autoplay under reduced-motion/data-saver). No GSAP/Three.js. SEO, tracking/consent, a11y, perf budgets and screenshot-diff (1:1) are in scope. |

## Shopper identity model (agreed shape; deep dive = Phase 3)
- **Guest checkout:** no sign-in, no OTP. Email (+name/phone/address) is saved on a `customers` row as a **guest customer** (no credentials). Confirmation by email.
- **Account:** signup = email + password → **email verification required** (signup and forgot-password only). On verify, existing guest record with the same email is **claimed**, exposing order history (safe: ownership proven). Order history, addresses, profile **require sign-in**.
- **Google login** accepted (email verified by Google; same claim rule). **WhatsApp OTP rejected.**
- **Isolation:** separate storefront-customer sessions: own JWT audience (`storefront-customer`) + signing key, own tables, host-only httpOnly cookie, tenant claim, guards reject cross-audience tokens. Never share `users`/`refresh_tokens` with sellers. (Implementation later; designed now.)

## Open for Phase 3
1. Guest order tracking: order no + email vs unguessable link token in the email.
2. Phone: optional field on `customers` (since WhatsApp customers keep it) — confirm nullable.
3. Merge rule when a WhatsApp customer and web guest share a phone but different emails.
4. Password policy, rate limits, lockout, bot protection on signup/forgot.
5. Google OAuth on custom domains: central auth domain + one-time-code handoff (confirm infra ownership).
6. Cookie/domain strategy (custom domains vs `*.rooqx` subdomains), CSRF.
7. Data rights: export/delete flows.
