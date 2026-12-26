/**
 * RS-02D Internal Money Audit — Storefront Engine Regression Suite
 *
 * Verifies buyer-side minor-unit formatting and quote parsing against
 * RS-02-Fixtures.json expectations.
 */
import { describe, expect, it } from 'vitest';
import { formatMinorAmount } from '../../src/engine/money';
import { parseStorefrontQuote } from '../../src/engine/ui/checkout-logic';

describe('RS-02D Storefront Engine Money Audit', () => {
  it('formats RS-02 fixtures with exact minor-unit scale across USD, NGN, and zero-decimal JPY', () => {
    expect(formatMinorAmount(1999, 'USD')).toBe('$19.99');
    expect(formatMinorAmount(25, 'USD')).toBe('$0.25');
    expect(formatMinorAmount(100050, 'NGN')).toBe('₦1,000.50');
    expect(formatMinorAmount(2024, 'USD')).toBe('$20.24');
    expect(formatMinorAmount(1500, 'JPY')).toBe('¥1,500');
  });

  it('rejects unsupported/invalid ISO currency codes loudly', () => {
    expect(() => formatMinorAmount(1999, 'INVALID')).toThrow();
  });

  it('parseStorefrontQuote accepts RS-02 integer minor-unit quote ($19.99 + $0.25 = $20.24)', () => {
    const parsed = parseStorefrontQuote({
      status: 'ready',
      currency: 'USD',
      lineItems: [
        {
          productId: '01912a4c-8f92-7f32-84b2-29f109a000b1',
          variantId: '22222222-2222-4222-8222-222222222222',
          quantity: 1,
          unitPrice: 1999,
          lineTotalMinor: 1999,
        },
      ],
      subtotalMinor: 1999,
      discountMinor: 0,
      shippingMinor: 25,
      taxMode: 'disabled',
      taxRateBps: 0,
      taxMinor: 0,
      totalMinor: 2024,
      deliveryReason: 'flat',
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.totalMinor).toBe(2024);
    expect(parsed?.shippingMinor).toBe(25);
  });

  it('parseStorefrontQuote rejects float and negative minor-unit totals', () => {
    const base = {
      status: 'ready',
      currency: 'USD',
      lineItems: [],
      subtotalMinor: 1999,
      discountMinor: 0,
      shippingMinor: 25,
      taxMode: 'disabled',
      taxRateBps: 0,
      taxMinor: 0,
      deliveryReason: 'flat',
    };

    expect(parseStorefrontQuote({ ...base, totalMinor: 20.24 })).toBeNull();
    expect(parseStorefrontQuote({ ...base, totalMinor: -1 })).toBeNull();
    expect(parseStorefrontQuote({ ...base, subtotalMinor: 19.99, totalMinor: 2024 })).toBeNull();
  });
});
