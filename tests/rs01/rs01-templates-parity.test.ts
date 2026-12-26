/**
 * RS-01F Storefront Templates Parity Acceptance Suite (modern-care & gadjet-store)
 *
 * Ensures both templates route checkout and cart totals through the shared engine
 * without diverging pricing math, currency formatting, or pending-delivery behavior.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/engine/theme-registry';

const ROOT = resolve(__dirname, '../..');
const TEMPLATES_DIR = resolve(ROOT, 'src/engine/templates');

function listCodeFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listCodeFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('RS-01F Template Parity — modern-care & gadjet-store', () => {
  it('registers both modern-care and gadjet-store templates', () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toContain('modern-care');
    expect(ids).toContain('gadjet-store');
  });

  it('neither template duplicates direct /checkout or /quote fetch calls outside the shared engine UI', () => {
    for (const templateId of ['modern-care', 'gadjet-store']) {
      const files = listCodeFiles(join(TEMPLATES_DIR, templateId));
      for (const file of files) {
        const src = readFileSync(file, 'utf8');
        expect(src, `${templateId} must not bypass shared checkout in ${file}`).not.toMatch(
          /\/api\/v1\/public\/storefronts\/.*\/(checkout|quote|delivery-requests)/,
        );
      }
    }
  });

  it('shared StorefrontPanels formats currency via formatMinorAmount and preserves tax/delivery lines', () => {
    const panelsPath = resolve(ROOT, 'src/engine/ui/StorefrontPanels.tsx');
    const src = readFileSync(panelsPath, 'utf8');
    expect(src).toMatch(/formatMinorAmount/);
    expect(src).toMatch(/shippingMinor/);
    expect(src).toMatch(/discountMinor/);
    expect(src).toMatch(/taxMinor/);
  });

  it('shared commerce checkout uses taxMode/taxLabel awareness (included vs added) once RS-01D merges', () => {
    const parts = [
      readFileSync(resolve(ROOT, 'src/engine/ui/commerce.tsx'), 'utf8'),
      readFileSync(resolve(ROOT, 'src/engine/ui/StorefrontPanels.tsx'), 'utf8'),
    ];
    const checkoutLogic = resolve(ROOT, 'src/engine/ui/checkout-logic.ts');
    if (existsSync(checkoutLogic)) {
      parts.push(readFileSync(checkoutLogic, 'utf8'));
    }
    const combined = parts.join('\n');
    expect(combined).toMatch(/taxMode|included|Tax\s*\(incl|added at checkout/i);
  });
});
