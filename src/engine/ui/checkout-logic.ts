import {parsePublicPaymentTerms,parseBuyerPaymentSummary,type PublicPaymentTerms,type BuyerPaymentSummary} from './payment-logic';
import type { Product } from '../types';
import { getVariantEffectivePriceMinor,isVariantOrderable } from '../product-variants';
import type { CartLine } from './cart-state';

export type TaxMode = 'disabled' | 'exclusive' | 'inclusive';
export type QuoteStatus = 'ready' | 'needs_location' | 'requires_review' | 'blocked';
export type ShippingMethod = 'delivery' | 'pickup';
export type PaymentMethod = 'gateway' | 'pod' | 'whatsapp' | 'bank_transfer';
export type DeliveryMode = 'free' | 'flat' | 'zones' | 'custom';
export type DeliveryRequestStatus =
  | 'awaiting_seller_acceptance'
  | 'awaiting_seller'
  | 'awaiting_buyer'
  | 'converted'
  | 'accepted'
  | 'declined'
  | 'expired';

export type DeliveryReason =
  | 'pickup'
  | 'zone'
  | 'flat'
  | 'free'
  | 'fallback'
  | 'threshold'
  | 'seller_quote'
  | 'unknown_zone'
  | 'location_required'
  | 'ambiguous_zone'
  | 'custom_quote'
  | 'excluded_zone'
  | (string & {});

export interface DeliveryZoneOption {
  id: string;
  area: string;
  feeMinor: number;
}

export interface CheckoutItemInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface QuoteLineItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
  unitPrice: number;
  lineTotalMinor: number;
  baseUnitPriceMinor?: number;
  discountMinor?: number;
  name?: string;
  optionsLabel?: string;
}

export interface PromoApplied {
  code: string;
  discountMinor: number;
}

export type InventoryQuoteTerms={type:"local"}|{type:"backorder";minDays:number;maxDays:number}|{type:"unavailable"};
export interface StorefrontQuote {
  manualAcceptanceRequired?:boolean;
  paymentTerms?:PublicPaymentTerms;
  inventoryTerms?:InventoryQuoteTerms;
  status: QuoteStatus;
  currency: string;
  lineItems: QuoteLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number | null;
  taxMode: TaxMode | null;
  taxRateBps: number | null;
  taxMinor: number | null;
  totalMinor: number | null;
  deliveryReason: DeliveryReason | null;
  deliveryLabel?: string | null;
  deliveryZoneId?: string | null;
  originalShippingMinor?: number | null;
  freeShippingThresholdMinor?: number | null;
  candidateZones?: DeliveryZoneOption[];
  promoApplied?: PromoApplied | null;
  promoError?: string | null;
  message?: string | null;
}

export interface QuoteRequestPayload {
  paymentMethod?:PaymentMethod;
  items: CheckoutItemInput[];
  promoCode?: string;
  shippingMethod: ShippingMethod;
  deliveryArea?: string;
  deliveryZoneId?: string;
  address?: string;
  requestId?: string;
  buyerToken?: string;
}

export interface CheckoutRequestPayload extends QuoteRequestPayload {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
  acceptedQuote: StorefrontQuote;
}

export interface DeliveryRequestCreatePayload {
  items: CheckoutItemInput[];
  promoCode?: string;
  shippingMethod: 'delivery';
  deliveryArea?: string;
  deliveryZoneId?: string;
  address: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}

export interface CheckoutAttempt {
  idempotencyKey: string;
  payloadSignature: string;
  payload: CheckoutRequestPayload;
  status: 'pending' | 'unknown' | 'conflict';
  createdAt: string;
  updatedAt: string;
  lastError?: string;
}

export interface DeliveryRequestAttempt {
  idempotencyKey: string;
  payloadSignature: string;
  status: 'pending' | 'unknown';
  createdAt: string;
}

export interface PendingDeliveryRequest {
  status: DeliveryRequestStatus;
  requestId: string;
  buyerToken: string;
  version: number;
  orderCreated: boolean;
  orderNumber?: string;
  message?: string;
  quote?: StorefrontQuote | null;
  replayed?: boolean;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  deliveryArea?: string;
  deliveryZoneId?: string;
  address?: string;
  paymentMethod?: PaymentMethod;
  promoCode?: string | null;
  items?: CheckoutItemInput[];
  acceptIdempotencyKey?: string;
  acceptSignature?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovedDeliveryChange {
  previousShippingMinor?: number | null;
  newShippingMinor?: number | null;
  previousTotalMinor?: number | null;
  newTotalMinor?: number | null;
  differenceMinor?: number | null;
  reason?: string | null;
  approvedAt?: string | null;
}

export interface SavedOrderReceipt {
  paymentSummary?:BuyerPaymentSummary|null;
  bankTransferInstructions?:{bankName:string;accountNumber:string;accountName:string}|null;
  supplierEstimate?:{minDays:number;maxDays:number;earliestDate?:string;latestDate?:string};
  mode: 'demo' | 'api';
  orderNumber: string;
  email?: string;
  createdAt: string;
  currency: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  shippingMethod?: ShippingMethod;
  deliveryArea?: string;
  deliveryReason?: DeliveryReason | null;
  deliveryLabel?: string | null;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number | null;
  taxMode: TaxMode | null;
  taxRateBps: number | null;
  taxMinor: number | null;
  totalMinor: number;
  promoCode?: string | null;
  promoApplied?: PromoApplied | null;
  giftNote?: string;
  replayed?: boolean;
  lineItems: QuoteLineItem[];
  approvedDeliveryChanges?: ApprovedDeliveryChange[];
}

export type CartLineIssueCode =
  | 'missing_product'
  | 'product_unavailable'
  | 'missing_variant'
  | 'invalid_variant'
  | 'variant_unavailable';

export interface CartLineIssue {
  code: CartLineIssueCode;
  message: string;
}

export interface ResolvedCartLine {
  index: number;
  line: CartLine;
  product?: Product;
  resolvedVariantId?: string;
  unitPriceMinor: number;
  optionsLabel?: string;
  issue?: CartLineIssue;
}

export interface CartResolution {
  resolved: ResolvedCartLine[];
  validItems: ResolvedCartLine[];
  blockingIssues: ResolvedCartLine[];
  canCheckout: boolean;
}

export interface ClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export type QuoteResult =
  | { ok: true; quote: StorefrontQuote }
  | { ok: false; kind: 'aborted' | 'validation_error' | 'not_found' | 'network_error'; status?: number; message: string };

export type CheckoutResult =
  | { ok: true; receipt: SavedOrderReceipt; raw: Record<string, unknown>;request?:never }
  | { ok:true; request:PendingDeliveryRequest;raw:Record<string,unknown>;receipt?:never }
  | { ok: false; kind: 'quote_changed'; quote: StorefrontQuote | null; message: string }
  | { ok: false; kind: 'requires_delivery_review'; quote: StorefrontQuote | null; message: string }
  | { ok: false; kind: 'idempotency_conflict'; message: string }
  | { ok: false; kind: 'insufficient_stock'; message: string }
  | { ok: false; kind: 'validation_error'; status: number; message: string }
  | { ok: false; kind: 'uncertain'; status?: number; message: string };

export type DeliveryRequestCreateResult =
  | { ok: true; request: PendingDeliveryRequest }
  | { ok: false; kind: 'idempotency_conflict'; message: string }
  | { ok: false; kind: 'validation_error'; status: number; message: string }
  | { ok: false; kind: 'uncertain'; status?: number; message: string };

export type DeliveryRequestFetchResult =
  | { ok: true; request: PendingDeliveryRequest; receipt?: SavedOrderReceipt | null }
  | { ok: false; kind: 'not_found' | 'network_error'; status?: number; message: string };

export type DeliveryRequestAcceptResult =
  | { ok: true; receipt: SavedOrderReceipt; raw: Record<string, unknown> }
  | { ok: false; kind: 'quote_changed'; quote: StorefrontQuote | null; version?: number; message: string }
  | { ok: false; kind: 'version_conflict'; version?: number; quote?: StorefrontQuote | null; message: string }
  | { ok: false; kind: 'insufficient_stock'; message: string }
  | { ok: false; kind: 'validation_error'; status: number; message: string }
  | { ok: false; kind: 'uncertain'; status?: number; message: string };

export type DeliveryRequestDeclineResult =
  | { ok: true; status: DeliveryRequestStatus; message: string }
  | { ok: false; kind: 'version_conflict' | 'validation_error' | 'network_error'; status?: number; message: string };

export const PENDING_DELIVERY_MESSAGE =
  "Delivery fee pending. We’ll send the final total for your approval.";

export function checkoutAttemptKey(storeId: string): string {
  return `rooqx:checkout-attempt:${storeId}:v1`;
}

export function deliveryRequestAttemptKey(storeId: string): string {
  return `rooqx:delivery-request-attempt:${storeId}:v1`;
}

export function pendingDeliveryKey(storeId: string): string {
  return `rooqx:delivery-request:${storeId}:v1`;
}

export function savedReceiptKey(storeId: string): string {
  return `rooqx:order-receipt:${storeId}:v1`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isTaxMode(value: unknown): value is TaxMode {
  return value === 'disabled' || value === 'exclusive' || value === 'inclusive';
}

function isQuoteStatus(value: unknown): value is QuoteStatus {
  return value === 'ready' || value === 'needs_location' || value === 'requires_review' || value === 'blocked';
}

function isDeliveryRequestStatus(value: unknown): value is DeliveryRequestStatus {
  return (
    value === 'awaiting_seller_acceptance' ||
    value === 'awaiting_seller' ||
    value === 'awaiting_buyer' ||
    value === 'converted' ||
    value === 'accepted' ||
    value === 'declined' ||
    value === 'expired'
  );
}

function parseLineItems(raw: unknown): QuoteLineItem[] {
  if (!Array.isArray(raw)) return [];
  const items: QuoteLineItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const productId = typeof entry.productId === 'string' ? entry.productId : '';
    const quantity = isNonNegativeInt(entry.quantity) ? entry.quantity : 0;
    const unitPrice = isNonNegativeInt(entry.unitPrice)
      ? entry.unitPrice
      : isNonNegativeInt(entry.unitPriceMinor)
        ? entry.unitPriceMinor
        : null;
    if (!productId || quantity <= 0 || unitPrice === null) continue;
    const lineTotalMinor = isNonNegativeInt(entry.lineTotalMinor)
      ? entry.lineTotalMinor
      : unitPrice * quantity;
    items.push({
      productId,
      variantId: typeof entry.variantId === 'string' ? entry.variantId : null,
      quantity,
      unitPrice,
      lineTotalMinor,
      ...(isNonNegativeInt(entry.baseUnitPriceMinor) ? { baseUnitPriceMinor: entry.baseUnitPriceMinor } : {}),
      ...(isNonNegativeInt(entry.discountMinor) ? { discountMinor: entry.discountMinor } : {}),
      ...(typeof entry.name === 'string' ? { name: entry.name } : {}),
      ...(typeof entry.optionsLabel === 'string' ? { optionsLabel: entry.optionsLabel } : {}),
    });
  }
  return items;
}

function parseCandidateZones(raw: unknown): DeliveryZoneOption[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const zones = raw
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => ({
      id: typeof entry.id === 'string' ? entry.id : '',
      area: typeof entry.area === 'string' ? entry.area : typeof entry.name === 'string' ? entry.name : '',
      feeMinor: isNonNegativeInt(entry.feeMinor) ? entry.feeMinor : 0,
    }))
    .filter((z) => z.id && z.area);
  return zones.length > 0 ? zones : undefined;
}

function parseBankInstructions(raw:unknown):SavedOrderReceipt['bankTransferInstructions']{
 if(!isRecord(raw)||typeof raw.bankName!=='string'||typeof raw.accountNumber!=='string'||typeof raw.accountName!=='string')return null;
 return {bankName:raw.bankName,accountNumber:raw.accountNumber,accountName:raw.accountName};
}

function parsePromoApplied(raw: unknown): PromoApplied | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (typeof raw.code !== 'string' || !isNonNegativeInt(raw.discountMinor)) return undefined;
  return { code: raw.code, discountMinor: raw.discountMinor };
}

export function parseStorefrontQuote(raw: unknown): StorefrontQuote | null {
  if (!isRecord(raw)) return null;
  const status: QuoteStatus = isQuoteStatus(raw.status) ? raw.status : 'ready';
  const currency = typeof raw.currency === 'string' && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : null;
  if (!currency) return null;
  if (!isNonNegativeInt(raw.subtotalMinor)) return null;

  const discountMinor = isNonNegativeInt(raw.discountMinor) ? raw.discountMinor : 0;
  const taxMode = isTaxMode(raw.taxMode) ? raw.taxMode : null;
  const taxRateBps = isNonNegativeInt(raw.taxRateBps) ? raw.taxRateBps : null;
  const taxMinor = isNonNegativeInt(raw.taxMinor) ? raw.taxMinor : null;
  const shippingRaw = raw.shippingMinor === null ? null : isNonNegativeInt(raw.shippingMinor) ? raw.shippingMinor : null;
  const totalRaw = raw.totalMinor === null ? null : isNonNegativeInt(raw.totalMinor) ? raw.totalMinor : null;

  if (status === 'ready') {
    if (shippingRaw === null || totalRaw === null) return null;
  }

  const paymentTerms=raw.paymentTerms===undefined?undefined:parsePublicPaymentTerms(raw.paymentTerms);
  if(raw.paymentTerms!==undefined&&(!paymentTerms||paymentTerms.currency!==currency||paymentTerms.acceptedTotalMinor!==totalRaw))return null;
  const terms=raw.inventoryTerms;
  let inventoryTerms:InventoryQuoteTerms|undefined;
  if(terms!==undefined){
    if(!isRecord(terms))return null;
    if(terms.type==='local'||terms.type==='unavailable')inventoryTerms={type:terms.type};
    else if(terms.type==='backorder'&&Number.isInteger(terms.minDays)&&Number.isInteger(terms.maxDays)&&Number(terms.minDays)>0&&Number(terms.maxDays)>=Number(terms.minDays))inventoryTerms={type:'backorder',minDays:Number(terms.minDays),maxDays:Number(terms.maxDays)};
    else return null;
  }
  if(raw.manualAcceptanceRequired!==undefined&&typeof raw.manualAcceptanceRequired!=="boolean")return null;
  return {
    ...(typeof raw.manualAcceptanceRequired==="boolean"?{manualAcceptanceRequired:raw.manualAcceptanceRequired}:{}),
    ...(inventoryTerms?{inventoryTerms}:{}),
    ...(paymentTerms?{paymentTerms}:{}),
    status,
    currency,
    lineItems: parseLineItems(raw.lineItems),
    subtotalMinor: raw.subtotalMinor,
    discountMinor,
    shippingMinor: status === 'ready' ? shippingRaw : null,
    taxMode,
    taxRateBps,
    taxMinor,
    totalMinor: status === 'ready' ? totalRaw : null,
    deliveryReason: typeof raw.deliveryReason === 'string' ? raw.deliveryReason : null,
    ...(typeof raw.deliveryLabel === 'string' ? { deliveryLabel: raw.deliveryLabel } : raw.deliveryLabel === null ? { deliveryLabel: null } : {}),
    ...(typeof raw.deliveryZoneId === 'string' ? { deliveryZoneId: raw.deliveryZoneId } : raw.deliveryZoneId === null ? { deliveryZoneId: null } : {}),
    ...(isNonNegativeInt(raw.originalShippingMinor) ? { originalShippingMinor: raw.originalShippingMinor } : {}),
    ...(isNonNegativeInt(raw.freeShippingThresholdMinor) ? { freeShippingThresholdMinor: raw.freeShippingThresholdMinor } : {}),
    ...(parseCandidateZones(raw.candidateZones) ? { candidateZones: parseCandidateZones(raw.candidateZones) } : {}),
    promoApplied: parsePromoApplied(raw.promoApplied),
    promoError: typeof raw.promoError === 'string' ? raw.promoError : null,
    message: typeof raw.message === 'string' ? raw.message : null,
  };
}

export function compareQuotes(
  accepted: StorefrontQuote,
  next: StorefrontQuote,
): { equal: boolean; changes: string[] } {
  const changes: string[] = [];
  if(Boolean(accepted.manualAcceptanceRequired)!==Boolean(next.manualAcceptanceRequired))changes.push('seller acceptance requirement');
  if (accepted.status !== next.status) changes.push('quote status');
  if(JSON.stringify(accepted.paymentTerms??null)!==JSON.stringify(next.paymentTerms??null))changes.push('payment amount / due terms');
  if(JSON.stringify(accepted.inventoryTerms??{type:'local'})!==JSON.stringify(next.inventoryTerms??{type:'local'}))changes.push('inventory / delivery estimate');
  if (accepted.currency !== next.currency) changes.push('currency');
  if (accepted.subtotalMinor !== next.subtotalMinor) changes.push('subtotal');
  if (accepted.discountMinor !== next.discountMinor) changes.push('discount');
  if (accepted.shippingMinor !== next.shippingMinor) changes.push('delivery fee');
  if (accepted.taxMode !== next.taxMode) changes.push('tax mode');
  if (accepted.taxRateBps !== next.taxRateBps) changes.push('tax rate');
  if (accepted.taxMinor !== next.taxMinor) changes.push('tax amount');
  if (accepted.totalMinor !== next.totalMinor) changes.push('total');
  if ((accepted.deliveryReason ?? null) !== (next.deliveryReason ?? null)) changes.push('delivery rule');
  if ((accepted.deliveryZoneId ?? null) !== (next.deliveryZoneId ?? null)) changes.push('delivery zone');
  if ((accepted.promoApplied?.code ?? null) !== (next.promoApplied?.code ?? null) || (accepted.promoApplied?.discountMinor ?? 0) !== (next.promoApplied?.discountMinor ?? 0)) {
    changes.push('promotion');
  }

  const normalizeItems = (items: QuoteLineItem[]) =>
    items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotalMinor: item.lineTotalMinor,
    }));
  const aItems = normalizeItems(accepted.lineItems);
  const bItems = normalizeItems(next.lineItems);
  if (aItems.length !== bItems.length || JSON.stringify(aItems) !== JSON.stringify(bItems)) {
    changes.push('items or unit prices');
  }

  return { equal: changes.length === 0, changes };
}

export function resolveCartLines(lines: CartLine[], products: Product[]): CartResolution {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const resolved: ResolvedCartLine[] = lines.map((line, index) => {
    const product = productMap.get(line.productId);
    if (!product) {
      return {
        index,
        line,
        unitPriceMinor: 0,
        optionsLabel: line.optionsLabel || [line.color, line.size].filter(Boolean).join(' · ') || undefined,
        issue: {
          code: 'missing_product',
          message: 'This item is no longer available in this store. Remove it before checkout.',
        },
      };
    }

    const baseLabel = line.optionsLabel || [line.color, line.size].filter(Boolean).join(' · ') || undefined;
    if (!product.available) {
      return {
        index,
        line,
        product,
        resolvedVariantId: line.variantId,
        unitPriceMinor: product.priceMinor,
        optionsLabel: baseLabel,
        issue: {
          code: 'product_unavailable',
          message: `${product.name} is currently unavailable. Remove it before checkout.`,
        },
      };
    }

    const variants = product.variants ?? [];
    if (variants.length > 0) {
      if (line.variantId) {
        const match = variants.find((v) => v.id === line.variantId);
        if (!match) {
          return {
            index,
            line,
            product,
            unitPriceMinor: product.priceMinor,
            optionsLabel: baseLabel,
            issue: {
              code: 'invalid_variant',
              message: `The selected option for ${product.name} is invalid or no longer offered.`,
            },
          };
        }
        if (!isVariantOrderable(match)) {
          return {
            index,
            line,
            product,
            resolvedVariantId: match.id,
            unitPriceMinor: getVariantEffectivePriceMinor(match),
            optionsLabel: baseLabel,
            issue: {
              code: 'variant_unavailable',
              message: `The selected option for ${product.name} is out of stock.`,
            },
          };
        }
        return {
          index,
          line,
          product,
          resolvedVariantId: match.id,
          unitPriceMinor: getVariantEffectivePriceMinor(match),
          optionsLabel: baseLabel,
        };
      }

      const purchasable = variants.filter(isVariantOrderable);
      if (purchasable.length === 1) {
        const single = purchasable[0];
        return {
          index,
          line,
          product,
          resolvedVariantId: single.id,
          unitPriceMinor: getVariantEffectivePriceMinor(single),
          optionsLabel: baseLabel,
        };
      }
      if (purchasable.length === 0) {
        return {
          index,
          line,
          product,
          unitPriceMinor: product.priceMinor,
          optionsLabel: baseLabel,
          issue: {
            code: 'variant_unavailable',
            message: `${product.name} is currently out of stock.`,
          },
        };
      }
      return {
        index,
        line,
        product,
        unitPriceMinor: product.priceMinor,
        optionsLabel: baseLabel,
        issue: {
          code: 'missing_variant',
          message: `Please select an option for ${product.name} before checkout.`,
        },
      };
    }

    if (line.variantId) {
      return {
        index,
        line,
        product,
        unitPriceMinor: product.priceMinor,
        optionsLabel: baseLabel,
        issue: {
          code: 'invalid_variant',
          message: `The selected option for ${product.name} is no longer valid.`,
        },
      };
    }

    return {
      index,
      line,
      product,
      unitPriceMinor: product.priceMinor,
      optionsLabel: baseLabel,
    };
  });

  const blockingIssues = resolved.filter((entry) => Boolean(entry.issue));
  const validItems = resolved.filter((entry) => !entry.issue);
  return {
    resolved,
    validItems,
    blockingIssues,
    canCheckout: lines.length > 0 && blockingIssues.length === 0,
  };
}

export function buildCheckoutItems(items: ResolvedCartLine[]): CheckoutItemInput[] {
  return items.map((entry) => ({
    productId: entry.product ? entry.product.id : entry.line.productId,
    ...(entry.resolvedVariantId ? { variantId: entry.resolvedVariantId } : {}),
    quantity: entry.line.quantity,
  }));
}

export function buildQuoteFingerprint(input: QuoteRequestPayload): string {
  return JSON.stringify({
    items: input.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId ?? null,
      quantity: i.quantity,
    })),
    promoCode: input.promoCode ? input.promoCode.trim().toUpperCase() : null,
    shippingMethod: input.shippingMethod,
    deliveryArea: input.shippingMethod === 'delivery' ? (input.deliveryArea || '').trim().toLowerCase() : null,
    deliveryZoneId: input.shippingMethod === 'delivery' ? input.deliveryZoneId || null : null,
    address: input.shippingMethod === 'delivery' ? (input.address || '').trim() : null,
    requestId: input.requestId || null,
    ...(input.paymentMethod?{paymentMethod:input.paymentMethod}:{}),
  });
}

export function buildCheckoutSignature(payload: Omit<CheckoutRequestPayload, 'idempotencyKey'>): string {
  const q = payload.acceptedQuote;
  return JSON.stringify({
    items: payload.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId ?? null,
      quantity: i.quantity,
    })),
    promoCode: payload.promoCode ? payload.promoCode.trim().toUpperCase() : null,
    shippingMethod: payload.shippingMethod,
    deliveryArea: payload.shippingMethod === 'delivery' ? (payload.deliveryArea || '').trim().toLowerCase() : null,
    deliveryZoneId: payload.shippingMethod === 'delivery' ? payload.deliveryZoneId || null : null,
    address: payload.shippingMethod === 'delivery' ? (payload.address || '').trim() : null,
    customerName: payload.customerName.trim(),
    customerPhone: payload.customerPhone.trim(),
    customerEmail: (payload.customerEmail || '').trim().toLowerCase(),
    notes: (payload.notes || '').trim(),
    paymentMethod: payload.paymentMethod,
    acceptedQuote: {
      status: q.status,
      manualAcceptanceRequired:Boolean(q.manualAcceptanceRequired),
      inventoryTerms:q.inventoryTerms??{type:"local"},
      ...(q.paymentTerms?{paymentTerms:q.paymentTerms}:{}),
      currency: q.currency,
      subtotalMinor: q.subtotalMinor,
      discountMinor: q.discountMinor,
      shippingMinor: q.shippingMinor,
      taxMode: q.taxMode,
      taxRateBps: q.taxRateBps,
      taxMinor: q.taxMinor,
      totalMinor: q.totalMinor,
      deliveryReason: q.deliveryReason,
      deliveryZoneId: q.deliveryZoneId ?? null,
      promoApplied: q.promoApplied ?? null,
      lineItems: q.lineItems.map((l) => ({
        productId: l.productId,
        variantId: l.variantId ?? null,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        lineTotalMinor: l.lineTotalMinor,
      })),
    },
  });
}

export function deliveryReasonLabel(
  reason: DeliveryReason | null | undefined,
  explicitLabel?: string | null,
): string | null {
  if (explicitLabel && explicitLabel.trim().length > 0) return explicitLabel.trim();
  switch (reason) {
    case 'pickup':
      return 'Store pickup';
    case 'zone':
      return 'Delivery zone rate';
    case 'flat':
      return 'Flat delivery fee';
    case 'free':
      return 'Free delivery';
    case 'fallback':
      return 'Standard delivery fee';
    case 'threshold':
      return 'Free delivery threshold applied';
    case 'seller_quote':
      return 'Seller delivery quote';
    case 'unknown_zone':
      return 'Delivery fee pending review';
    case 'custom_quote':
      return 'Custom delivery quote required';
    case 'location_required':
      return 'Delivery location required';
    case 'ambiguous_zone':
      return 'Multiple zones match — please clarify';
    case 'excluded_zone':
      return 'Delivery unavailable for this area';
    default:
      return null;
  }
}

export function taxLabel(taxMode: TaxMode | null | undefined, taxRateBps: number | null | undefined): string | null {
  if (!taxMode) return null;
  const rate =
    typeof taxRateBps === 'number' && Number.isFinite(taxRateBps) && taxRateBps > 0
      ? ` (${(taxRateBps / 100).toFixed(taxRateBps % 100 === 0 ? 0 : 2)}%)`
      : '';
  if (taxMode === 'inclusive') return `Tax included${rate}`;
  if (taxMode === 'exclusive') return `Tax added${rate}`;
  return 'Tax (not charged)';
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readCheckoutAttempt(storeId: string): CheckoutAttempt | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(checkoutAttemptKey(storeId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return null;
    if (
      typeof value.idempotencyKey !== 'string' ||
      !value.idempotencyKey ||
      typeof value.payloadSignature !== 'string' ||
      !isRecord(value.payload)
    ) {
      return null;
    }
    return value as unknown as CheckoutAttempt;
  } catch {
    return null;
  }
}

export function writeCheckoutAttempt(storeId: string, attempt: CheckoutAttempt): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(checkoutAttemptKey(storeId), JSON.stringify(attempt));
  } catch {
    // Storage quota or privacy mode; caller still keeps key in memory for the current tab.
  }
}

export function clearCheckoutAttempt(storeId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(checkoutAttemptKey(storeId));
  } catch {
    // Ignore storage removal errors.
  }
}

export function readDeliveryRequestAttempt(storeId: string): DeliveryRequestAttempt | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(deliveryRequestAttemptKey(storeId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || typeof value.idempotencyKey !== 'string' || typeof value.payloadSignature !== 'string') {
      return null;
    }
    return value as unknown as DeliveryRequestAttempt;
  } catch {
    return null;
  }
}

export function writeDeliveryRequestAttempt(storeId: string, attempt: DeliveryRequestAttempt): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(deliveryRequestAttemptKey(storeId), JSON.stringify(attempt));
  } catch {
    // Ignore storage write errors.
  }
}

export function clearDeliveryRequestAttempt(storeId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(deliveryRequestAttemptKey(storeId));
  } catch {
    // Ignore storage removal errors.
  }
}

export function resolveAttemptKey(
  storeId: string,
  signature: string,
  generateKey: () => string = () => crypto.randomUUID(),
): { idempotencyKey: string; reused: boolean; conflictWithPending?: CheckoutAttempt } {
  const existing = readCheckoutAttempt(storeId);
  if (existing && (existing.status === 'pending' || existing.status === 'unknown')) {
    if (existing.payloadSignature === signature) {
      return { idempotencyKey: existing.idempotencyKey, reused: true };
    }
    return { idempotencyKey: existing.idempotencyKey, reused: false, conflictWithPending: existing };
  }
  return { idempotencyKey: generateKey(), reused: false };
}

export function resolveDeliveryRequestAttemptKey(
  storeId: string,
  signature: string,
  generateKey: () => string = () => crypto.randomUUID(),
): { idempotencyKey: string; reused: boolean } {
  const existing = readDeliveryRequestAttempt(storeId);
  if (existing && existing.payloadSignature === signature) {
    return { idempotencyKey: existing.idempotencyKey, reused: true };
  }
  return { idempotencyKey: generateKey(), reused: false };
}

export function readPendingDeliveryRequest(storeId: string): PendingDeliveryRequest | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(pendingDeliveryKey(storeId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      typeof value.requestId !== 'string' ||
      typeof value.buyerToken !== 'string' ||
      !isDeliveryRequestStatus(value.status) ||
      !isNonNegativeInt(value.version)
    ) {
      return null;
    }
    return value as unknown as PendingDeliveryRequest;
  } catch {
    return null;
  }
}

export function writePendingDeliveryRequest(storeId: string, request: PendingDeliveryRequest): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(pendingDeliveryKey(storeId), JSON.stringify(request));
  } catch {
    // Ignore storage write errors.
  }
}

export function clearPendingDeliveryRequest(storeId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(pendingDeliveryKey(storeId));
  } catch {
    // Ignore storage removal errors.
  }
}

export function readSavedOrderReceipt(storeId: string): SavedOrderReceipt | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(savedReceiptKey(storeId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      typeof value.orderNumber !== 'string' ||
      typeof value.currency !== 'string' ||
      !isNonNegativeInt(value.totalMinor)
    ) {
      return null;
    }
    return {...value,paymentSummary:parseBuyerPaymentSummary(value.paymentSummary),bankTransferInstructions:parseBankInstructions(value.bankTransferInstructions)} as unknown as SavedOrderReceipt;
  } catch {
    return null;
  }
}

export function writeSavedOrderReceipt(storeId: string, receipt: SavedOrderReceipt): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(savedReceiptKey(storeId), JSON.stringify(receipt));
  } catch {
    // Ignore storage write errors.
  }
}

export function receiptFromCheckoutResponse(
  raw: Record<string, unknown>,
  fallback: {
    mode?: 'demo' | 'api';
    email?: string;
    shippingMethod?: ShippingMethod;
    deliveryArea?: string;
    giftNote?: string;
    promoCode?: string | null;
    acceptedQuote?: StorefrontQuote | null;
  } = {},
): SavedOrderReceipt | null {
  const orderNumber = typeof raw.orderNumber === 'string' && raw.orderNumber ? raw.orderNumber : null;
  const currency = typeof raw.currency === 'string' && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : null;
  if (!orderNumber || !currency || !isNonNegativeInt(raw.totalMinor)) return null;

  const snapshot = isRecord(raw.pricingSnapshot) ? raw.pricingSnapshot : null;
  const subtotalMinor = isNonNegativeInt(raw.subtotalMinor)
    ? raw.subtotalMinor
    : snapshot && isNonNegativeInt(snapshot.subtotalMinor)
      ? snapshot.subtotalMinor
      : fallback.acceptedQuote?.subtotalMinor ?? raw.totalMinor;
  const discountMinor = isNonNegativeInt(raw.discountMinor)
    ? raw.discountMinor
    : snapshot && isNonNegativeInt(snapshot.discountMinor)
      ? snapshot.discountMinor
      : 0;
  const shippingMinor = raw.shippingMinor === null
    ? null
    : isNonNegativeInt(raw.shippingMinor)
      ? raw.shippingMinor
      : snapshot && isNonNegativeInt(snapshot.shippingMinor)
        ? snapshot.shippingMinor
        : null;
  const taxMode = isTaxMode(raw.taxMode)
    ? raw.taxMode
    : snapshot && isTaxMode(snapshot.taxMode)
      ? snapshot.taxMode
      : null;
  const taxRateBps = isNonNegativeInt(raw.taxRateBps)
    ? raw.taxRateBps
    : snapshot && isNonNegativeInt(snapshot.taxRateBps)
      ? snapshot.taxRateBps
      : null;
  const taxMinor = raw.taxMinor === null
    ? null
    : isNonNegativeInt(raw.taxMinor)
      ? raw.taxMinor
      : snapshot && isNonNegativeInt(snapshot.taxMinor)
        ? snapshot.taxMinor
        : null;

  const rawItems = Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.lineItems)
      ? raw.lineItems
      : fallback.acceptedQuote?.lineItems ?? [];
  const promoApplied = parsePromoApplied(raw.promoApplied) ?? (snapshot ? parsePromoApplied(snapshot.promoApplied) : undefined) ?? null;

  const approvedChanges: ApprovedDeliveryChange[] = Array.isArray(raw.approvedDeliveryChanges)
    ? raw.approvedDeliveryChanges.filter(isRecord).map((entry) => ({
        previousShippingMinor: isNonNegativeInt(entry.previousShippingMinor) ? entry.previousShippingMinor : null,
        newShippingMinor: isNonNegativeInt(entry.newShippingMinor) ? entry.newShippingMinor : null,
        previousTotalMinor: isNonNegativeInt(entry.previousTotalMinor) ? entry.previousTotalMinor : null,
        newTotalMinor: isNonNegativeInt(entry.newTotalMinor) ? entry.newTotalMinor : null,
        differenceMinor: typeof entry.differenceMinor === 'number' ? entry.differenceMinor : null,
        reason: typeof entry.reason === 'string' ? entry.reason : null,
        approvedAt: typeof entry.approvedAt === 'string' ? entry.approvedAt : null,
      }))
    : [];

  const estimate=isRecord(raw.supplierEstimate)?raw.supplierEstimate:null;
  const supplierEstimate=estimate&&Number.isInteger(estimate.minDays)&&Number.isInteger(estimate.maxDays)&&Number(estimate.minDays)>0&&Number(estimate.maxDays)>=Number(estimate.minDays)
    ? {minDays:Number(estimate.minDays),maxDays:Number(estimate.maxDays),earliestDate:typeof estimate.earliestDate==='string'?estimate.earliestDate:undefined,latestDate:typeof estimate.latestDate==='string'?estimate.latestDate:undefined}
    : undefined;
  return {
    ...(supplierEstimate?{supplierEstimate}:{}),
    mode: fallback.mode ?? 'api',
    orderNumber,
    email: typeof raw.customerEmail === 'string' ? raw.customerEmail : fallback.email,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    currency,
    status: typeof raw.status === 'string' ? raw.status : undefined,
    paymentStatus: typeof raw.paymentStatus === 'string' ? raw.paymentStatus : undefined,
    paymentMethod: typeof raw.paymentMethod === 'string' ? raw.paymentMethod : undefined,
    paymentSummary:parseBuyerPaymentSummary(raw.paymentSummary),
    bankTransferInstructions:parseBankInstructions(raw.bankTransferInstructions),
    shippingMethod:
      raw.shippingMethod === 'pickup' || raw.shippingMethod === 'delivery'
        ? raw.shippingMethod
        : fallback.shippingMethod,
    deliveryArea: typeof raw.deliveryArea === 'string' ? raw.deliveryArea : fallback.deliveryArea,
    deliveryReason:
      typeof raw.deliveryReason === 'string'
        ? raw.deliveryReason
        : snapshot && typeof snapshot.deliveryReason === 'string'
          ? snapshot.deliveryReason
          : null,
    deliveryLabel: typeof raw.deliveryLabel === 'string' ? raw.deliveryLabel : null,
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMode,
    taxRateBps,
    taxMinor,
    totalMinor: raw.totalMinor,
    promoCode: promoApplied?.code ?? fallback.promoCode ?? null,
    promoApplied,
    giftNote: fallback.giftNote || undefined,
    replayed: raw.replayed === true,
    lineItems: parseLineItems(rawItems),
    ...(approvedChanges.length > 0 ? { approvedDeliveryChanges: approvedChanges } : {}),
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  options: ClientOptions = {},
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 15000;
  const controller = new AbortController();
  const onOuterAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (options.signal) options.signal.removeEventListener('abort', onOuterAbort);
  }
}

async function readJsonSafe(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function errorMessageFromBody(body: unknown, fallback: string): string {
  if (!isRecord(body)) return fallback;
  if (typeof body.message === 'string' && body.message.trim()) return body.message;
  if (Array.isArray(body.message) && body.message.length > 0) return String(body.message[0]);
  return fallback;
}

function errorCodeFromBody(body: unknown): string | null {
  if (!isRecord(body)) return null;
  return typeof body.code === 'string' ? body.code : null;
}

export async function fetchQuote(
  baseUrl: string,
  storeId: string,
  payload: QuoteRequestPayload,
  options: ClientOptions = {},
): Promise<QuoteResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/quote`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      options,
    );
    const body = await readJsonSafe(res);
    if (res.status === 404) {
      return { ok: false, kind: 'not_found', status: 404, message: errorMessageFromBody(body, 'Storefront not found.') };
    }
    if (!res.ok) {
      return {
        ok: false,
        kind: res.status >= 400 && res.status < 500 ? 'validation_error' : 'network_error',
        status: res.status,
        message: errorMessageFromBody(body, 'Could not calculate your order total.'),
      };
    }
    const quote = parseStorefrontQuote(body);
    if (!quote) {
      return { ok: false, kind: 'network_error', status: res.status, message: 'Received an invalid quote response.' };
    }
    return { ok: true, quote };
  } catch (err) {
    if (options.signal?.aborted) {
      return { ok: false, kind: 'aborted', message: 'Quote request cancelled.' };
    }
    return {
      ok: false,
      kind: 'network_error',
      message: err instanceof Error && err.name === 'AbortError'
        ? 'Quote request timed out. Please retry.'
        : 'Unable to reach the store to calculate your total. Please retry.',
    };
  }
}

export async function submitCheckout(
  baseUrl: string,
  storeId: string,
  payload: CheckoutRequestPayload,
  options: ClientOptions = {},
): Promise<CheckoutResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/checkout`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      options,
    );
    const body = await readJsonSafe(res);

    if (res.status === 200 || res.status === 201) {
      if (!isRecord(body)) {
        return {
          ok: false,
          kind: 'uncertain',
          status: res.status,
          message: 'We received an incomplete confirmation. Retry safely to check your order status.',
        };
      }
      if(typeof body.requestId==="string"&&typeof body.buyerToken==="string"&&isDeliveryRequestStatus(body.status)&&isNonNegativeInt(body.version)&&typeof body.orderCreated==="boolean"){
        const now=new Date().toISOString();
        return {ok:true,raw:body,request:{requestId:body.requestId,buyerToken:body.buyerToken,status:body.status,version:body.version,orderCreated:body.orderCreated,quote:parseStorefrontQuote(body.quote)??payload.acceptedQuote,message:typeof body.message==="string"?body.message:undefined,customerName:payload.customerName,customerEmail:payload.customerEmail,customerPhone:payload.customerPhone,deliveryArea:payload.deliveryArea,deliveryZoneId:payload.deliveryZoneId,address:payload.address,paymentMethod:payload.paymentMethod,promoCode:payload.promoCode,items:payload.items,createdAt:now,updatedAt:now}};
      }
      const receipt = receiptFromCheckoutResponse(body, {
        mode: 'api',
        email: payload.customerEmail,
        shippingMethod: payload.shippingMethod,
        deliveryArea: payload.deliveryArea,
        giftNote: payload.notes,
        promoCode: payload.promoCode ?? null,
        acceptedQuote: payload.acceptedQuote,
      });
      if (!receipt) {
        return {
          ok: false,
          kind: 'uncertain',
          status: res.status,
          message: 'We received an invalid confirmation response. Retry safely to verify your order.',
        };
      }
      return { ok: true, receipt, raw: body };
    }

    if (res.status === 409) {
      const code = errorCodeFromBody(body);
      const quote = isRecord(body) ? parseStorefrontQuote(body.quote) : null;
      if (code === 'QUOTE_CHANGED') {
        return {
          ok: false,
          kind: 'quote_changed',
          quote,
          message: errorMessageFromBody(body, 'Your order total or terms changed. Please review and accept the updated quote.'),
        };
      }
      if (code === 'REQUIRES_DELIVERY_REVIEW') {
        return {
          ok: false,
          kind: 'requires_delivery_review',
          quote,
          message: errorMessageFromBody(body, PENDING_DELIVERY_MESSAGE),
        };
      }
      if (code === 'IDEMPOTENCY_CONFLICT') {
        return {
          ok: false,
          kind: 'idempotency_conflict',
          message: errorMessageFromBody(body, 'This checkout attempt conflicts with a previous request.'),
        };
      }
      if (code === 'INSUFFICIENT_STOCK') {
        return {
          ok: false,
          kind: 'insufficient_stock',
          message: errorMessageFromBody(body, 'One or more items do not have enough stock remaining.'),
        };
      }
      return {
        ok: false,
        kind: 'validation_error',
        status: 409,
        message: errorMessageFromBody(body, 'Could not complete checkout due to a conflict.'),
      };
    }

    if (res.status >= 400 && res.status < 500) {
      return {
        ok: false,
        kind: 'validation_error',
        status: res.status,
        message: errorMessageFromBody(body, 'Could not place order. Please review your details.'),
      };
    }

    return {
      ok: false,
      kind: 'uncertain',
      status: res.status,
      message: "We couldn't confirm whether your order went through. Retry to check safely without creating a duplicate order.",
    };
  } catch {
    return {
      ok: false,
      kind: 'uncertain',
      message: "We couldn't confirm whether your order went through. Retry to check safely without creating a duplicate order.",
    };
  }
}

export async function submitDeliveryRequest(
  baseUrl: string,
  storeId: string,
  payload: DeliveryRequestCreatePayload,
  options: ClientOptions = {},
): Promise<DeliveryRequestCreateResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/delivery-requests`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      options,
    );
    const body = await readJsonSafe(res);
    if (res.status === 200 || res.status === 201) {
      if (!isRecord(body) || typeof body.requestId !== 'string' || typeof body.buyerToken !== 'string') {
        return {
          ok: false,
          kind: 'uncertain',
          status: res.status,
          message: 'We could not confirm your delivery request reference. Please retry safely.',
        };
      }
      const now = new Date().toISOString();
      return {
        ok: true,
        request: {
          status: isDeliveryRequestStatus(body.status) ? body.status : 'awaiting_seller',
          requestId: body.requestId,
          buyerToken: body.buyerToken,
          version: isNonNegativeInt(body.version) ? body.version : 1,
          orderCreated: body.orderCreated === true,
          orderNumber: typeof body.orderNumber === 'string' ? body.orderNumber : undefined,
          message: typeof body.message === 'string' ? body.message : PENDING_DELIVERY_MESSAGE,
          quote: parseStorefrontQuote(body.quote),
          replayed: body.replayed === true,
          customerName: payload.customerName,
          customerEmail: payload.customerEmail,
          customerPhone: payload.customerPhone,
          deliveryArea: payload.deliveryArea,
          deliveryZoneId: payload.deliveryZoneId,
          address: payload.address,
          paymentMethod: payload.paymentMethod,
          promoCode: payload.promoCode ?? null,
          items: payload.items,
          createdAt: now,
          updatedAt: now,
        },
      };
    }
    if (res.status === 409 && errorCodeFromBody(body) === 'IDEMPOTENCY_CONFLICT') {
      return {
        ok: false,
        kind: 'idempotency_conflict',
        message: errorMessageFromBody(body, 'This delivery fee request conflicts with a previous attempt.'),
      };
    }
    if (res.status >= 400 && res.status < 500) {
      return {
        ok: false,
        kind: 'validation_error',
        status: res.status,
        message: errorMessageFromBody(body, 'Could not submit delivery fee request.'),
      };
    }
    return {
      ok: false,
      kind: 'uncertain',
      status: res.status,
      message: "We couldn't confirm your delivery fee request. Retry safely without creating a duplicate request.",
    };
  } catch {
    return {
      ok: false,
      kind: 'uncertain',
      message: "We couldn't confirm your delivery fee request. Retry safely without creating a duplicate request.",
    };
  }
}

export async function fetchDeliveryRequest(
  baseUrl: string,
  storeId: string,
  requestId: string,
  buyerToken: string,
  existing?: Partial<PendingDeliveryRequest>,
  options: ClientOptions = {},
): Promise<DeliveryRequestFetchResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/delivery-requests/${encodeURIComponent(requestId)}?buyerToken=${encodeURIComponent(buyerToken)}`;
  try {
    const res = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' }, options);
    const body = await readJsonSafe(res);
    if (res.status === 404) {
      return { ok: false, kind: 'not_found', status: 404, message: errorMessageFromBody(body, 'Delivery request not found.') };
    }
    if (!res.ok || !isRecord(body)) {
      return { ok: false, kind: 'network_error', status: res.status, message: errorMessageFromBody(body, 'Could not refresh delivery request status.') };
    }
    const status = isDeliveryRequestStatus(body.status) ? body.status : existing?.status ?? 'awaiting_seller';
    const quote =
      parseStorefrontQuote(body.quote) ??
      (isRecord(body.sellerOffer) ? parseStorefrontQuote(body.sellerOffer.quote) : null) ??
      parseStorefrontQuote(body.initialQuote) ??
      existing?.quote ??
      null;
    const now = new Date().toISOString();
    const request: PendingDeliveryRequest = {
      ...existing,
      status,
      requestId: typeof body.requestId === 'string' ? body.requestId : requestId,
      buyerToken: typeof body.buyerToken === 'string' ? body.buyerToken : buyerToken,
      version: isNonNegativeInt(body.version) ? body.version : existing?.version ?? 1,
      orderCreated: body.orderCreated === true || status === 'converted' || typeof body.orderNumber === 'string',
      orderNumber: typeof body.orderNumber === 'string' ? body.orderNumber : existing?.orderNumber,
      message: typeof body.message === 'string' ? body.message : existing?.message,
      quote,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const receipt =
      isRecord(body.order)
        ? receiptFromCheckoutResponse(body.order, {
            mode: 'api',
            email: existing?.customerEmail,
            shippingMethod:body.shippingMethod==='pickup'?'pickup':'delivery',
            deliveryArea: existing?.deliveryArea,
            promoCode: existing?.promoCode ?? null,
            acceptedQuote: quote,
          })
        : request.orderCreated && request.orderNumber && isNonNegativeInt(body.totalMinor)
          ? receiptFromCheckoutResponse(body, {
              mode: 'api',
              email: existing?.customerEmail,
              shippingMethod: 'delivery',
              deliveryArea: existing?.deliveryArea,
              promoCode: existing?.promoCode ?? null,
              acceptedQuote: quote,
            })
          : null;
    return { ok: true, request, receipt };
  } catch {
    return { ok: false, kind: 'network_error', message: 'Unable to check delivery quote status right now. Please retry.' };
  }
}

export async function acceptDeliveryRequest(
  baseUrl: string,
  storeId: string,
  requestId: string,
  payload: {
    buyerToken: string;
    version: number;
    acceptedQuote: StorefrontQuote;
    idempotencyKey?: string;
    customerEmail?: string;
    deliveryArea?: string;
    promoCode?: string | null;
  },
  options: ClientOptions = {},
): Promise<DeliveryRequestAcceptResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/delivery-requests/${encodeURIComponent(requestId)}/accept`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerToken: payload.buyerToken,
          version: payload.version,
          acceptedQuote: payload.acceptedQuote,
          ...(payload.idempotencyKey ? { idempotencyKey: payload.idempotencyKey } : {}),
        }),
      },
      options,
    );
    const body = await readJsonSafe(res);
    if (res.status === 200 || res.status === 201) {
      if (!isRecord(body)) {
        return { ok: false, kind: 'uncertain', status: res.status, message: 'Could not confirm acceptance. Retry safely.' };
      }
      const source = isRecord(body.order) ? { ...body.order, replayed: body.replayed ?? body.order.replayed } : body;
      const receipt = receiptFromCheckoutResponse(source, {
        mode: 'api',
        email: payload.customerEmail,
        shippingMethod: 'delivery',
        deliveryArea: payload.deliveryArea,
        promoCode: payload.promoCode ?? null,
        acceptedQuote: payload.acceptedQuote,
      });
      if (!receipt) {
        return { ok: false, kind: 'uncertain', status: res.status, message: 'Received an incomplete order confirmation. Retry safely.' };
      }
      return { ok: true, receipt, raw: body };
    }
    if (res.status === 409) {
      const code = errorCodeFromBody(body);
      const quote = isRecord(body) ? parseStorefrontQuote(body.quote) : null;
      const version = isRecord(body) && isNonNegativeInt(body.version) ? body.version : undefined;
      if (code === 'VERSION_CONFLICT') {
        return {
          ok: false,
          kind: 'version_conflict',
          version,
          quote,
          message: errorMessageFromBody(body, 'This delivery quote was updated. Please review the latest offer before accepting.'),
        };
      }
      if (code === 'QUOTE_CHANGED') {
        return {
          ok: false,
          kind: 'quote_changed',
          version,
          quote,
          message: errorMessageFromBody(body, 'Prices or terms changed since this quote was sent. Please review and accept again.'),
        };
      }
      if (code === 'INSUFFICIENT_STOCK') {
        return {
          ok: false,
          kind: 'insufficient_stock',
          message: errorMessageFromBody(body, 'One or more items are no longer available in the requested quantity.'),
        };
      }
      return {
        ok: false,
        kind: 'validation_error',
        status: 409,
        message: errorMessageFromBody(body, 'Could not accept this delivery quote.'),
      };
    }
    if (res.status >= 400 && res.status < 500) {
      return {
        ok: false,
        kind: 'validation_error',
        status: res.status,
        message: errorMessageFromBody(body, 'Could not accept this delivery quote.'),
      };
    }
    return {
      ok: false,
      kind: 'uncertain',
      status: res.status,
      message: "We couldn't confirm acceptance. Retry safely without creating a duplicate order.",
    };
  } catch {
    return {
      ok: false,
      kind: 'uncertain',
      message: "We couldn't confirm acceptance. Retry safely without creating a duplicate order.",
    };
  }
}

export async function declineDeliveryRequest(
  baseUrl: string,
  storeId: string,
  requestId: string,
  payload: { buyerToken: string; version: number; reason?: string },
  options: ClientOptions = {},
): Promise<DeliveryRequestDeclineResult> {
  const url = `${baseUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/delivery-requests/${encodeURIComponent(requestId)}/decline`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      options,
    );
    const body = await readJsonSafe(res);
    if (res.ok) {
      return {
        ok: true,
        status: isRecord(body) && isDeliveryRequestStatus(body.status) ? body.status : 'declined',
        message: errorMessageFromBody(body, 'Delivery quote declined. No order was created.'),
      };
    }
    if (res.status === 409) {
      return {
        ok: false,
        kind: 'version_conflict',
        status: 409,
        message: errorMessageFromBody(body, 'This delivery quote was updated. Refresh before declining.'),
      };
    }
    return {
      ok: false,
      kind: res.status >= 400 && res.status < 500 ? 'validation_error' : 'network_error',
      status: res.status,
      message: errorMessageFromBody(body, 'Could not decline this delivery quote.'),
    };
  } catch {
    return {
      ok: false,
      kind: 'network_error',
      message: 'Unable to decline delivery quote right now. Please retry.',
    };
  }
}
