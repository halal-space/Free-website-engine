# RFC-001: Multi-Template Storefront Architecture & Fine-Tuning

- **Status:** Accepted
- **Scope:** `storefront-engine` (Next.js 16 / React 19), `Modern-care` (Template #1), `gadjet-store` (Template #2), Studio
- **Principles:** Reuse working engine core; 1:1 visual match (no redesign); zero GSAP / Three.js; zero data loss on template switch; Ponytail minimal diff.

---

## 1. Problem
`storefront-engine` currently hardcodes a single template (`modern-care`), mixes shared commerce UI (Cart, Checkout, Wishlist, Search) with `.mc-*` CSS classes, and leaks baby/nursery domain copy into engine code. Adding `gadjet-store` (and future templates #3+) requires a clean boundary between **shared commerce**, **template presentation**, and **vertical product data**.

---

## 2. Core vs. Template Boundary

| Layer | Owns | Styling Contract |
| :--- | :--- | :--- |
| **Shared Engine Core** (`src/engine/core/`, `src/engine/ui/shared/`) | Cart state/drawer/page, Checkout, Confirmation, Tracking, Wishlist state/drawer/page, Search modal/page, Policy pages, Account panel/page, AI Concierge, Mobile bottom nav, `<StoreMedia />` | Semantic CSS vars (`--sf-bg`, `--sf-surface`, `--sf-soft`, `--sf-ink`, `--sf-muted`, `--sf-border`, `--sf-accent`, `--sf-primary`, `--sf-radius`, `--sf-btn-radius`, `--sf-font-display`, `--sf-font-body`) mapped from `config.tokens`. Prefix: `sf:`. |
| **Template Module** (`src/engine/templates/<themeId>/`) | Header/Navbar layout, Footer, Homepage sections, Shop/Catalog card & grid layout, PDP layout, About, Contact, 404 | Scoped prefixed Tailwind v4 utilities (`mc:` for `modern-care`, `gs:` for `gadjet-store`), utilities-only, no global preflight, `@source` scoped to template dir. |

`Storefront.tsx` becomes a thin dispatcher: injects `--sf-*` CSS variables + anti-flash theme script (`<html data-theme>`), renders shared overlays/bottom-nav/concierge, and loads only the active `plan.themeId` template module.

---

## 3. CSS & Dual-Theme System
- **Single CSS System:** Tailwind v4 across shared core and all templates. No global preflight (each template scopes its own minimal reset under `.tpl-<id>`).
- **Migration Sequence:** `gadjet-store` ships on `gs:` Tailwind first; `modern-care` (`modern-care.css`, 622 lines) + shared core migrate to `mc:` / `sf:` before Template #3, verified via Playwright screenshot diff.
- **Light / Dark Mode (All Templates):**
  - Default = `system` (`prefers-color-scheme`), user toggle persisted in `localStorage` under `rooqx:theme:{storeId}` (`light | dark | system`).
  - Applied pre-paint via inline script on `<html data-theme>` (zero flash).
  - Each `ThemeManifest` defines `defaults.light` and `defaults.dark`. `validation.ts` enforces WCAG 4.5:1 contrast on **both** palettes.

---

## 4. Header, Mobile Bottom Nav & Currency
- **Desktop Header (per template layout):** Logo, category nav, Search, Account, Wishlist, Cart (live count), Theme toggle. Optional via config: announcement bar, store currency badge, contact link.
- **Mobile Layout (all templates):**
  - **Minimal Top Bar:** Logo, Theme toggle, Wishlist, optional hamburger for tertiary links only (About, Contact, Policies). Smart-sticky (hides on scroll down, shows on scroll up). **Never duplicate Search or Cart in the top bar.**
  - **Bottom Nav (5 labeled items, min 44×44px targets):** `Home` · `Categories` (opens sheet) · `Search` · `Cart` (live badge) · `Account`.
  - **Collision Rules:** `env(safe-area-inset-bottom)` + `dvh` safe sizing; bottom page padding; auto-hide on Checkout and when virtual keyboard is open; PDP sticky Add-to-Cart stacks above (or replaces) nav; AI Concierge FAB & toasts clear nav height. Test on iOS Safari + Android Chrome.
- **Currency:** Always format with `merchant.currency` via `Intl.NumberFormat`. Delete all hardcoded `$` strings and USD price buckets.

---

## 5. Zero-Loss Template Switching & `StorefrontConfig` v2
- **Automatic v1 → v2 upgrader** in `validation.ts` preserves existing published stores.
- **Canonical `SectionKind`s** (both templates map from the same `config.homepage[]`; switching templates never deletes sections or copy):
  `hero`, `collections`, `featured`, `new_arrivals`, `showcase`, `editorial`, `benefits`, `story`, `promo`, `newsletter`, `announcement`.
- **Per-Theme Token Preservation:** `tokensByTheme?: Partial<Record<ThemeId, DesignTokens>>` keeps merchant customizations when switching A → B → A, seeding new templates from `brandKit` primary/accent.
- **Editable Copy Dictionary (`config.copy`):** Every eyebrow, heading, kicker, empty state, and trust point reads from `config.copy` with neutral vertical-agnostic fallbacks (zero baby/gadget strings in code).
- **Publish Versioning & Rollback:** Append-only `storefront_config_versions (tenant_id, version, theme_id, config_snapshot, published_by_user_id, created_at)` table with RLS. Rollback republishes a prior snapshot as `latest + 1`.

---

## 6. Media & 1:1 `gadjet-store` Porting Rules
- **Drop GSAP & Three.js completely.** Replace the 4 3D slots in `gadjet store` with `<StoreMedia />` (image + optional video) inside the exact 1:1 grid frames:
  - `Hero3DStage` → right-column hero media (`1.1fr / 0.9fr`).
  - `AudioShowcase3D` → left-column flagship showcase media.
  - `ExplodedEngineering3D` → omitted (or optional banner media); keep 4-column pillars grid.
  - `ProductViewer3D` → image/video gallery only.
  - GSAP tilt/reveal → lightweight CSS transitions respecting `tokens.motion`.
- **`<StoreMedia />` Video Rules:** `image` is always required (fallback + `<video poster>`). Video autoplays muted/looped **only** when `tokens.motion !== 'none'`, `prefers-reduced-motion: no-preference`, and `navigator.connection?.saveData !== true`; otherwise renders `<StoreImage />` with zero video download.
- **1:1 Proof:** Playwright screenshot-diff suite (1440px desktop + 390px mobile, light + dark) against golden captures of both source templates.
