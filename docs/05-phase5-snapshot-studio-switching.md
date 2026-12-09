# Phase 5: Snapshot Schema, Zero-Loss Template Switching, Studio & Media

> **Status:** LOCKED (Phase 5 complete — folded into RFC-001, ADRs, and Technical Blueprint).

---

## 1. Canonical `StorefrontConfig` (`schemaVersion: 2`)

Keep v1 backward-compatible via an automatic in-memory upgrader (`migrateConfigV1ToV2`) so existing published stores never break.

### Canonical `SectionKind` Map (Zero-Loss Across Both Templates)
Both templates read from the **exact same `config.homepage: SectionConfig[]`**. Switching templates **never deletes** any section or its copy/media:

| Canonical `SectionKind` | `Modern-care` Rendering | `gadjet-store` Rendering |
| :--- | :--- | :--- |
| `hero` | Full-bleed editorial hero (image or video + poster) | Split dark hero (`1.1fr / 0.9fr`, image or video + poster) |
| `collections` | 6-card category grid | Bento category grid |
| `featured` | 4-up curated product grid | 8-up featured product grid |
| `new_arrivals` | Curated new-in grid | Horizontal scroll rail |
| `showcase` | Editorial spotlight card | 2-col Flagship Showcase (media + top 4 attributes + price + CTA) |
| `editorial` | 5-card asymmetric editorial capsule grid | Promo / collection grid fallback |
| `benefits` | 4-col Standard / Why Shop With Us | 4-col Innovation / Why Us pillars |
| `story` | 2-col Brand Story + 2 highlight points | Brand Story section |
| `promo` | Full-width callout banner | Promo Banner |
| `newsletter` | Editorial newsletter block | Footer / inline newsletter block |
| `announcement` | Top bar rotating announcements | Top bar announcement strip |

*(Note: `reviews` stays in the enum for v1 compatibility but renders nothing / auto-hides until v2.)*

### `SectionConfig` Additions
- `videoUrl?: string` — optional HTTPS video (when set on `hero` or `showcase`, `image` serves as the required poster & fallback).
- `productId?: string` — optional target product for `showcase` (falls back to first featured product if unset).
- `ctaLabel?: string`, `ctaHref?: string` — optional editable button text/link (replaces hardcoded button strings).

---

## 2. Zero-Loss Template Switching Rules

1. **Preserve Content:** `merchant`, `products`, `collections`, `homepage[]`, `navigation`, `copy`, and `seo` are **template-agnostic** and never wiped on switch.
2. **Preserve Brand Tokens Per Theme:** Store `tokensByTheme?: Partial<Record<ThemeId, DesignTokens>>` (plus `brandKit` primary/accent).
   - Switching `modern-care` → `gadjet-store` loads `tokensByTheme['gadjet-store']` if previously customized, or `THEME_DEFAULTS['gadjet-store']` seeded with the merchant's `brandKit` accent/primary (passing WCAG 4.5:1 check).
   - Switching back restores their exact `modern-care` tokens.
3. **Dual-Palette Validation:** Each `ThemeManifest` declares both `defaults.light` and `defaults.dark`. `validation.ts` enforces WCAG 4.5:1 contrast on **both** light and dark palettes.
4. **Editable Copy Dictionary (`config.copy`):** Replace all remaining hardcoded template strings (eyebrows, section kickers, shop heading, contact intro, footer copyright, shipping/return trust points) with optional `config.copy` keys + neutral vertical-agnostic defaults (zero baby/gadget words in engine code).

---

## 3. Publish Versioning & Rollback

Add one append-only table in `rooqx_seller_service_backend`:
- **`storefront_config_versions`**: `id, tenant_id, version (int), theme_id, config_snapshot (jsonb), published_by_user_id, created_at` — unique `(tenant_id, version)`, RLS by `tenant_id`.
- **Publish flow:** Increments `publishedVersion`, writes `storefront_configs.publishedConfig`, and appends an immutable row to `storefront_config_versions`.
- **Rollback flow:** `POST /api/v1/storefront/rollback { targetVersion }` copies `config_snapshot` from `targetVersion` as a **new** version (`latest + 1`) — non-destructive audit trail, instant cache invalidation.
- **Retention:** Keep last 20 versions per store (or all if small; JSONB is ~5–15 KB/row).

---

## 4. Media Contract (Image & Video — Zero GSAP / Three.js)

- **Images:** All merchant images load through `<StoreImage />` via the platform's approved media proxy/CDN (`https:` only).
- **Hero / Showcase / PDP Video:**
  - `<StoreMedia image={...} videoUrl={...} />` shared component.
  - Autoplays **only** when: `muted`, `loop`, `playsInline`, `tokens.motion !== 'none'`, `prefers-reduced-motion: no-preference`, and `navigator.connection?.saveData !== true`.
  - Otherwise renders `<StoreImage src={image} />` (zero video bytes downloaded).
  - Always passes `poster={image}` to prevent blank frames.

---

## 5. Multi-Template Bundle & CSS Isolation

- `Storefront.tsx` becomes a thin shell:
  1. Injects `--sf-*` semantic tokens + theme init script (`<html data-theme>`).
  2. Renders shared engine layers (mobile bottom nav, Cart/Wishlist/Search/Account drawers, AI Concierge).
  3. Dispatches `plan.themeId` to the active template module (`templates/modern-care` or `templates/gadjet-store`).
- Each template owns its prefixed Tailwind v4 stylesheet (`mc:` / `gs:`) imported only inside that template's entry module — zero style bleed, zero unused template JS/CSS shipped to the browser.
- **Visual Regression Gate:** Playwright screenshot-diff suite against golden captures of `Modern-care` and `gadjet store` (desktop 1440px + mobile 390px, light + dark) proves 1:1 visual fidelity.
