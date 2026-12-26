import {parseBuyerPaymentSummary,type BuyerPaymentSummary} from './payment-logic';
export interface PublicTrackingItem {
  productName: string;
  variantLabel?: string | null;
  quantity: number;
  unitPriceMinor: number;
  imageUrl?: string | null;
}

export interface PublicTrackingEvent {
  status: string;
  note?: string | null;
  timestamp: string;
}

export interface PublicOrderTracking {
  orderNumber: string;
  fulfillmentStatus: string;
  handoverStatus?:"collected"|"dispatched"|null;
  paymentStatus: string;
  paymentSummary?:BuyerPaymentSummary|null;
  paymentMethod?: string | null;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor?: number | null;
  taxMinor?: number | null;
  totalMinor: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  items: PublicTrackingItem[];
  events: PublicTrackingEvent[];
}

export type TrackingLookupResult =
  | { ok: true; order: PublicOrderTracking }
  | { ok: false; kind: 'not_found' | 'validation_error' | 'network_error'; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asNonNegInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/**
 * Strictly projects only buyer-safe fields from the tracking API response.
 * Explicitly omits staff notes, proof images, customer email/phone/address, and unknown fields.
 */
export function parsePublicOrderTracking(raw: unknown): PublicOrderTracking | null {
  if (!isRecord(raw)) return null;
  const orderNumber = typeof raw.orderNumber === 'string' ? raw.orderNumber.trim() : '';
  const fulfillmentStatus = typeof raw.fulfillmentStatus === 'string' ? raw.fulfillmentStatus.trim() : '';
  const paymentStatus = typeof raw.paymentStatus === 'string' ? raw.paymentStatus.trim() : '';
  const currency = typeof raw.currency === 'string' ? raw.currency.trim().toUpperCase() : '';
  const subtotalMinor = asNonNegInt(raw.subtotalMinor);
  const discountMinor = asNonNegInt(raw.discountMinor) ?? 0;
  const totalMinor = asNonNegInt(raw.totalMinor);

  if (!orderNumber || !fulfillmentStatus || !paymentStatus || !/^[A-Z]{3}$/.test(currency)) return null;
  if (subtotalMinor === null || totalMinor === null) return null;

  const shippingMinor = raw.shippingMinor === null ? null : asNonNegInt(raw.shippingMinor);
  const taxMinor = raw.taxMinor === null ? null : asNonNegInt(raw.taxMinor);

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: PublicTrackingItem[] = [];
  for (const entry of rawItems) {
    if (!isRecord(entry)) continue;
    const productName = typeof entry.productName === 'string' ? entry.productName.trim() : '';
    const quantity = asNonNegInt(entry.quantity);
    const unitPriceMinor = asNonNegInt(entry.unitPriceMinor);
    if (!productName || !quantity || unitPriceMinor === null) continue;
    const imageUrl =
      typeof entry.imageUrl === 'string' && entry.imageUrl.startsWith('https://')
        ? entry.imageUrl
        : null;
    items.push({
      productName,
      variantLabel: typeof entry.variantLabel === 'string' ? entry.variantLabel.trim() : null,
      quantity,
      unitPriceMinor,
      imageUrl,
    });
  }

  const rawEvents = Array.isArray(raw.events)
    ? raw.events
    : Array.isArray(raw.timeline)
      ? raw.timeline
      : [];
  const events: PublicTrackingEvent[] = [];
  for (const entry of rawEvents) {
    if (!isRecord(entry)) continue;
    const status = typeof entry.status === 'string' ? entry.status.trim() : '';
    const timestamp = typeof entry.timestamp === 'string' ? entry.timestamp.trim() : '';
    if (!status || !timestamp) continue;
    events.push({
      status,
      timestamp,
    });
  }

  return {
    orderNumber,
    fulfillmentStatus,
    handoverStatus: raw.handoverStatus==="collected"&&fulfillmentStatus==="delivered"?"collected":raw.handoverStatus==="dispatched"&&fulfillmentStatus==="shipped"?"dispatched":null,
    paymentStatus,
    paymentSummary:parseBuyerPaymentSummary(raw.paymentSummary),
    paymentMethod: typeof raw.paymentMethod === 'string' ? raw.paymentMethod.trim() : null,
    currency,
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    items,
    events,
  };
}

export async function fetchPublicOrderTracking(
  backendUrl: string,
  storeId: string,
  orderNumber: string,
  options?: { fetchImpl?: typeof fetch; signal?: AbortSignal; timeoutMs?: number },
): Promise<TrackingLookupResult> {
  const cleanRef = orderNumber.trim().toUpperCase();
  if (!cleanRef || cleanRef.length < 4) {
    return {
      ok: false,
      kind: 'validation_error',
      message: 'Please enter a valid order reference.',
    };
  }
  if (!backendUrl || !storeId) {
    return {
      ok: false,
      kind: 'network_error',
      message: 'Order tracking is temporarily unavailable.',
    };
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 12000;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  options?.signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const url = `${backendUrl.replace(/\/$/, '')}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/orders/${encodeURIComponent(cleanRef)}/track`;

  try {
    const res = await fetchFn(url, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (res.status === 404 || res.status === 400) {
      return {
        ok: false,
        kind: 'not_found',
        message: 'We could not find an order matching that reference in this store.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        kind: 'network_error',
        message: `Unable to look up order status (${res.status}). Please try again.`,
      };
    }
    const payload: unknown = await res.json();
    const order = parsePublicOrderTracking(payload);
    if (!order) {
      return {
        ok: false,
        kind: 'network_error',
        message: 'Received an unexpected response while checking your order.',
      };
    }
    return { ok: true, order };
  } catch {
    return {
      ok: false,
      kind: 'network_error',
      message: 'Could not reach order tracking right now. Please try again.',
    };
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onAbort);
  }
}

export function formatOrderStatusLabel(status: string): string {
  return status
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
