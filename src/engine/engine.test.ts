import { describe, expect, it } from 'vitest';
import { assemblePage, parseStorefrontRoute } from './assemble';
import { ApiStorefrontDataSource, MockStorefrontDataSource, assertSnapshot, normalizeHost } from './data-source';
import { MOCK_STORES } from './mock-data';
import { getMockPublishedSnapshot, getMockVersionHistory, publishMockConfig } from './mock-publishing';
import { contrastRatio, readableInk } from './validation';
import { formatMinorAmount } from './money';
import { THEMES } from './theme-registry';
import { searchProducts } from './search-products';
import { previewCartTotals, resolvePromoCode } from './ui/cart-offers';

const storeId = 'maison-petit';
const snapshot = MOCK_STORES[storeId];

describe('Modern-care template assembly', () => {
  it('installs the registered templates and demo store', () => {
    expect(THEMES.map(theme => theme.id)).toEqual(['modern-care', 'gadjet-store']);
    expect(Object.keys(MOCK_STORES)).toEqual([storeId]);
    expect(() => assertSnapshot(snapshot, storeId)).not.toThrow();
    expect(snapshot.products).toHaveLength(12);
    expect(snapshot.collections).toHaveLength(6);
  });

  it('formats minor amounts using each currency’s decimal units', () => {
    expect(formatMinorAmount(1234, 'USD')).toBe('$12.34');
    expect(formatMinorAmount(1234, 'JPY')).toBe('¥1,234');
    expect(formatMinorAmount(1234, 'KWD')).toContain('1.234');
  });

  it('recognizes storefront, favorites, catalog and policy routes', () => {
    expect(parseStorefrontRoute([])).toEqual({ kind: 'home' });
    expect(parseStorefrontRoute(['products', 'heirloom-organic-muslin-swaddle-blanket'])).toEqual({ kind: 'product', slug: 'heirloom-organic-muslin-swaddle-blanket' });
    expect(parseStorefrontRoute(['favorites'])).toEqual({ kind: 'favorites' });
    expect(parseStorefrontRoute(['shop'], 'category=toys-play')).toEqual({ kind: 'shop', query: 'category=toys-play' });
    expect(parseStorefrontRoute(['policies', 'privacy'])).toEqual({ kind: 'policy', slug: 'privacy' });
    expect(parseStorefrontRoute(['products'])).toBeNull();
    expect(parseStorefrontRoute(['policies', 'anything'])).toBeNull();
  });

  it('assembles the source catalog without mixing tenant data', () => {
    const home = assemblePage(snapshot, { kind: 'home' });
    expect(home?.themeId).toBe('modern-care');
    expect(home?.sections.map(item => item.kind)).toEqual(['hero', 'collections', 'featured', 'story', 'editorial', 'benefits', 'reviews', 'newsletter']);
    expect(home?.products.every(product => product.storeId === storeId)).toBe(true);
    expect(assemblePage(snapshot, { kind: 'product', slug: 'missing' })).toBeNull();
    const mixed = structuredClone(snapshot);
    mixed.products[0].storeId = 'another-store';
    expect(() => assemblePage(mixed, { kind: 'shop' })).toThrow(/tenant boundary/);
  });
});

describe('Modern-care shopping journey', () => {
  it('finds a popular query across product name and subtitle', () => {
    const matches = searchProducts(snapshot.products, snapshot.collections, 'Organic Swaddle');
    expect(matches.map(product => product.slug)).toContain('heirloom-organic-muslin-swaddle-blanket');
    expect(searchProducts(snapshot.products, snapshot.collections, 'nonexistent nonsense')).toEqual([]);
  });

  it('normalizes promo codes and applies quote totals without hardcoded thresholds', () => {
    expect(resolvePromoCode(' welcome10 ')).toBe('WELCOME10');
    expect(resolvePromoCode('   ')).toBeNull();
    expect(previewCartTotals(4800, { discountMinor: 480, shippingMinor: 950, totalMinor: 5270 })).toMatchObject({ discountMinor: 480, shippingMinor: 950, totalMinor: 5270 });
    expect(previewCartTotals(9600)).toMatchObject({ discountMinor: 0, shippingMinor: 0, totalMinor: 9600 });
  });
});

describe('tenant and backend boundaries', () => {
  it('keeps the installed template publishable with readable body text', () => {
    expect(() => assertSnapshot(snapshot, storeId)).not.toThrow();
    for (const background of ['#FFFFFF', '#101820', '#747474', '#777777', '#F8C994']) {
      expect(contrastRatio(readableInk(background), background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('maps only known domains to stores', async () => {
    const source = new MockStorefrontDataSource();
    expect(normalizeHost('MAISON-PETIT.LOCALHOST:3000')).toBe('maison-petit.localhost');
    expect(await source.resolveHost('maison-petit.localhost:3000')).toBe(storeId);
    expect(await source.resolveHost('unknown.localhost')).toBeNull();
    expect(await source.getPublishedSnapshot('../maison-petit')).toBeNull();
    expect(await source.getPublishedSnapshot('constructor')).toBeNull();
  });

  it('rejects backend data for another store', async () => {
    const source = new ApiStorefrontDataSource({
      resolveVerifiedDomain: async () => 'another-store',
      getPublishedStorefront: async () => snapshot,
    });
    await expect(source.getPublishedSnapshot('another-store')).rejects.toThrow(/identity/);
  });

  it('rejects malformed prices and foreign editorial collections', () => {
    const malformed = structuredClone(snapshot);
    malformed.products[0].priceMinor = -1;
    expect(() => assertSnapshot(malformed, storeId)).toThrow(/catalog/);
    const foreign = structuredClone(snapshot);
    foreign.config.editorialCollections![0].collectionId = 'unknown';
    expect(() => assertSnapshot(foreign, storeId)).toThrow(/Editorial collection/);
  });

  it('rejects incomplete merchant policy data and unsafe navigation', () => {
    const missing = structuredClone(snapshot);
    (missing.merchant as unknown as { policies?: unknown }).policies = undefined;
    expect(() => assertSnapshot(missing, storeId)).toThrow(/merchant/);
    const badNavigation = structuredClone(snapshot);
    badNavigation.config.navigation[0].href = '/\\evil.example';
    expect(() => assertSnapshot(badNavigation, storeId)).toThrow(/navigation/);
  });

  it('stops a backend call that ignores cancellation', async () => {
    const source = new ApiStorefrontDataSource({ resolveVerifiedDomain: async () => new Promise(() => {}), getPublishedStorefront: async () => null }, 10);
    await expect(source.resolveHost('maisonpetit.example.com')).rejects.toThrow(/timed out/);
  });
});

describe('local demo publishing', () => {
  it('keeps drafts separate and rejects stale updates', () => {
    const before = getMockPublishedSnapshot(storeId)!;
    const draft = structuredClone(before.config);
    draft.homepage[0].title = 'A NEW START';
    expect(getMockPublishedSnapshot(storeId)?.config.homepage[0].title).toBe(before.config.homepage[0].title);
    const published = publishMockConfig(storeId, draft);
    expect(published.config.publishedVersion).toBe(before.config.publishedVersion + 1);
    expect(getMockPublishedSnapshot(storeId)?.config.homepage[0].title).toBe('A NEW START');
    expect(() => publishMockConfig(storeId, draft)).toThrow(/out of date/);
    expect(getMockVersionHistory(storeId)).toContain(published.config.publishedVersion);
  });
});
