# Phase 1: Codebase Audit — `storefront-engine`, `Modern-care`, `gadjet store`

> **Status:** Complete (Working Notes — feeds into RFCs, ADRs, and Technical Blueprint)
> **Constraints locked:** Drop GSAP & Three.js (images/video only); no redesign (1:1 visual match); reuse existing `storefront-engine` wherever working; template switching without data loss; Ponytail discipline (smallest complete change).

---

## 1. Current Architecture Snapshot

| Repo | Stack | Role |
| :--- | :--- | :--- |
| `storefront-engine` | Next.js 16.2, React 19.2, TypeScript, Vitest, plain scoped CSS (no Tailwind) | Multi-tenant SSR renderer, Studio editor (`/studio`), `StorefrontSnapshot` validation, `assemblePage`, shared commerce (`commerce.tsx`, `StorefrontPanels.tsx`), NestJS checkout integration |
| `Modern-care` | Astro 7, React 18, Tailwind v4, Radix, Vaul, Zustand | Reference template #1 — warm editorial boutique (already partially ported into `storefront-engine/src/engine/ui/Storefront.tsx`, `ModernCareClient.tsx`, `modern-care.css`) |
| `gadjet store` | Astro 7, React 19, Tailwind v4, Radix, Vaul, Zustand (+ GSAP & Three.js to drop) | Reference template #2 — crisp architectural / high-contrast editorial (`AURELIA`), supports light/dark theme tokens |

---

## 2. What Works Well in `storefront-engine` (Keep — Do Not Reinvent)

- **Core pipeline:** `server-render.tsx` → `data-source.ts` → `validation.ts` (`assertSnapshot` with tenant isolation, safe HTTPS URLs, WCAG 4.5 contrast checks) → `assemble.ts` (`parseStorefrontRoute`, `assemblePage`).
- **Studio & Live Preview:** `Studio.tsx` + `PreviewBridge.tsx` already support live `postMessage` previews, local drafts, responsive viewports, and a `theme` step that auto-activates when `THEMES.length > 1`.
- **Commerce core:** `cart-state.ts`, `cart-offers.ts`, `favorites-state.ts`, `commerce.tsx` (Cart, Checkout with demo + NestJS `/api/v1/public/storefronts/:storeId/checkout`, WhatsApp order link, Confirmation, Tracking), and `AiConciergeWidget.tsx`.
- **Zero-Tailwind scoped CSS:** `modern-care.css` (622 lines) proves a full 1:1 template port needs zero Tailwind dependency or class collision risk.

---

## 3. Faults & Hardcoded Leaks Found (Must Fix)

### A. Single-Template Lock-In
- `types.ts`: `ThemeId = 'modern-care'` (single union).
- `Storefront.tsx`: Ignores `plan.themeId`; hardcodes `<div className="mc">` and Modern-care layout.
- `commerce.tsx` & `StorefrontPanels.tsx`: Styled with `.mc-*` classes, tightly coupling shared Cart/Checkout/Wishlist/Search drawers to Modern-care's stylesheet.

### B. Hardcoded Baby/Childhood Domain Copy in Engine & `Modern-care`
- `Storefront.tsx`: `"Warmly lit childhood essentials"`, `"Generational Heirlooms"`, `"The Maison Standard"`, `"Words from Our Families"`, `"Curated for Modern Families"`, `"verified parent reviews"`, `"Certified Organic GOTS"`, `"The Maison Journey"`, `"Atelier Concierge"`, `"Crafted with care for little moments"`.
- `ModernCareClient.tsx`:
  - Hardcoded category slug sort/labels (`baby-essentials`, `baby-accessories`, `kids-clothing`, `nursery-feeding`, `toys-play`, `school-essentials`).
  - Hardcoded `"Conscious Childhood Luxury"` in announcement bar.
  - Hardcoded `"Age Stage"` radio filter (`0-6M`, `6-12M`, `1-3Y`, `3-6Y`), `"100% GOTS Certified Organic"` checkbox, and USD-only price buckets (`Under $40`, `$40–$65`, `Over $65`).
- `StorefrontPanels.tsx`:
  - Hardcoded `popularSearches` (`'Organic Swaddle'`, `'Silicone Feeding Set'`, etc.) and `suggestions` slugs (`'baby-essentials'`, etc.).
  - Hardcoded nursery/luxury-baby copy in empty wishlist/bag, gift card note, and shipping progress bar.
- `Studio.tsx`: `"Family reviews"` section label; `"Modern-care is the installed template."`

### C. Variant & Checkout Gap
- `CartLine` only tracks `{ productId, quantity, color?, size? }`.
- `gadjet store` (and real multi-vertical stores) need priced variants (`id`, `label`, `priceMinor?`, `compareAtPriceMinor?`) — e.g. `256GB / 512GB`, `18k Gold / Silver`, `30ml / 100ml`, `S / M / L` — with a merchant-defined option label (`variantLabel` instead of hardcoded `"Storage"` or `"Size / Dimension"`).
- `commerce.tsx` checkout currently sends `product.defaultVariantId` instead of the selected `line.variantId`.

### D. `gadjet store` 3D/GSAP Removal Map (1:1 Visual Preservation)
| Source Component | 3D/GSAP Usage | 1:1 Image/Video Replacement |
| :--- | :--- | :--- |
| `Hero.astro` | `<Hero3DStage />` (right col) | Hero product image/video in exact `lg:grid-cols-[1.1fr_0.9fr]` frame |
| `Showcase.astro` | `<AudioShowcase3D />` (left col) | Spotlight product image/video in exact 2-col frame |
| `Innovation.astro` | `<ExplodedEngineering3D />` | Omit 3D block (optional media banner); keep 4-column pillars grid |
| `ProductGallery.tsx` | `<ProductViewer3D />` toggle | Image/video gallery only |
| `Card3DTilt`, `MagneticButton`, `Reveal` | GSAP / JS tilt | Lightweight CSS hover transitions (respecting `tokens.motion`) |

### E. `gadjet store` Hardcoded Tech Copy to Generalize
- `BuyBox.tsx`: `"Storage"` legend → `product.variantLabel || 'Option'`; hardcoded `"Free 2-day shipping over $499"` & `"2-year AURELIA Care warranty"` → merchant/config trust points.
- `Hero.astro`, `Showcase.astro`, `Innovation.astro`, `BrandStory.astro`: `"AURELIA"`, `"Flagship Audio"`, `"Why AURELIA"`, `"Precision-engineered gadgets"` → `merchant` / `config` data.
- `ProductTabs.tsx`: `"Overview"`, `"Specifications"`, `"Reviews"`, `"FAQ"` — **already vertical-friendly** when empty tabs/blocks (`inBox`, `specs`, `faqs`) auto-hide!

---

## 4. Side-by-Side Comparison: Common vs. Template-Specific

| Surface | `Modern-care` | `gadjet store` | Verdict |
| :--- | :--- | :--- | :--- |
| Cart state, Cart drawer, Cart page | Yes | Yes | **Shared Engine** (token-styled) |
| Checkout, Confirmation, Tracking | Yes | Yes | **Shared Engine** (token-styled) |
| Favorites / Wishlist state, drawer & page | Yes | Yes | **Shared Engine** (token-styled) |
| Search modal & Search page | Yes | Yes | **Shared Engine** (token-styled) |
| Policy pages (Privacy, Terms, Shipping, Returns) | Yes | Yes | **Shared Engine** (token-styled) |
| AI Concierge Widget & WhatsApp checkout | Yes (engine) | — | **Shared Engine** |
| Header / Navbar & Footer | 3-tier editorial centered brand | Sleek single-row + dark mode toggle | **Template-owned** |
| Home sections & layout | Editorial cards, story, benefits, reviews | Dark hero, bento categories, showcase, horizontal rail, ranked bestsellers, promo banner | **Template-owned** (from shared `SectionConfig[]`) |
| Shop / Catalog grid & filter sidebar | Editorial card + quick view | Crisp spec-card + filter drawer | **Template-owned UI**, shared filter/sort logic |
| PDP (Gallery, BuyBox, Details) | Gallery + accordions | Gallery + BuyBox + tabbed details (Overview/Specs/Reviews/FAQ) | **Template-owned layout**, shared vertical-aware PDP blocks & actions |
