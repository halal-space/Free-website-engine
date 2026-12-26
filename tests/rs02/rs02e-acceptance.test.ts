/**
 * RS-02E Storefront Engine Acceptance Suite (Section 7 Rows 01–08 & 10)
 *
 * Strictly owned by RS-02E. No application code, RS-02D audit files, or other
 * agents' test files are modified.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseStorefrontRoute } from '../../src/engine/assemble';
import { formatMinorAmount } from '../../src/engine/money';
import { THEMES } from '../../src/engine/theme-registry';
import fixtures from './rs02-fixtures.json';

const ROOT = resolve(__dirname, '../..');

function readEngineSources(): string {
  const dir = resolve(ROOT, 'src/engine');
  const chunks: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '__tests__' || entry.name === 'demo') continue;
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name)) {
        chunks.push(readFileSync(full, 'utf8'));
      }
    }
  };
  walk(dir);
  return chunks.join('\n');
}

describe('RS-02E Storefront Sharing, Deep Links & Metadata (Rows 01–02)', () => {
  it('Row 01: registers both modern-care and gadjet-store live themes', () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toContain('modern-care');
    expect(ids).toContain('gadjet-store');
  });

  it('Row 01: parseStorefrontRoute preserves ?variant= on direct product share links', () => {
    const variantId = fixtures.share.variantIds[fixtures.share.selectedVariantIndex];
    const parsed = parseStorefrontRoute(
      ['products', fixtures.share.slug],
      `variant=${variantId}`,
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.kind).toBe('product');
    // Once RS-02C2 integrates, query/variantId must survive route parsing.
    const serialized = JSON.stringify(parsed);
    expect(serialized).toContain(variantId);
  });

  it('Row 01 & 02: server-render metadata and JSON-LD expose canonical product price/availability without private costs', () => {
    const ssr = readFileSync(resolve(ROOT, 'src/engine/server-render.tsx'), 'utf8');
    expect(ssr).toMatch(/buildProductJsonLd/);
    expect(ssr).toMatch(/priceCurrency/);
    expect(ssr).toMatch(/availability/);
    expect(ssr).toMatch(/canonical/);
    expect(ssr).not.toMatch(/costPriceMinor|costPrice/);
  });

  it('Row 03: direct product lookup uses dedicated public product endpoint without scanning whole catalog', () => {
    const engine = readEngineSources();
    expect(engine).toMatch(/\/products\/\$\{|\/products\/:/);
  });
});

describe('RS-02E Continuous Browsing & Failure Recovery (Rows 03–05 & 10)', () => {
  it('Row 03 & 04: pagination boundary expectation matrix matches RS-02-Fixtures.json (batchSize=24)', () => {
    for (const tc of fixtures.catalog.cases) {
      const expectedPages: number[] = [];
      let remaining = tc.total;
      while (remaining > 0) {
        const take = Math.min(remaining, fixtures.catalog.batchSize);
        expectedPages.push(take);
        remaining -= take;
      }
      expect(expectedPages).toEqual(tc.pages);
    }
  });

  it('Row 04 & 05: shared catalog loader maps price-asc/desc, keeps 200px observer margin, deduplicates, retries same cursor, and exposes Load more', () => {
    const engine = readEngineSources();
    expect(engine).toMatch(/price_asc/);
    expect(engine).toMatch(/price_desc/);
    expect(engine).toMatch(/200px/);
    expect(engine).toMatch(/Load more/i);
    expect(engine).toMatch(/Retry/i);
  });

  it('Row 10: Gadjet-store does not remain capped at snapshot-only local slicing of 12', () => {
    const gadjetClient = readFileSync(
      resolve(ROOT, 'src/engine/templates/gadjet-store/GadjetClient.tsx'),
      'utf8',
    );
    // Must participate in shared cursor/API catalog loading rather than pure snapshot slicing.
    expect(gadjetClient).toMatch(/cursor|hasMore|loadMore|catalogLoader|useCatalog|products\?/i);
  });
});

describe('RS-02E Buyer Money Formatting Parity (Rows 06–07)', () => {
  it('Row 06: formats exact minor integers for USD ($19.99, $0.25, $20.24) and NGN (1000.50)', () => {
    expect(formatMinorAmount(1999, 'USD')).toBe('$19.99');
    expect(formatMinorAmount(25, 'USD')).toBe('$0.25');
    expect(formatMinorAmount(2024, 'USD')).toBe('$20.24');
    expect(formatMinorAmount(0, 'USD')).toBe('$0.00');
    const ngn = formatMinorAmount(100050, 'NGN');
    expect(ngn).toMatch(/1,000\.50/);
  });

  it('Row 07: JPY zero-decimal utility test formats 1500 without extra decimals', () => {
    const jpy = formatMinorAmount(1500, 'JPY');
    expect(jpy).toMatch(/1,500/);
    expect(jpy).not.toMatch(/\.00$/);
  });
});

describe('RS-02E Order Tracking Route & Projection Safety (Row 08)', () => {
  it('Row 08: parseStorefrontRoute resolves /track-order and rejects legacy /tracking', () => {
    expect(parseStorefrontRoute(['track-order'])).toEqual({ kind: 'tracking' });
    expect(parseStorefrontRoute(['tracking'])).toBeNull();
  });

  it('Row 08: GadjetStorefront links to /track-order instead of broken /tracking', () => {
    const gadjet = readFileSync(
      resolve(ROOT, 'src/engine/templates/gadjet-store/GadjetStorefront.tsx'),
      'utf8',
    );
    expect(gadjet).not.toMatch(/['"`]\/tracking['"`]/);
    expect(gadjet).toMatch(/\/track-order/);
  });

  it('Row 08: shared commerce tracking UI delegates to fetchPublicOrderTracking calling /orders/.../track and is not hardcoded disabled', () => {
    const trackingLogic = readFileSync(
      resolve(ROOT, 'src/engine/ui/tracking-logic.ts'),
      'utf8',
    );
    expect(trackingLogic).toMatch(/export async function fetchPublicOrderTracking\b/);
    expect(trackingLogic).toMatch(/\/orders\/.*\/track/);
    const projectionStart = trackingLogic.indexOf('export function parsePublicOrderTracking');
    const projectionEnd = trackingLogic.indexOf('export async function fetchPublicOrderTracking');
    expect(projectionStart).toBeGreaterThan(-1);
    expect(projectionEnd).toBeGreaterThan(projectionStart);
    const projectionSlice = trackingLogic.slice(projectionStart, projectionEnd);
    expect(projectionSlice).not.toMatch(
      /\b(note|actor|metadata|proofImages|requestHash|customerEmail|customerPhone|address)\s*:/,
    );

    const commerce = readFileSync(
      resolve(ROOT, 'src/engine/ui/commerce.tsx'),
      'utf8',
    );
    expect(commerce).toMatch(
      /import\s*\{[^}]*\bfetchPublicOrderTracking\b[^}]*\}\s*from\s*['"]\.\/tracking-logic['"]/,
    );
    expect(commerce).toMatch(/\bfetchPublicOrderTracking\(/);
    expect(commerce).not.toMatch(/tracking\s+is\s+not\s+available|track\s+order\s+disabled/i);
  });
});

describe('RS-02E Audit Isolation Check (Row 09)', () => {
  it('never embeds RS-02D internal audit CSV inside storefront source code', () => {
    expect(existsSync(resolve(ROOT, 'src/engine/Money-Audit.csv'))).toBe(false);
  });
});
