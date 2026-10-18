export type CartOffers = { promoCode: string | null; giftNote: string };

const emptyOffers: CartOffers = { promoCode: null, giftNote: '' };
const promoRates: Record<string, number> = {
  PETIT10: 10, WELCOME10: 10, MAISON15: 15, LUXURY15: 15,
};
const key = (storeId: string) => `rooqx:cart-offers:${storeId}:v1`;

export function readCartOffers(storeId: string): CartOffers {
  if (typeof window === 'undefined') return emptyOffers;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(storeId)) || 'null');
    if (!value || typeof value !== 'object') return emptyOffers;
    const record = value as Record<string, unknown>;
    return {
      promoCode: typeof record.promoCode === 'string' && promoRates[record.promoCode] ? record.promoCode : null,
      giftNote: typeof record.giftNote === 'string' ? record.giftNote.slice(0, 250) : '',
    };
  } catch { return emptyOffers; }
}

export function writeCartOffers(storeId: string, offers: CartOffers): void {
  localStorage.setItem(key(storeId), JSON.stringify(offers));
  window.dispatchEvent(new CustomEvent('rooqx:cart-offers-updated', { detail: storeId }));
}

export function resolvePromoCode(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  return promoRates[normalized] ? normalized : null;
}

export function previewCartTotals(subtotalMinor: number, promoCode: string | null) {
  const discountMinor = Math.round(subtotalMinor * (promoCode ? (promoRates[promoCode] || 0) / 100 : 0));
  const shippingMinor = subtotalMinor === 0 || subtotalMinor >= 7500 ? 0 : 950;
  return {
    subtotalMinor, discountMinor, shippingMinor,
    totalMinor: Math.max(0, subtotalMinor - discountMinor + shippingMinor),
    shippingNeededMinor: Math.max(0, 7500 - subtotalMinor),
    shippingProgress: Math.min(100, Math.round(subtotalMinor / 7500 * 100)),
  };
}
