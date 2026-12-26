export type CartOffers = { promoCode: string | null; giftNote: string };

export interface QuoteTotals {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number | null;
  taxMinor: number | null;
  totalMinor: number | null;
  taxMode?: 'disabled' | 'exclusive' | 'inclusive' | null;
  taxRateBps?: number | null;
  deliveryReason?: string | null;
  deliveryLabel?: string | null;
  promoApplied?: { code: string; discountMinor: number } | null;
}

const emptyOffers: CartOffers = { promoCode: null, giftNote: '' };
const key = (storeId: string) => `rooqx:cart-offers:${storeId}:v1`;

export function readCartOffers(storeId: string): CartOffers {
  if (typeof window === 'undefined') return emptyOffers;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(storeId)) || 'null');
    if (!value || typeof value !== 'object') return emptyOffers;
    const record = value as Record<string, unknown>;
    const rawCode = typeof record.promoCode === 'string' ? record.promoCode.trim().toUpperCase() : '';
    return {
      promoCode: rawCode && rawCode.length <= 40 ? rawCode : null,
      giftNote: typeof record.giftNote === 'string' ? record.giftNote.slice(0, 250) : '',
    };
  } catch {
    return emptyOffers;
  }
}

export function writeCartOffers(storeId: string, offers: CartOffers): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key(storeId), JSON.stringify(offers));
  window.dispatchEvent(new CustomEvent('rooqx:cart-offers-updated', { detail: storeId }));
}

export function resolvePromoCode(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  return normalized.length > 0 && normalized.length <= 40 ? normalized : null;
}

export function previewCartTotals(subtotalMinor: number, quote?: Partial<QuoteTotals> | null): QuoteTotals {
  if (quote) {
    const shippingMinor =
      quote.shippingMinor === null
        ? null
        : typeof quote.shippingMinor === 'number'
          ? quote.shippingMinor
          : 0;
    const totalMinor =
      quote.totalMinor === null
        ? null
        : typeof quote.totalMinor === 'number'
          ? Math.max(0, quote.totalMinor)
          : null;
    const taxMinor =
      quote.taxMinor === null
        ? null
        : typeof quote.taxMinor === 'number'
          ? quote.taxMinor
          : 0;
    return {
      subtotalMinor: typeof quote.subtotalMinor === 'number' ? quote.subtotalMinor : subtotalMinor,
      discountMinor: typeof quote.discountMinor === 'number' ? quote.discountMinor : 0,
      shippingMinor,
      taxMinor,
      totalMinor,
      taxMode: quote.taxMode ?? null,
      taxRateBps: quote.taxRateBps ?? null,
      deliveryReason: quote.deliveryReason ?? null,
      deliveryLabel: quote.deliveryLabel ?? null,
      promoApplied: quote.promoApplied ?? null,
    };
  }
  return {
    subtotalMinor,
    discountMinor: 0,
    shippingMinor: 0,
    taxMinor: 0,
    totalMinor: Math.max(0, subtotalMinor),
  };
}
