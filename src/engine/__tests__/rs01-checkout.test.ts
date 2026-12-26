import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
import { assemblePage } from '../assemble';
import { formatMinorAmount } from '../money';
import { MOCK_STORES } from '../mock-data';
import { THEME_DEFAULTS } from '../theme-registry';
import type { Product, StorefrontSnapshot } from '../types';
import { previewCartTotals } from '../ui/cart-offers';
import {
  acceptDeliveryRequest,
  buildCheckoutSignature,
  buildQuoteFingerprint,
  clearCheckoutAttempt,
  clearPendingDeliveryRequest,
  compareQuotes,
  declineDeliveryRequest,
  deliveryReasonLabel,
  fetchDeliveryRequest,
  fetchQuote,
  parseStorefrontQuote,
  PENDING_DELIVERY_MESSAGE,
  readCheckoutAttempt,
  readPendingDeliveryRequest,
  readSavedOrderReceipt,
  receiptFromCheckoutResponse,
  resolveAttemptKey,
  resolveCartLines,
  resolveDeliveryRequestAttemptKey,
  submitCheckout,
  submitDeliveryRequest,
  taxLabel,
  writeCheckoutAttempt,
  writeDeliveryRequestAttempt,
  writePendingDeliveryRequest,
  writeSavedOrderReceipt,
  type StorefrontQuote,
} from '../ui/checkout-logic';
import { BagTotals } from '../ui/StorefrontPanels';
import { CartPage, CheckoutPage, ConfirmationPage } from '../ui/commerce';
import { cartKey, writeCart } from '../ui/cart-state';

const fixturesQuoteReady: StorefrontQuote = {
  status: 'ready',
  currency: 'USD',
  lineItems: [
    {
      productId: '1779f0c2-4fbb-4717-a23d-85e728623978',
      variantId: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae',
      quantity: 1,
      unitPrice: 10000,
      lineTotalMinor: 10000,
    },
  ],
  subtotalMinor: 10000,
  discountMinor: 1000,
  shippingMinor: 800,
  taxMode: 'exclusive',
  taxRateBps: 500,
  taxMinor: 450,
  totalMinor: 10250,
  deliveryReason: 'fallback',
  promoApplied: { code: 'SAVE', discountMinor: 1000 },
};

const fixturesQuoteChanged: StorefrontQuote = {
  ...fixturesQuoteReady,
  shippingMinor: 1000,
  totalMinor: 10450,
};

const fixturesReviewQuote: StorefrontQuote = {
  ...fixturesQuoteReady,
  status: 'requires_review',
  shippingMinor: null,
  totalMinor: null,
  deliveryReason: 'unknown_zone',
};

const fixturesSellerOfferQuote: StorefrontQuote = {
  ...fixturesQuoteReady,
  shippingMinor: 1000,
  totalMinor: 10450,
  deliveryReason: 'seller_quote',
};

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: '1779f0c2-4fbb-4717-a23d-85e728623978',
    storeId: 'store-a',
    slug: 'demo-item',
    name: 'Demo Item',
    description: 'Description',
    priceMinor: 10000,
    currency: 'USD',
    image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80'],
    collectionId: 'col-1',
    defaultVariantId: 'var-1',
    available: true,
    variants: [
      { id: 'var-1', sellingPriceMinor: 9000, stockQuantity: 5, optionValues: { Size: 'S' } },
      { id: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae', sellingPriceMinor: 10000, stockQuantity: 3, optionValues: { Size: 'L' } },
    ],
    ...overrides,
  };
}

function makeMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    removeItem: (k: string) => {
      data.delete(k);
    },
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('RS-01D pricing, totals, and quote parsing', () => {
  it('preserves null shippingMinor and totalMinor instead of coercing unknown delivery to free', () => {
    const totals = previewCartTotals(10000, {
      subtotalMinor: 10000,
      discountMinor: 1000,
      shippingMinor: null,
      taxMinor: 450,
      totalMinor: null,
    });
    expect(totals.shippingMinor).toBeNull();
    expect(totals.totalMinor).toBeNull();

    const html = renderToStaticMarkup(
      createElement(BagTotals, {
        subtotalMinor: 10000,
        currency: 'USD',
        quote: totals,
      }),
    );
    expect(html).toContain('Pending quote');
    expect(html).not.toContain('Free');
  });

  it('parses ready, needs_location, requires_review, and blocked quotes strictly', () => {
    expect(parseStorefrontQuote(fixturesQuoteReady)).toMatchObject({
      status: 'ready',
      shippingMinor: 800,
      totalMinor: 10250,
      taxMinor: 450,
      taxMode: 'exclusive',
      taxRateBps: 500,
    });
    expect(parseStorefrontQuote(fixturesReviewQuote)).toMatchObject({
      status: 'requires_review',
      shippingMinor: null,
      totalMinor: null,
      deliveryReason: 'unknown_zone',
    });
    expect(
      parseStorefrontQuote({
        ...fixturesQuoteReady,
        status: 'needs_location',
        shippingMinor: 0,
        totalMinor: 9450,
        deliveryReason: 'location_required',
      }),
    ).toMatchObject({
      status: 'needs_location',
      shippingMinor: null,
      totalMinor: null,
    });
    expect(
      parseStorefrontQuote({
        ...fixturesQuoteReady,
        status: 'blocked',
        deliveryReason: 'excluded_zone',
      }),
    ).toMatchObject({
      status: 'blocked',
      shippingMinor: null,
      totalMinor: null,
    });
    // Fail closed if a ready quote lacks totalMinor or shippingMinor.
    expect(parseStorefrontQuote({ ...fixturesQuoteReady, shippingMinor: null })).toBeNull();
    expect(parseStorefrontQuote({ ...fixturesQuoteReady, totalMinor: null })).toBeNull();
    expect(parseStorefrontQuote({ ...fixturesQuoteReady, currency: 'invalid' })).toBeNull();
  });

  it('detects quote drift including equal total with changed components', () => {
    expect(compareQuotes(fixturesQuoteReady, fixturesQuoteReady)).toEqual({ equal: true, changes: [] });

    const feeDrift = compareQuotes(fixturesQuoteReady, fixturesQuoteChanged);
    expect(feeDrift.equal).toBe(false);
    expect(feeDrift.changes).toContain('delivery fee');
    expect(feeDrift.changes).toContain('total');

    // Equal total (10250), but discount and shipping shifted by 200 each.
    const sameTotalChangedParts: StorefrontQuote = {
      ...fixturesQuoteReady,
      discountMinor: 800,
      shippingMinor: 600,
      totalMinor: 10250,
    };
    const sameTotalDiff = compareQuotes(fixturesQuoteReady, sameTotalChangedParts);
    expect(sameTotalDiff.equal).toBe(false);
    expect(sameTotalDiff.changes).toEqual(expect.arrayContaining(['discount', 'delivery fee']));

    // Tax mode change with same total.
    const taxModeDiff = compareQuotes(fixturesQuoteReady, {
      ...fixturesQuoteReady,
      taxMode: 'inclusive',
    });
    expect(taxModeDiff.equal).toBe(false);
    expect(taxModeDiff.changes).toContain('tax mode');

    // Currency change.
    const currencyDiff = compareQuotes(fixturesQuoteReady, {
      ...fixturesQuoteReady,
      currency: 'NGN',
    });
    expect(currencyDiff.equal).toBe(false);
    expect(currencyDiff.changes).toContain('currency');
  });

  it('formats minor units and tax/delivery labels accurately', () => {
    expect(formatMinorAmount(1999, 'USD')).toBe('$19.99');
    expect(formatMinorAmount(25, 'USD')).toBe('$0.25');
    expect(taxLabel('inclusive', 500)).toBe('Tax included (5%)');
    expect(taxLabel('exclusive', 500)).toBe('Tax added (5%)');
    expect(taxLabel('disabled', 0)).toBe('Tax (not charged)');
    expect(taxLabel(null, null)).toBeNull();
    expect(deliveryReasonLabel('fallback')).toBe('Standard delivery fee');
    expect(deliveryReasonLabel('pickup')).toBe('Store pickup');
    expect(deliveryReasonLabel('threshold')).toBe('Free delivery threshold applied');
    expect(deliveryReasonLabel('seller_quote')).toBe('Seller delivery quote');
    expect(deliveryReasonLabel('zone', 'Ikeja zone')).toBe('Ikeja zone');
  });
});

describe('RS-01D cart line resolution (no partial checkout, no silent variant substitution)', () => {
  it('blocks missing products, unavailable products, invalid variants, out-of-stock variants, and ambiguous omitted variants', () => {
    const multiVariant = makeProduct();
    const unavailable = makeProduct({ id: 'p-unavail', available: false, variants: [] });
    const singleVariant = makeProduct({
      id: 'p-single',
      variants: [{ id: 'only-v', sellingPriceMinor: 5000, stockQuantity: 2, optionValues: {} }],
    });
    const outOfStockVariant = makeProduct({
      id: 'p-oos-var',
      variants: [{ id: 'oos-v', sellingPriceMinor: 5000, stockQuantity: 0, optionValues: {} }],
    });
    const variantless = makeProduct({ id: 'p-novar', variants: [], defaultVariantId: null });
    const catalog = [multiVariant, unavailable, singleVariant, outOfStockVariant, variantless];

    const res = resolveCartLines(
      [
        { productId: 'does-not-exist', quantity: 1 },
        { productId: unavailable.id, quantity: 1 },
        { productId: multiVariant.id, variantId: 'bogus-var', quantity: 1 },
        { productId: outOfStockVariant.id, variantId: 'oos-v', quantity: 1 },
        { productId: multiVariant.id, quantity: 1 }, // omitted variant on multi-variant product!
        { productId: singleVariant.id, quantity: 1 }, // allowed auto-select (only 1 purchasable)
        { productId: multiVariant.id, variantId: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae', quantity: 1 }, // explicit non-first
        { productId: variantless.id, quantity: 2 },
      ],
      catalog,
    );

    expect(res.canCheckout).toBe(false);
    expect(res.blockingIssues.map((i) => i.issue?.code)).toEqual([
      'missing_product',
      'product_unavailable',
      'invalid_variant',
      'variant_unavailable',
      'missing_variant',
    ]);
    expect(res.validItems).toHaveLength(3);
    expect(res.validItems[0].resolvedVariantId).toBe('only-v');
    expect(res.validItems[1].resolvedVariantId).toBe('4481bce7-9dd8-4f83-83fd-b0af0c8188ae');
    expect(res.validItems[1].unitPriceMinor).toBe(10000);
    expect(res.validItems[2].resolvedVariantId).toBeUndefined();
  });

  it('rejects a variantId passed for a variantless product', () => {
    const variantless = makeProduct({ id: 'p-novar', variants: [], defaultVariantId: null });
    const res = resolveCartLines([{ productId: 'p-novar', variantId: 'unexpected', quantity: 1 }], [variantless]);
    expect(res.canCheckout).toBe(false);
    expect(res.blockingIssues[0].issue?.code).toBe('invalid_variant');
  });
});

describe('RS-01D stable attempt keys, storage isolation, and receipt persistence', () => {
  const prevStorage = (globalThis as Record<string, unknown>).localStorage;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).localStorage = makeMemoryStorage();
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).localStorage = prevStorage;
  });

  it('reuses the same idempotencyKey across lost response, reload, and retry, and isolates stores', () => {
    const payload = {
      items: [{ productId: 'p1', variantId: 'v2', quantity: 1 }],
      promoCode: 'SAVE',
      shippingMethod: 'delivery' as const,
      deliveryArea: 'Lekki',
      address: '1 Example Street',
      customerName: 'Test Buyer',
      customerPhone: '+12025550115',
      customerEmail: 'buyer@example.com',
      paymentMethod: 'pod' as const,
      acceptedQuote: fixturesQuoteReady,
    };
    const sig = buildCheckoutSignature(payload);
    const first = resolveAttemptKey('store-a', sig, () => 'RS01-stable-key-1');
    expect(first).toEqual({ idempotencyKey: 'RS01-stable-key-1', reused: false });

    writeCheckoutAttempt('store-a', {
      idempotencyKey: first.idempotencyKey,
      payloadSignature: sig,
      payload: { ...payload, idempotencyKey: first.idempotencyKey },
      status: 'unknown',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Retry with identical signature reuses the exact same key.
    const retry = resolveAttemptKey('store-a', sig, () => 'SHOULD-NOT-BE-USED');
    expect(retry).toEqual({ idempotencyKey: 'RS01-stable-key-1', reused: true });

    // Changed payload while an uncertain attempt exists flags conflict instead of silently minting a new key.
    const changedSig = buildCheckoutSignature({ ...payload, deliveryArea: 'Ikeja' });
    const conflict = resolveAttemptKey('store-a', changedSig, () => 'NEW-KEY');
    expect(conflict.conflictWithPending?.idempotencyKey).toBe('RS01-stable-key-1');

    // Different store is strictly isolated.
    const otherStore = resolveAttemptKey('store-b', sig, () => 'STORE-B-KEY');
    expect(otherStore).toEqual({ idempotencyKey: 'STORE-B-KEY', reused: false });

    expect(readCheckoutAttempt('store-a')?.idempotencyKey).toBe('RS01-stable-key-1');
    clearCheckoutAttempt('store-a');
    expect(readCheckoutAttempt('store-a')).toBeNull();
  });

  it('reuses delivery request idempotency key and persists pending delivery requests across reload', () => {
    const first = resolveDeliveryRequestAttemptKey('store-a', 'sig-1', () => 'DEL-REQ-KEY-1');
    writeDeliveryRequestAttempt('store-a', {
      idempotencyKey: first.idempotencyKey,
      payloadSignature: 'sig-1',
      status: 'unknown',
      createdAt: new Date().toISOString(),
    });
    expect(resolveDeliveryRequestAttemptKey('store-a', 'sig-1', () => 'OTHER')).toEqual({
      idempotencyKey: 'DEL-REQ-KEY-1',
      reused: true,
    });

    writePendingDeliveryRequest('store-a', {
      status: 'awaiting_seller',
      requestId: 'example-request-1',
      buyerToken: 'tok-abc',
      version: 1,
      orderCreated: false,
      quote: fixturesReviewQuote,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(readPendingDeliveryRequest('store-a')).toMatchObject({
      requestId: 'example-request-1',
      buyerToken: 'tok-abc',
      status: 'awaiting_seller',
      orderCreated: false,
    });
    clearPendingDeliveryRequest('store-a');
    expect(readPendingDeliveryRequest('store-a')).toBeNull();
  });

  it('preserves unknown historical tax as null and known disabled tax as zero', () => {
    const historical = receiptFromCheckoutResponse({
      orderNumber: 'ORD-OLD',
      currency: 'USD',
      subtotalMinor: 10000,
      discountMinor: 0,
      shippingMinor: 500,
      taxMode: null,
      taxMinor: null,
      totalMinor: 10500,
    });
    expect(historical?.taxMode).toBeNull();
    expect(historical?.taxMinor).toBeNull();

    const disabledTax = receiptFromCheckoutResponse({
      orderNumber: 'ORD-NEW',
      currency: 'NGN',
      subtotalMinor: 10000,
      discountMinor: 1000,
      shippingMinor: 800,
      taxMode: 'disabled',
      taxRateBps: 0,
      taxMinor: 0,
      totalMinor: 9800,
    });
    expect(disabledTax?.currency).toBe('NGN');
    expect(disabledTax?.taxMode).toBe('disabled');
    expect(disabledTax?.taxMinor).toBe(0);
    expect(disabledTax?.totalMinor).toBe(9800);

    writeSavedOrderReceipt('store-a', disabledTax!);
    expect(readSavedOrderReceipt('store-a')?.orderNumber).toBe('ORD-NEW');
  });

  it('changes quote fingerprint when shippingMethod, area, zone, address, promo, or variant changes', () => {
    const base = {
      items: [{ productId: 'p1', variantId: 'v1', quantity: 1 }],
      promoCode: 'SAVE',
      shippingMethod: 'delivery' as const,
      deliveryArea: 'Lekki',
      address: '1 Example Street',
    };
    const fpBase = buildQuoteFingerprint(base);
    expect(buildQuoteFingerprint({ ...base, shippingMethod: 'pickup' })).not.toBe(fpBase);
    expect(buildQuoteFingerprint({ ...base, deliveryArea: 'Ikeja' })).not.toBe(fpBase);
    expect(buildQuoteFingerprint({ ...base, deliveryZoneId: 'z1' })).not.toBe(fpBase);
    expect(buildQuoteFingerprint({ ...base, promoCode: 'OTHER' })).not.toBe(fpBase);
    expect(buildQuoteFingerprint({ ...base, items: [{ productId: 'p1', variantId: 'v2', quantity: 1 }] })).not.toBe(fpBase);
  });
});

describe('RS-01D RS-01B API contract integration (mocked fetchImpl)', () => {
  it('calls /quote with shippingMethod, deliveryArea, deliveryZoneId, promoCode, and variantId', async () => {
    let seenUrl = '';
    let seenBody: Record<string, unknown> | null = null;
    const result = await fetchQuote(
      'https://api.test',
      'store-1',
      {
        items: [{ productId: '1779f0c2-4fbb-4717-a23d-85e728623978', variantId: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae', quantity: 1 }],
        promoCode: 'SAVE',
        shippingMethod: 'delivery',
        deliveryArea: 'Lekki',
        deliveryZoneId: 'z1',
        address: '1 Example Street, Lekki',
      },
      {
        fetchImpl: async (url, init) => {
          seenUrl = String(url);
          seenBody = JSON.parse(String(init?.body));
          return jsonResponse(fixturesQuoteReady, 200);
        },
      },
    );
    expect(seenUrl).toBe('https://api.test/api/v1/public/storefronts/store-1/quote');
    expect(seenBody).toMatchObject({
      shippingMethod: 'delivery',
      deliveryArea: 'Lekki',
      deliveryZoneId: 'z1',
      promoCode: 'SAVE',
    });
    expect(result).toMatchObject({ ok: true, quote: { totalMinor: 10250, shippingMinor: 800, taxMinor: 450 } });
  });

  it('handles checkout 201 replay, 409 QUOTE_CHANGED, 409 IDEMPOTENCY_CONFLICT, 409 REQUIRES_DELIVERY_REVIEW, and lost response', async () => {
    const basePayload = {
      items: [{ productId: '1779f0c2-4fbb-4717-a23d-85e728623978', variantId: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae', quantity: 1 }],
      promoCode: 'SAVE',
      shippingMethod: 'delivery' as const,
      deliveryArea: 'Lekki',
      address: '1 Example Street, Lekki',
      customerName: 'Test Buyer',
      customerPhone: '+12025550115',
      paymentMethod: 'pod' as const,
      idempotencyKey: 'RS01-sample-purchase-01',
      acceptedQuote: fixturesQuoteReady,
    };

    const okRes = await submitCheckout('https://api.test', 'store-1', basePayload, {
      fetchImpl: async () =>
        jsonResponse(
          {
            orderNumber: 'ORD-1001',
            totalMinor: 10250,
            subtotalMinor: 10000,
            discountMinor: 1000,
            shippingMinor: 800,
            taxMode: 'exclusive',
            taxRateBps: 500,
            taxMinor: 450,
            deliveryReason: 'fallback',
            currency: 'USD',
            status: 'confirmed',
            paymentStatus: 'unpaid',
            paymentMethod: 'pod',
            items: fixturesQuoteReady.lineItems,
            replayed: true,
          },
          201,
        ),
    });
    expect(okRes.ok).toBe(true);
    if (!okRes.ok||!okRes.receipt)throw Error("Expected confirmed order, not request");
    if (okRes.ok&&okRes.receipt) {
      expect(okRes.receipt.orderNumber).toBe('ORD-1001');
      expect(okRes.receipt.replayed).toBe(true);
      expect(okRes.receipt.totalMinor).toBe(10250);
      expect(okRes.receipt.taxMode).toBe('exclusive');
      expect(okRes.receipt.paymentStatus).toBe('unpaid');
    }

    const awaiting=await submitCheckout('https://api.test','store-1',{...basePayload,acceptedQuote:{...fixturesQuoteReady,manualAcceptanceRequired:true}},{
      fetchImpl:async(_url,init)=>{expect(JSON.parse(String(init?.body)).acceptedQuote.manualAcceptanceRequired).toBe(true);return jsonResponse({status:'awaiting_seller_acceptance',requestId:'request-1',buyerToken:'private-token',version:1,orderCreated:false,quote:{...fixturesQuoteReady,manualAcceptanceRequired:true}},201);}
    });
    expect(awaiting).toMatchObject({ok:true,request:{requestId:'request-1',status:'awaiting_seller_acceptance',orderCreated:false,quote:{manualAcceptanceRequired:true}}});
    expect(awaiting.ok&&awaiting.receipt).toBeUndefined();

    const changedRes = await submitCheckout('https://api.test', 'store-1', basePayload, {
      fetchImpl: async () =>
        jsonResponse({ code: 'QUOTE_CHANGED', message: 'Delivery fee updated', quote: fixturesQuoteChanged }, 409),
    });
    expect(changedRes).toMatchObject({
      ok: false,
      kind: 'quote_changed',
      quote: { totalMinor: 10450, shippingMinor: 1000 },
    });

    const reviewRes = await submitCheckout('https://api.test', 'store-1', basePayload, {
      fetchImpl: async () =>
        jsonResponse({ code: 'REQUIRES_DELIVERY_REVIEW', message: PENDING_DELIVERY_MESSAGE, quote: fixturesReviewQuote }, 409),
    });
    expect(reviewRes).toMatchObject({
      ok: false,
      kind: 'requires_delivery_review',
      quote: { status: 'requires_review', shippingMinor: null, totalMinor: null },
    });

    const conflictRes = await submitCheckout('https://api.test', 'store-1', basePayload, {
      fetchImpl: async () => jsonResponse({ code: 'IDEMPOTENCY_CONFLICT', message: 'Key reused' }, 409),
    });
    expect(conflictRes).toMatchObject({ ok: false, kind: 'idempotency_conflict' });

    const lostRes = await submitCheckout('https://api.test', 'store-1', basePayload, {
      fetchImpl: async () => {
        throw new Error('Network disconnected');
      },
    });
    expect(lostRes.ok).toBe(false);
    if (!lostRes.ok) expect(lostRes.kind).toBe('uncertain');
  });

  it('exercises pending delivery request create -> refresh -> version conflict -> accept replay -> decline', async () => {
    const created = await submitDeliveryRequest(
      'https://api.test',
      'store-1',
      {
        items: [{ productId: '1779f0c2-4fbb-4717-a23d-85e728623978', variantId: '4481bce7-9dd8-4f83-83fd-b0af0c8188ae', quantity: 1 }],
        shippingMethod: 'delivery',
        deliveryArea: 'Lekki',
        address: '1 Example Street',
        customerName: 'Test Buyer',
        customerPhone: '+12025550115',
        paymentMethod: 'pod',
        idempotencyKey: 'DEL-1',
      },
      {
        fetchImpl: async () =>
          jsonResponse(
            {
              status: 'awaiting_seller',
              requestId: 'example-request-1',
              buyerToken: 'tok-xyz',
              version: 1,
              orderCreated: false,
              message: PENDING_DELIVERY_MESSAGE,
              quote: fixturesReviewQuote,
              replayed: false,
            },
            201,
          ),
      },
    );
    expect(created).toMatchObject({
      ok: true,
      request: { status: 'awaiting_seller', requestId: 'example-request-1', buyerToken: 'tok-xyz', version: 1, orderCreated: false },
    });

    let getUrl = '';
    const refreshed = await fetchDeliveryRequest('https://api.test', 'store-1', 'example-request-1', 'tok-xyz', undefined, {
      fetchImpl: async (url) => {
        getUrl = String(url);
        return jsonResponse(
          {
            status: 'awaiting_buyer',
            requestId: 'example-request-1',
            buyerToken: 'tok-xyz',
            version: 2,
            orderCreated: false,
            quote: fixturesSellerOfferQuote,
          },
          200,
        );
      },
    });
    expect(getUrl).toBe('https://api.test/api/v1/public/storefronts/store-1/delivery-requests/example-request-1?buyerToken=tok-xyz');
    expect(refreshed).toMatchObject({
      ok: true,
      request: { status: 'awaiting_buyer', version: 2, quote: { totalMinor: 10450, deliveryReason: 'seller_quote' } },
    });

    const versionConflict = await acceptDeliveryRequest(
      'https://api.test',
      'store-1',
      'example-request-1',
      { buyerToken: 'tok-xyz', version: 1, acceptedQuote: fixturesSellerOfferQuote, idempotencyKey: 'ACC-1' },
      {
        fetchImpl: async () =>
          jsonResponse({ code: 'VERSION_CONFLICT', version: 3, quote: fixturesSellerOfferQuote, message: 'Stale version' }, 409),
      },
    );
    expect(versionConflict).toMatchObject({ ok: false, kind: 'version_conflict', version: 3 });

    const accepted = await acceptDeliveryRequest(
      'https://api.test',
      'store-1',
      'example-request-1',
      { buyerToken: 'tok-xyz', version: 2, acceptedQuote: fixturesSellerOfferQuote, idempotencyKey: 'ACC-1' },
      {
        fetchImpl: async () =>
          jsonResponse(
            {
              orderNumber: 'ORD-2002',
              currency: 'USD',
              subtotalMinor: 10000,
              discountMinor: 1000,
              shippingMinor: 1000,
              taxMode: 'exclusive',
              taxRateBps: 500,
              taxMinor: 450,
              totalMinor: 10450,
              deliveryReason: 'seller_quote',
              paymentStatus: 'unpaid',
              paymentMethod: 'pod',
              replayed: true,
            },
            200,
          ),
      },
    );
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.receipt.orderNumber).toBe('ORD-2002');
      expect(accepted.receipt.totalMinor).toBe(10450);
      expect(accepted.receipt.replayed).toBe(true);
    }

    const declined = await declineDeliveryRequest(
      'https://api.test',
      'store-1',
      'example-request-1',
      { buyerToken: 'tok-xyz', version: 2, reason: 'Too high' },
      { fetchImpl: async () => jsonResponse({ status: 'declined', message: 'Declined' }, 200) },
    );
    expect(declined).toMatchObject({ ok: true, status: 'declined' });
  });

  it('parses sellerOffer.quote and initialQuote and preserves converted status on GET /delivery-requests/:id', async () => {
    const sellerQuoted = await fetchDeliveryRequest(
      'https://api.test',
      'store-1',
      'req-seller-offer',
      'tok-offer',
      undefined,
      {
        fetchImpl: async () =>
          jsonResponse(
            {
              requestId: 'req-seller-offer',
              status: 'awaiting_buyer',
              version: 2,
              orderCreated: false,
              orderNumber: null,
              initialQuote: fixturesReviewQuote,
              sellerOffer: {
                version: 2,
                deliveryFeeMinor: 1000,
                quotedAt: '2026-12-23T12:00:00.000Z',
                quote: fixturesSellerOfferQuote,
              },
            },
            200,
          ),
      },
    );
    expect(sellerQuoted.ok).toBe(true);
    if (sellerQuoted.ok) {
      expect(sellerQuoted.request.status).toBe('awaiting_buyer');
      expect(sellerQuoted.request.quote).toMatchObject({
        status: 'ready',
        shippingMinor: 1000,
        totalMinor: 10450,
        deliveryReason: 'seller_quote',
      });
    }

    const initialOnly = await fetchDeliveryRequest(
      'https://api.test',
      'store-1',
      'req-initial-only',
      'tok-init',
      undefined,
      {
        fetchImpl: async () =>
          jsonResponse(
            {
              requestId: 'req-initial-only',
              status: 'awaiting_seller',
              version: 1,
              orderCreated: false,
              orderNumber: null,
              initialQuote: fixturesReviewQuote,
              sellerOffer: null,
            },
            200,
          ),
      },
    );
    expect(initialOnly.ok).toBe(true);
    if (initialOnly.ok) {
      expect(initialOnly.request.status).toBe('awaiting_seller');
      expect(initialOnly.request.quote).toMatchObject({
        status: 'requires_review',
        subtotalMinor: 10000,
        shippingMinor: null,
        totalMinor: null,
      });
    }

    const converted = await fetchDeliveryRequest(
      'https://api.test',
      'store-1',
      'req-converted',
      'tok-conv',
      { status: 'awaiting_buyer', version: 2, quote: null },
      {
        fetchImpl: async () =>
          jsonResponse(
            {
              requestId: 'req-converted',
              status: 'converted',
              version: 3,
              orderCreated: true,
              orderNumber: 'ORD-3003',
              initialQuote: fixturesReviewQuote,
              sellerOffer: {
                version: 2,
                deliveryFeeMinor: 1000,
                quotedAt: '2026-12-23T12:00:00.000Z',
                quote: fixturesSellerOfferQuote,
              },
            },
            200,
          ),
      },
    );
    expect(converted.ok).toBe(true);
    if (converted.ok) {
      expect(converted.request.status).toBe('converted');
      expect(converted.request.orderCreated).toBe(true);
      expect(converted.request.orderNumber).toBe('ORD-3003');
      expect(converted.request.version).toBe(3);
      expect(converted.request.quote).toMatchObject({
        status: 'ready',
        totalMinor: 10450,
        deliveryReason: 'seller_quote',
      });
    }

    // Converted status also round-trips cleanly through localStorage persistence.
    const prevStorage = (globalThis as Record<string, unknown>).localStorage;
    const mem = makeMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    try {
      if (converted.ok) {
        writePendingDeliveryRequest('store-conv', converted.request);
        expect(readPendingDeliveryRequest('store-conv')).toMatchObject({
          requestId: 'req-converted',
          status: 'converted',
          orderCreated: true,
          orderNumber: 'ORD-3003',
        });
      }
    } finally {
      (globalThis as Record<string, unknown>).localStorage = prevStorage;
    }
  });
});

describe('RS-01D shared checkout renders across both Modern-care and Gadjet-store themes', () => {
  it('assembles checkout, cart, and confirmation routes for both themes and uses shared components', () => {
    const modern = structuredClone(MOCK_STORES['maison-petit']);
    const gadjet: StorefrontSnapshot = structuredClone(MOCK_STORES['maison-petit']);
    gadjet.config.themeId = 'gadjet-store';
    gadjet.config.tokens = THEME_DEFAULTS['gadjet-store'];

    expect(assemblePage(modern, { kind: 'checkout' })?.themeId).toBe('modern-care');
    expect(assemblePage(gadjet, { kind: 'checkout' })?.themeId).toBe('gadjet-store');
    expect(assemblePage(modern, { kind: 'confirmation' })?.route.kind).toBe('confirmation');
    expect(assemblePage(gadjet, { kind: 'confirmation' })?.route.kind).toBe('confirmation');

    const checkoutHtml = renderToStaticMarkup(
      createElement(CheckoutPage, {
        storeId: modern.merchant.id,
        products: modern.products,
        basePath: '/stores/maison-petit',
        demo: true,
        currency: 'USD',
        payOnlineEnabled: false,
        payOnDeliveryEnabled: false,
        allowPickup: true,
      }),
    );
    expect(checkoutHtml).toContain('Demo checkout');

    const inclusiveTaxHtml = renderToStaticMarkup(
      createElement(BagTotals, {
        subtotalMinor: 10000,
        currency: 'USD',
        quote: {
          subtotalMinor: 10000,
          discountMinor: 0,
          shippingMinor: 0,
          taxMode: 'inclusive',
          taxRateBps: 500,
          taxMinor: 476,
          totalMinor: 10000,
          deliveryReason: 'pickup',
        },
      }),
    );
    expect(inclusiveTaxHtml).toContain('Tax included (5%)');
    expect(inclusiveTaxHtml).toContain('Store pickup');
    expect(inclusiveTaxHtml).toContain('$4.76');
    expect(inclusiveTaxHtml).toContain('$100.00');

    const exclusiveTaxHtml = renderToStaticMarkup(
      createElement(BagTotals, {
        subtotalMinor: 10000,
        currency: 'USD',
        quote: {
          subtotalMinor: 10000,
          discountMinor: 1000,
          shippingMinor: 800,
          taxMode: 'exclusive',
          taxRateBps: 500,
          taxMinor: 450,
          totalMinor: 10250,
          deliveryReason: 'fallback',
          promoApplied: { code: 'SAVE', discountMinor: 1000 },
        },
      }),
    );
    expect(exclusiveTaxHtml).toContain('Tax added (5%)');
    expect(exclusiveTaxHtml).toContain('Standard delivery fee');
    expect(exclusiveTaxHtml).toContain('SAVE');
    expect(exclusiveTaxHtml).toContain('$102.50');

    const cartHtml = renderToStaticMarkup(
      createElement(CartPage, {
        storeId: gadjet.merchant.id,
        products: gadjet.products,
        basePath: '/stores/maison-petit',
        currency: 'USD',
      }),
    );
    expect(cartHtml).toContain('Your Shopping Bag');

    const confirmHtml = renderToStaticMarkup(
      createElement(ConfirmationPage, {
        storeId: gadjet.merchant.id,
        basePath: '/stores/maison-petit',
        demo: false,
      }),
    );
    expect(confirmHtml).toContain('Checking order');

    // Confirm cartKey helper still isolates storage per tenant.
    const prevStorage = (globalThis as Record<string, unknown>).localStorage;
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const mem = makeMemoryStorage();
    (globalThis as Record<string, unknown>).localStorage = mem;
    (globalThis as Record<string, unknown>).window = { dispatchEvent: () => true };
    try {
      writeCart('modern-store', [{ productId: modern.products[0].id, quantity: 1 }]);
      writeCart('gadjet-store', [{ productId: gadjet.products[0].id, quantity: 2 }]);
      expect(mem.getItem(cartKey('modern-store'))).not.toBe(mem.getItem(cartKey('gadjet-store')));
    } finally {
      (globalThis as Record<string, unknown>).localStorage = prevStorage;
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  });
});
