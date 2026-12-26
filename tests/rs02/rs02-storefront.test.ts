import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assemblePage, parseStorefrontRoute } from '../../src/engine/assemble';
import { NestBackendStorefrontGateway } from '../../src/engine/backend-gateway';
import {
  buildCatalogQueryKey,
  buildCatalogQueryParams,
  DEFAULT_CATALOG_PAGE_SIZE,
  fetchCatalogPage,
  mergeCatalogPages,
  normalizeCatalogSort,
  parseCatalogPageResponse,
  sortCatalogItemsStable,
  type CatalogQueryState,
} from '../../src/engine/catalog-loader';
import { ApiStorefrontDataSource } from '../../src/engine/data-source';
import { MOCK_STORES } from '../../src/engine/mock-data';
import { formatMinorAmount } from '../../src/engine/money';
import {
  buildProductHref,
  buildSellerWhatsAppProductUrl,
  getAlternativeInStockVariants,
  resolveRequestedVariant,
} from '../../src/engine/product-variants';
import { buildProductJsonLd, storefrontMetadata } from '../../src/engine/server-render';
import type { Product, StorefrontSnapshot } from '../../src/engine/types';
import { fetchPublicOrderTracking, parsePublicOrderTracking } from '../../src/engine/ui/tracking-logic';
import { resolveCartLines } from '../../src/engine/ui/checkout-logic';
import { resolveLineProductDetails } from '../../src/engine/ui/StorefrontPanels';
import { assertPublicProduct } from '../../src/engine/validation';

const STORE_ID = 'store-rs02-test';
const DOMAIN = 'shop.example';
const VARIANT_1 = '11111111-1111-4111-8111-111111111111';
const VARIANT_2 = '22222222-2222-4222-8222-222222222222';
const VARIANT_3 = '33333333-3333-4333-8333-333333333333';

function makeProduct(index: number, overrides: Partial<Product> = {}): Product {
  const id = `prod-${String(index).padStart(4, '0')}`;
  return {
    id,
    storeId: STORE_ID,
    slug: `linen-shirt-${String(index).padStart(4, '0')}`,
    name: `Linen Shirt ${index}`,
    description: `Synthetic product ${index} for RS-02 testing.`,
    priceMinor: 1999,
    currency: 'USD',
    image: 'https://cdn.example/img/main.jpg',
    images: ['https://cdn.example/img/main.jpg'],
    collectionId: 'col-1',
    available: true,
    featured: false,
    options: [],
    variants: [],
    ...overrides,
  };
}

function makeVariantProduct(overrides: Partial<Product> = {}): Product {
  return makeProduct(53, {
    slug: 'linen-shirt-a27bc1',
    name: 'Linen Shirt',
    priceMinor: 1999,
    image: 'https://cdn.example/img/base.jpg',
    images: ['https://cdn.example/img/base.jpg', 'https://cdn.example/img/v2.jpg'],
    defaultVariantId: VARIANT_1,
    options: [
      {
        id: 'opt-size',
        name: 'Size',
        values: [
          { id: 's', value: 'Small' },
          { id: 'm', value: 'Medium' },
          { id: 'l', value: 'Large' },
        ],
      },
    ],
    variants: [
      {
        id: VARIANT_1,
        sku: 'LIN-S',
        sellingPriceMinor: 1999,
        stockQuantity: 10,
        imageUrl: 'https://cdn.example/img/v1.jpg',
        optionValues: { Size: 'Small' },
      },
      {
        id: VARIANT_2,
        sku: 'LIN-M',
        sellingPriceMinor: 2499,
        stockQuantity: 4,
        imageUrl: 'https://cdn.example/img/v2.jpg',
        optionValues: { Size: 'Medium' },
      },
      {
        id: VARIANT_3,
        sku: 'LIN-L',
        sellingPriceMinor: 2999,
        stockQuantity: 0,
        imageUrl: 'https://cdn.example/img/v3.jpg',
        optionValues: { Size: 'Large' },
      },
    ],
    ...overrides,
  });
}

function makeSnapshot(products: Product[]): StorefrontSnapshot {
  const base = structuredClone(MOCK_STORES['maison-petit']);
  return {
    ...base,
    merchant: {
      ...base.merchant,
      id: STORE_ID,
      name: 'Test Boutique',
      currency: 'USD',
      domains: [DOMAIN],
      phone: '+1 555 010 2020',
    },
    config: {
      ...base.config,
      storeId: STORE_ID,
    },
    collections: [
      {
        id: 'col-1',
        storeId: STORE_ID,
        slug: 'shirts',
        name: 'Shirts',
        description: 'Everyday shirts',
        image: 'https://cdn.example/img/col.jpg',
      },
    ],
    products: products.map((p) => ({ ...p, storeId: STORE_ID, collectionId: 'col-1' })),
  };
}

function baseQueryState(overrides: Partial<CatalogQueryState> = {}): CatalogQueryState {
  return {
    storeId: STORE_ID,
    category: '',
    sort: 'featured',
    search: '',
    inStockOnly: false,
    onSaleOnly: false,
    selectedOpts: {},
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('RS-02C2 money formatting', () => {
  it('formats USD, NGN (narrow symbol), JPY and KWD accurately', () => {
    expect(formatMinorAmount(1999, 'USD')).toBe('$19.99');
    expect(formatMinorAmount(25, 'USD')).toBe('$0.25');
    expect(formatMinorAmount(2024, 'USD')).toBe('$20.24');
    expect(formatMinorAmount(100050, 'NGN')).toBe('₦1,000.50');
    expect(formatMinorAmount(1500, 'JPY')).toBe('¥1,500');
    expect(formatMinorAmount(1234, 'KWD')).toContain('1.234');
  });
});

describe('RS-02C2 routing, deep links, and variant preservation', () => {
  it('preserves ?variant= on product routes and ?reference= on tracking routes', () => {
    expect(parseStorefrontRoute(['products', 'linen-shirt-a27bc1'], `variant=${VARIANT_2}`)).toEqual({
      kind: 'product',
      slug: 'linen-shirt-a27bc1',
      query: `variant=${VARIANT_2}`,
    });
    expect(parseStorefrontRoute(['products', 'linen-shirt-a27bc1'])).toEqual({
      kind: 'product',
      slug: 'linen-shirt-a27bc1',
    });
    expect(parseStorefrontRoute(['track-order'], 'reference=ORD-123456')).toEqual({
      kind: 'tracking',
      query: 'reference=ORD-123456',
    });
    expect(parseStorefrontRoute(['collections', 'shirts'], 'sort=price-asc')).toEqual({
      kind: 'collection',
      slug: 'shirts',
      query: 'sort=price-asc',
    });
    expect(buildProductHref('/stores/s1', 'linen-shirt-a27bc1', VARIANT_2)).toBe(
      `/stores/s1/products/linen-shirt-a27bc1?variant=${VARIANT_2}`,
    );
  });

  it('assembles item 53 outside the 24-item snapshot and enforces tenant boundary', () => {
    const first24 = Array.from({ length: 24 }, (_, i) => makeProduct(i + 1));
    const item53 = makeVariantProduct();
    const snapshot = makeSnapshot(first24);

    // Without direct lookup, snapshot alone doesn't contain item 53
    expect(assemblePage(snapshot, { kind: 'product', slug: item53.slug })).toBeNull();

    // With direct lookup product supplied, assembly succeeds and preserves query
    const plan = assemblePage(
      snapshot,
      { kind: 'product', slug: item53.slug, query: `variant=${VARIANT_2}` },
      { product: item53 },
    );
    expect(plan?.product?.id).toBe(item53.id);
    expect(plan?.route.query).toBe(`variant=${VARIANT_2}`);

    // Cross-tenant product is rejected
    const foreign = makeProduct(99, { storeId: 'other-store' });
    expect(() =>
      assemblePage(snapshot, { kind: 'product', slug: foreign.slug }, { product: foreign }),
    ).toThrow(/tenant boundary/);
  });

  it('selects requested variant, keeps sold-out variant selected, and never silently replaces invalid variant', () => {
    const product = makeVariantProduct();

    const v2 = resolveRequestedVariant(product, VARIANT_2);
    expect(v2).toEqual({ status: 'selected', variant: product.variants![1] });

    const soldOutV3 = resolveRequestedVariant(product, VARIANT_3);
    expect(soldOutV3).toEqual({ status: 'selected', variant: product.variants![2] });

    const invalid = resolveRequestedVariant(product, 'removed-variant-id');
    expect(invalid).toEqual({ status: 'invalid', requestedVariantId: 'removed-variant-id' });

    const alternatives = getAlternativeInStockVariants(product, VARIANT_3);
    expect(alternatives.map((v) => v.id)).toEqual([VARIANT_1, VARIANT_2]);

    const wa = buildSellerWhatsAppProductUrl(
      { name: 'Test Boutique', phone: '+1 555-010-2020', currency: 'USD' },
      product,
      { variant: product.variants![2], variantLabel: 'Size: Large', reason: 'sold_out' },
    );
    expect(wa).toContain('https://wa.me/15550102020?text=');
    expect(decodeURIComponent(wa!)).toContain('"Linen Shirt" (Size: Large)');
    expect(decodeURIComponent(wa!)).toContain('$29.99');
    expect(decodeURIComponent(wa!)).toContain('sold out');

    expect(
      buildSellerWhatsAppProductUrl(
        { name: 'Test Boutique', phone: undefined, currency: 'USD' },
        product,
        { reason: 'sold_out' },
      ),
    ).toBeNull();
  });

  it('validates direct public product API responses and handles 404/409/previewToken', async () => {
    const item53 = makeVariantProduct();
    const seenUrls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.includes('ambiguous')) return new Response('Conflict', { status: 409 });
      if (url.includes('missing')) return new Response('Not Found', { status: 404 });
      return new Response(JSON.stringify(item53), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const gateway = new NestBackendStorefrontGateway('https://api.example');
    const source = new ApiStorefrontDataSource(gateway);

    const found = await source.getPublicProduct(STORE_ID, item53.slug, 'tok-123');
    expect(found?.id).toBe(item53.id);
    expect(seenUrls[0]).toContain(`/api/v1/public/storefronts/${STORE_ID}/products/${item53.slug}?previewToken=tok-123`);

    expect(await source.getPublicProduct(STORE_ID, 'missing-draft')).toBeNull();
    expect(await source.getPublicProduct(STORE_ID, 'ambiguous-slug')).toBeNull();
    expect(() => assertPublicProduct({ ...item53, storeId: 'wrong' }, STORE_ID)).toThrow(/cross-tenant/);
    expect(() => assertPublicProduct({ ...item53, priceMinor: 19.99 }, STORE_ID)).toThrow(/public product/);
  });
});

describe('RS-02C2 server-side share metadata and JSON-LD', () => {
  it('renders variant-specific canonical, OG, price meta, and JSON-LD in live API mode', () => {
    vi.stubEnv('STOREFRONT_MODE', 'api');
    const product = makeVariantProduct();
    const snapshot = makeSnapshot([product]);
    const plan = assemblePage(snapshot, {
      kind: 'product',
      slug: product.slug,
      query: `variant=${VARIANT_2}`,
    })!;

    const meta = storefrontMetadata({ snapshot, plan }, false);
    const expectedCanonical = `https://${DOMAIN}/products/${product.slug}?variant=${VARIANT_2}`;
    expect(meta.alternates?.canonical).toBe(expectedCanonical);
    expect(meta.openGraph.url).toBe(expectedCanonical);
    expect(meta.openGraph.images?.[0]?.url).toBe('https://cdn.example/img/v2.jpg');
    expect(meta.other?.['product:price:amount']).toBe('24.99');
    expect(meta.other?.['product:price:currency']).toBe('USD');
    expect(meta.other?.['product:availability']).toBe('in stock');
    expect(meta.robots).toBeUndefined();

    const ld = buildProductJsonLd(snapshot, plan) as { offers: { price: string; availability: string; url: string } };
    expect(ld.offers.price).toBe('24.99');
    expect(ld.offers.availability).toBe('https://schema.org/InStock');
    expect(ld.offers.url).toBe(expectedCanonical);
  });

  it('marks sold-out variants OutOfStock, omits invalid variant IDs, and keeps previews noindex', () => {
    vi.stubEnv('STOREFRONT_MODE', 'api');
    const product = makeVariantProduct();
    const snapshot = makeSnapshot([product]);

    const soldOutPlan = assemblePage(snapshot, {
      kind: 'product',
      slug: product.slug,
      query: `variant=${VARIANT_3}`,
    })!;
    const soldOutMeta = storefrontMetadata({ snapshot, plan: soldOutPlan }, false);
    expect(soldOutMeta.other?.['product:availability']).toBe('out of stock');
    expect(soldOutMeta.other?.['product:price:amount']).toBe('29.99');

    const invalidPlan = assemblePage(snapshot, {
      kind: 'product',
      slug: product.slug,
      query: 'variant=does-not-exist',
    })!;
    const invalidMeta = storefrontMetadata({ snapshot, plan: invalidPlan }, false);
    expect(invalidMeta.alternates?.canonical).toBe(`https://${DOMAIN}/products/${product.slug}`);
    expect(invalidMeta.alternates?.canonical).not.toContain('does-not-exist');

    const previewMeta = storefrontMetadata({ snapshot, plan: soldOutPlan }, true);
    expect(previewMeta.robots).toEqual({ index: false, follow: false });
    expect(previewMeta.alternates).toBeUndefined();
  });
});

describe('RS-02C2 shared continuous catalog loader', () => {
  it('maps UI sort keys to backend sort keys and builds deterministic query keys with limit=24', () => {
    expect(DEFAULT_CATALOG_PAGE_SIZE).toBe(24);
    expect(normalizeCatalogSort('price-asc')).toBe('price_asc');
    expect(normalizeCatalogSort('price-desc')).toBe('price_desc');
    expect(normalizeCatalogSort('newest')).toBe('newest');
    expect(normalizeCatalogSort('featured')).toBe('featured');

    const params = buildCatalogQueryParams(
      baseQueryState({ sort: 'price-asc', category: 'shirts', search: 'linen', inStockOnly: true }),
      'cursor-p2',
    );
    expect(params.get('limit')).toBe('24');
    expect(params.get('sort')).toBe('price_asc');
    expect(params.get('category')).toBe('shirts');
    expect(params.get('q')).toBe('linen');
    expect(params.get('in_stock')).toBe('true');
    expect(params.get('cursor')).toBe('cursor-p2');

    const k1 = buildCatalogQueryKey(baseQueryState({ sort: 'price-asc' }));
    const k2 = buildCatalogQueryKey(baseQueryState({ sort: 'price-desc' }));
    expect(k1).not.toBe(k2);
  });

  it('paginates 0, 1, 23, 24, 25, 48, 49, and 53 products cleanly with no extra requests', async () => {
    const cases: { total: number; pages: number[] }[] = [
      { total: 0, pages: [] },
      { total: 1, pages: [1] },
      { total: 23, pages: [23] },
      { total: 24, pages: [24] },
      { total: 25, pages: [24, 1] },
      { total: 48, pages: [24, 24] },
      { total: 49, pages: [24, 24, 1] },
      { total: 53, pages: [24, 24, 5] },
    ];

    for (const testCase of cases) {
      const all = Array.from({ length: testCase.total }, (_, i) => makeProduct(i + 1));
      const requestedCursors: (string | null)[] = [];
      const mockFetch: typeof fetch = async (input) => {
        const url = new URL(String(input));
        const limit = Number(url.searchParams.get('limit') || '24');
        const cursor = url.searchParams.get('cursor');
        requestedCursors.push(cursor);
        const offset = cursor ? Number(cursor.replace('off-', '')) : 0;
        const slice = all.slice(offset, offset + limit);
        const nextOffset = offset + slice.length;
        const hasMore = nextOffset < all.length;
        return new Response(
          JSON.stringify({
            items: slice,
            count: slice.length,
            nextCursor: hasMore ? `off-${nextOffset}` : null,
            hasMore,
          }),
          { status: 200 },
        );
      };

      let items: Product[] = [];
      let cursor: string | null = null;
      let hasMore = true;
      const seenCursors = new Set<string>();
      const observedPages: number[] = [];

      while (hasMore) {
        const res = await fetchCatalogPage('https://api.example', baseQueryState(), {
          cursor,
          previousIds: new Set(items.map((p) => p.id)),
          seenCursors,
          fetchImpl: mockFetch,
        });
        expect(res.ok).toBe(true);
        if (!res.ok) break;
        if (cursor) seenCursors.add(cursor);
        if (res.items.length > 0) observedPages.push(res.items.length);
        items = mergeCatalogPages(items, res.items).merged;
        cursor = res.nextCursor;
        hasMore = res.hasMore;
      }

      expect(observedPages).toEqual(testCase.pages);
      expect(items).toHaveLength(testCase.total);
      expect(new Set(items.map((p) => p.id)).size).toBe(testCase.total);
      expect(requestedCursors).toHaveLength(Math.max(1, testCase.pages.length));
    }
  });

  it('rejects missing, repeated, and non-advancing cursors when hasMore is true', () => {
    const p1 = makeProduct(1);
    const p2 = makeProduct(2);

    const missing = parseCatalogPageResponse(
      { items: [p1], count: 1, hasMore: true, nextCursor: null },
      { requestedCursor: null, previousIds: new Set(), seenCursors: new Set() },
    );
    expect(missing.ok).toBe(false);

    const repeatedSelf = parseCatalogPageResponse(
      { items: [p2], count: 1, hasMore: true, nextCursor: 'cur-2' },
      { requestedCursor: 'cur-2', previousIds: new Set([p1.id]), seenCursors: new Set() },
    );
    expect(repeatedSelf.ok).toBe(false);

    const repeatedSeen = parseCatalogPageResponse(
      { items: [p2], count: 1, hasMore: true, nextCursor: 'cur-1' },
      { requestedCursor: 'cur-2', previousIds: new Set([p1.id]), seenCursors: new Set(['cur-1']) },
    );
    expect(repeatedSeen.ok).toBe(false);

    const noNewItems = parseCatalogPageResponse(
      { items: [p1], count: 1, hasMore: true, nextCursor: 'cur-3' },
      { requestedCursor: 'cur-2', previousIds: new Set([p1.id]), seenCursors: new Set() },
    );
    expect(noNewItems.ok).toBe(false);
  });

  it('uses deterministic secondary sort by ID when primary sort values tie', () => {
    const items = [makeProduct(3), makeProduct(1), makeProduct(2)];
    const sorted = sortCatalogItemsStable(items, 'price-asc');
    expect(sorted.map((p) => p.id)).toEqual(['prod-0001', 'prod-0002', 'prod-0003']);
  });
});

describe('RS-02C2 buyer-safe order tracking', () => {
  it('projects only safe fields and strips private notes, contacts, proof images, and promo IDs', () => {
    const parsed = parsePublicOrderTracking({
      orderNumber: 'ORD-ABC123',
      fulfillmentStatus: 'processing',
      paymentStatus: 'paid',
      paymentMethod: 'pod',
      currency: 'NGN',
      subtotalMinor: 100050,
      discountMinor: 5000,
      shippingMinor: 2500,
      taxMinor: 0,
      totalMinor: 97550,
      staffNotes: 'SECRET STAFF NOTE',
      customerPhone: '+2348000000000',
      customerEmail: 'buyer@private.example',
      address: '123 Secret Lane',
      proofImages: ['https://cdn.example/private-proof.png'],
      promoApplied: { code: 'SAVE', promotionId: 'internal-promo-uuid' },
      items: [
        {
          productName: 'Linen Shirt',
          variantLabel: 'Size: Medium',
          quantity: 1,
          unitPriceMinor: 100050,
          imageUrl: 'https://cdn.example/img.jpg',
          costPriceMinor: 50000,
        },
      ],
      events: [
        {
          status: 'confirmed',
          note: 'INTERNAL ACTOR NOTE',
          actor: 'staff-uuid',
          metadata: { ip: '10.0.0.1' },
          timestamp: '2026-12-23T12:00:00.000Z',
        },
      ],
    });

    expect(parsed).not.toBeNull();
    const serialized = JSON.stringify(parsed);
    expect(serialized).not.toContain('SECRET STAFF NOTE');
    expect(serialized).not.toContain('buyer@private.example');
    expect(serialized).not.toContain('private-proof');
    expect(serialized).not.toContain('INTERNAL ACTOR NOTE');
    expect(serialized).not.toContain('internal-promo-uuid');
    expect(serialized).not.toContain('costPriceMinor');
    expect(parsed?.orderNumber).toBe('ORD-ABC123');
    expect(parsed?.totalMinor).toBe(97550);
  });

  it('handles 404, 500, and invalid references cleanly', async () => {
    const notFoundFetch: typeof fetch = async () => new Response('Not Found', { status: 404 });
    const nf = await fetchPublicOrderTracking('https://api.example', STORE_ID, 'ORD-MISSING', {
      fetchImpl: notFoundFetch,
    });
    expect(nf.ok).toBe(false);
    if (!nf.ok) expect(nf.kind).toBe('not_found');

    const badRef = await fetchPublicOrderTracking('https://api.example', STORE_ID, 'x', {
      fetchImpl: notFoundFetch,
    });
    expect(badRef.ok).toBe(false);
    if (!badRef.ok) expect(badRef.kind).toBe('validation_error');

    const errFetch: typeof fetch = async () => new Response('Boom', { status: 500 });
    const err = await fetchPublicOrderTracking('https://api.example', STORE_ID, 'ORD-123456', {
      fetchImpl: errFetch,
    });
    expect(err.ok).toBe(false);
    if (!err.ok) expect(err.kind).toBe('network_error');
  });
});

describe('RS-02C2 theme & route parity', () => {
  const root = path.resolve(__dirname, '../..');
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  it('removes legacy /tracking links across both themes and links confirmation to /track-order', () => {
    expect(read('src/engine/templates/gadjet-store/GadjetStorefront.tsx')).not.toContain("'/tracking'");
    expect(read('src/engine/templates/gadjet-store/GadjetClient.tsx')).not.toContain("'/tracking'");
    expect(read('src/engine/templates/gadjet-store/GadjetStorefront.tsx')).toContain("'/track-order'");
    expect(read('src/engine/templates/modern-care/ModernCareStorefront.tsx')).toContain("'/track-order'");
    expect(read('src/engine/ui/commerce.tsx')).toContain('/track-order?reference=');
    expect(read('src/engine/ui/commerce.tsx')).toContain('fetchPublicOrderTracking');
  });

  it('shares useCatalogLoader and resolveRequestedVariant in both Modern-care and Gadjet-store', () => {
    const mc = read('src/engine/ui/ModernCareClient.tsx');
    const gs = read('src/engine/templates/gadjet-store/GadjetClient.tsx');
    expect(mc).toContain('useCatalogLoader');
    expect(gs).toContain('useCatalogLoader');
    expect(mc).toContain('resolveRequestedVariant');
    expect(gs).toContain('resolveRequestedVariant');
    expect(read('src/engine/ui/StorefrontPanels.tsx')).toContain('?variant=');
  });
});

describe('RS-02C2 effectivePriceMinor for discounted variants', () => {
  const DISCOUNTED_VARIANT_ID = '44444444-4444-4444-8444-444444444444';

  function makeDiscountedProduct(overrides: Partial<Product> = {}): Product {
    return makeProduct(54, {
      slug: 'discounted-linen-shirt',
      name: 'Discounted Linen Shirt',
      priceMinor: 2000,
      defaultVariantId: DISCOUNTED_VARIANT_ID,
      options: [
        {
          id: 'opt-size',
          name: 'Size',
          values: [{ id: 'm', value: 'Medium' }],
        },
      ],
      variants: [
        {
          id: DISCOUNTED_VARIANT_ID,
          sku: 'LIN-DISC',
          sellingPriceMinor: 2000,
          effectivePriceMinor: 1800,
          discountPercentage: 10,
          stockQuantity: 5,
          imageUrl: 'https://cdn.example/img/disc.jpg',
          optionValues: { Size: 'Medium' },
        },
      ],
      ...overrides,
    });
  }

  it('uses effectivePriceMinor in JSON-LD, product metadata, WhatsApp URL, bag, and checkout', () => {
    vi.stubEnv('STOREFRONT_MODE', 'api');
    const product = makeDiscountedProduct();
    const variant = product.variants![0];
    const snapshot = makeSnapshot([product]);
    const plan = assemblePage(snapshot, {
      kind: 'product',
      slug: product.slug,
      query: `variant=${DISCOUNTED_VARIANT_ID}`,
    })!;

    // Public product validation accepts optional non-negative integer effectivePriceMinor
    expect(() => assertPublicProduct(product, STORE_ID, 'USD')).not.toThrow();

    // Server-side share metadata & JSON-LD
    const meta = storefrontMetadata({ snapshot, plan }, false);
    expect(meta.other?.['product:price:amount']).toBe('18.00');
    const ld = buildProductJsonLd(snapshot, plan) as { offers: { price: string } };
    expect(ld.offers.price).toBe('18.00');

    // WhatsApp product inquiry link
    const wa = buildSellerWhatsAppProductUrl(
      { name: 'Test Boutique', phone: '+1 555-010-2020', currency: 'USD' },
      product,
      { variant, variantLabel: 'Size: Medium' },
    );
    expect(decodeURIComponent(wa!)).toContain('$18.00');
    expect(decodeURIComponent(wa!)).not.toContain('$20.00');

    // Bag line resolution
    const line = { productId: product.id, variantId: DISCOUNTED_VARIANT_ID, quantity: 2 };
    const bagDetails = resolveLineProductDetails(line, product, 'USD');
    expect(bagDetails.unitPriceMinor).toBe(1800);

    // Checkout line resolution (explicit variant)
    const checkoutExplicit = resolveCartLines([line], [product]);
    expect(checkoutExplicit.resolved[0]?.unitPriceMinor).toBe(1800);

    // Checkout line resolution (single purchasable variant without explicit variantId)
    const checkoutSingle = resolveCartLines([{ productId: product.id, quantity: 1 }], [product]);
    expect(checkoutSingle.resolved[0]?.unitPriceMinor).toBe(1800);

    // Checkout line resolution (out-of-stock variant still reports effective price)
    const oosProduct = makeDiscountedProduct({
      variants: [{ ...variant, stockQuantity: 0 }],
    });
    const checkoutOos = resolveCartLines([line], [oosProduct]);
    expect(checkoutOos.resolved[0]?.unitPriceMinor).toBe(1800);
    expect(checkoutOos.resolved[0]?.issue?.code).toBe('variant_unavailable');
  });

  it('falls back to sellingPriceMinor when effectivePriceMinor is omitted and rejects invalid values', () => {
    const product = makeDiscountedProduct({
      variants: [
        {
          id: DISCOUNTED_VARIANT_ID,
          sku: 'LIN-REG',
          sellingPriceMinor: 2000,
          stockQuantity: 5,
          optionValues: { Size: 'Medium' },
        },
      ],
    });
    const snapshot = makeSnapshot([product]);
    const plan = assemblePage(snapshot, {
      kind: 'product',
      slug: product.slug,
      query: `variant=${DISCOUNTED_VARIANT_ID}`,
    })!;

    const ld = buildProductJsonLd(snapshot, plan) as { offers: { price: string } };
    expect(ld.offers.price).toBe('20.00');

    const line = { productId: product.id, variantId: DISCOUNTED_VARIANT_ID, quantity: 1 };
    expect(resolveLineProductDetails(line, product, 'USD').unitPriceMinor).toBe(2000);
    expect(resolveCartLines([line], [product]).resolved[0]?.unitPriceMinor).toBe(2000);

    const badNeg = makeDiscountedProduct({
      variants: [{ ...product.variants![0], effectivePriceMinor: -100 }],
    });
    expect(() => assertPublicProduct(badNeg, STORE_ID, 'USD')).toThrow(/variant/i);

    const badFloat = makeDiscountedProduct({
      variants: [{ ...product.variants![0], effectivePriceMinor: 18.5 }],
    });
    expect(() => assertPublicProduct(badFloat, STORE_ID, 'USD')).toThrow(/variant/i);
  });
});
