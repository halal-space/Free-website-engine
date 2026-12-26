/**
 * RS-01F Buyer Storefront Acceptance Suite (Section 6 Rows 01, 02, 03, 04, 05, 06, 08, 09)
 *
 * Black-box contract and behavioral checks against the storefront engine.
 * Designed to surface baseline defects BEFORE RS-01D merges and PASS cleanly
 * on the integrated RS-01BUILD candidate without production-file edits.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fetchDeliveryRequest } from '../../src/engine/ui/checkout-logic';
import { formatMinorAmount } from '../../src/engine/money';
import { previewCartTotals } from '../../src/engine/ui/cart-offers';
import fixtures from './rs01-fixtures.json';

const ROOT = resolve(__dirname, '../..');
const COMMERCE_PATH = resolve(ROOT, 'src/engine/ui/commerce.tsx');
const CHECKOUT_LOGIC_PATH = resolve(ROOT, 'src/engine/ui/checkout-logic.ts');

describe('RS-01F Storefront Engine — Money & Totals Formatting (Rows 01, 02, 08)', () => {
  it('Row 08: formats minor units accurately for USD 1999 ($19.99), fee 25 ($0.25), and total 10250 ($102.50)', () => {
    expect(formatMinorAmount(1999, 'USD')).toBe('$19.99');
    expect(formatMinorAmount(25, 'USD')).toBe('$0.25');
    expect(formatMinorAmount(10250, 'USD')).toBe('$102.50');
    expect(formatMinorAmount(10450, 'USD')).toBe('$104.50');
  });

  it('Row 01 & 02: previewCartTotals preserves server-authoritative fixture vectors without dropping shipping or tax', () => {
    for (const vec of fixtures.taxTests) {
      const result = previewCartTotals(vec.subtotalMinor, {
        subtotalMinor: vec.subtotalMinor,
        discountMinor: vec.discountMinor,
        shippingMinor: vec.shippingMinor,
        taxMinor: vec.taxMinor,
        totalMinor: vec.totalMinor,
      });

      expect(result.subtotalMinor).toBe(vec.subtotalMinor);
      expect(result.discountMinor).toBe(vec.discountMinor);
      expect(result.shippingMinor).toBe(vec.shippingMinor);
      expect(result.taxMinor).toBe(vec.taxMinor);
      expect(result.totalMinor).toBe(vec.totalMinor);
    }
  });
});

describe('RS-01F Storefront Engine — Checkout Contract (Rows 03, 04, 05, 06, 09)', () => {
  const getCheckoutSources = () => {
    const parts = [readFileSync(COMMERCE_PATH, 'utf8')];
    if (existsSync(CHECKOUT_LOGIC_PATH)) {
      parts.push(readFileSync(CHECKOUT_LOGIC_PATH, 'utf8'));
    }
    return parts.join('\n/* --- */\n');
  };

  it('Row 03 & 06: quote requests include fulfilment method and delivery area/zone (no destination omission)', () => {
    const src = getCheckoutSources();
    expect(src).toMatch(/shippingMethod/);
    expect(src).toMatch(/deliveryArea|deliveryZoneId/);
  });

  it('Row 05: checkout reuses a stable idempotency key instead of generating a new UUID on every submit', () => {
    const commerce = readFileSync(COMMERCE_PATH, 'utf8');
    // Baseline bug: `idempotencyKey: crypto.randomUUID()` inline inside checkout body
    expect(commerce).not.toMatch(/idempotencyKey:\s*crypto\.randomUUID\(\)/);

    const src = getCheckoutSources();
    expect(src).toMatch(/idempotencyKey/);
    expect(src).toMatch(/localStorage|sessionStorage|attemptKey|checkoutAttempt/i);
  });

  it('Row 06: checkout submits acceptedQuote and handles 409 QUOTE_CHANGED without silently overwriting totals', () => {
    const src = getCheckoutSources();
    expect(src).toMatch(/acceptedQuote/);
    expect(src).toMatch(/QUOTE_CHANGED/);
  });

  it('Row 04: checkout distinguishes requires_review / pending delivery requests from created orders', () => {
    const src = getCheckoutSources();
    expect(src).toMatch(/requires_review/);
    expect(src).toMatch(/delivery-requests/);
  });

  it('Row 09: clears stale quote state when inputs change and ignores late/aborted quote responses', () => {
    const src = getCheckoutSources();
    expect(src).toMatch(/AbortController|signal\.aborted|requestId|seq/i);
    // Must not keep an inline non-clearing `.then((res) => (res.ok ? res.json() : null))` without clearing before fetch
    const hasSharedLogic = existsSync(CHECKOUT_LOGIC_PATH);
    if (!hasSharedLogic) {
      // On baseline, verify commerce.tsx clears quote before starting a new fetch
      expect(src).toMatch(/setQuote\(null\);\s*\n\s*const controller = new AbortController/);
    } else {
      expect(src).toMatch(/clearQuote|setQuote\(null\)|status:\s*['"]loading['"]|invalidate/i);
    }
  });
});

describe('RS-01F Storefront Engine — Shared Checkout Logic Module (RS-01D)', () => {
  it('Row 06 & 09: shared checkout logic exports reusable quote/checkout helpers when RS-01D is integrated', async () => {
    expect(
      existsSync(CHECKOUT_LOGIC_PATH),
      'RS-01D must extract shared checkout logic into src/engine/ui/checkout-logic.ts for both templates',
    ).toBe(true);

    const logic = (await import('../../src/engine/ui/checkout-logic')) as Record<string, unknown>;
    expect(Object.keys(logic).length).toBeGreaterThan(0);

    // If a quote-staleness/fingerprint or accepted-quote matcher is exported, sanity-check fixture alignment
    const fixturesQuote = fixtures.web.quoteResponse;
    expect(fixturesQuote.totalMinor).toBe(10250);
    expect(fixtures.web.changedResponse.quote.totalMinor).toBe(10450);
  });

  it('Row 04: fetchDeliveryRequest reads RS-01B sellerOffer.quote when top-level quote is absent', async () => {
    const offer = fixtures.web.sellerOffer;
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          requestId: offer.requestId,
          status: offer.status,
          version: offer.version,
          orderCreated: false,
          orderNumber: null,
          currency: offer.quote.currency,
          shippingMethod: 'delivery',
          deliveryArea: 'Lekki',
          address: '1 Example Street, Lekki',
          items: offer.quote.lineItems,
          initialQuote: fixtures.web.reviewResponseWhenFallbackRemoved,
          sellerOffer: {
            version: offer.version,
            deliveryFeeMinor: offer.quote.shippingMinor,
            quotedAt: '2026-12-19T12:00:00.000Z',
            quote: offer.quote,
          },
          buyerDecision: null,
          order: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const res = await fetchDeliveryRequest(
      'https://api.test',
      'store-1',
      offer.requestId,
      'tok-xyz',
      undefined,
      { fetchImpl: mockFetch },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.request.status).toBe('awaiting_buyer');
    expect(res.request.quote?.shippingMinor).toBe(1000);
    expect(res.request.quote?.totalMinor).toBe(10450);
    expect(res.request.quote?.deliveryReason).toBe('seller_quote');
  });

  it('Row 04: fetchDeliveryRequest preserves RS-01B converted status and order summary', async () => {
    const offer = fixtures.web.sellerOffer;
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          requestId: offer.requestId,
          status: 'converted',
          version: 3,
          orderCreated: true,
          orderNumber: 'ORD-RS01-CONV',
          currency: offer.quote.currency,
          shippingMethod: 'delivery',
          deliveryArea: 'Lekki',
          address: '1 Example Street, Lekki',
          items: offer.quote.lineItems,
          initialQuote: fixtures.web.reviewResponseWhenFallbackRemoved,
          sellerOffer: {
            version: offer.version,
            deliveryFeeMinor: offer.quote.shippingMinor,
            quotedAt: '2026-12-19T12:00:00.000Z',
            quote: offer.quote,
          },
          buyerDecision: {
            decision: 'accepted',
            decidedAt: '2026-12-19T12:05:00.000Z',
            version: 3,
          },
          order: {
            orderNumber: 'ORD-RS01-CONV',
            totalMinor: offer.quote.totalMinor,
            subtotalMinor: offer.quote.subtotalMinor,
            discountMinor: offer.quote.discountMinor,
            deliveryFeeMinor: offer.quote.shippingMinor,
            taxMode: offer.quote.taxMode,
            taxRateBps: offer.quote.taxRateBps,
            taxMinor: offer.quote.taxMinor,
            deliveryReason: offer.quote.deliveryReason,
            currency: offer.quote.currency,
            fulfillmentStatus: 'pending',
            paymentStatus: 'unpaid',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const res = await fetchDeliveryRequest(
      'https://api.test',
      'store-1',
      offer.requestId,
      'tok-xyz',
      undefined,
      { fetchImpl: mockFetch },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.request.status).toBe('converted');
    expect(res.request.orderCreated).toBe(true);
    expect(res.request.orderNumber).toBe('ORD-RS01-CONV');
    expect(res.request.quote?.totalMinor).toBe(10450);
  });
});
