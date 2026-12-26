'use client';
import type {BuyerPaymentSummary,PublicPaymentTerms} from './payment-logic';
import {isVariantOrderable} from '../product-variants';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, Plus, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Product, StorefrontCopy } from '../types';
import { addCartLine, orderKey, readCart, writeCart, type CartLine } from './cart-state';
import { formatMinorAmount } from '../money';
import { BagLine, BagTotals, CartOffersEditor, resolveLineProductDetails } from './StorefrontPanels';
import { writeCartOffers, type QuoteTotals } from './cart-offers';
import { useCartOffers } from './use-cart-offers';
import { useResolvedProducts } from './use-resolved-products';
import {
  fetchPublicOrderTracking,
  formatOrderStatusLabel,
  type PublicOrderTracking,
} from './tracking-logic';
import {
  acceptDeliveryRequest,
  buildCheckoutItems,
  buildCheckoutSignature,
  buildQuoteFingerprint,
  clearCheckoutAttempt,
  clearDeliveryRequestAttempt,
  clearPendingDeliveryRequest,
  compareQuotes,
  declineDeliveryRequest,
  deliveryReasonLabel,
  fetchDeliveryRequest,
  fetchQuote,
  PENDING_DELIVERY_MESSAGE,
  readCheckoutAttempt,
  readPendingDeliveryRequest,
  readSavedOrderReceipt,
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
  type CheckoutAttempt,
  type CheckoutRequestPayload,
  type DeliveryMode,
  type DeliveryZoneOption,
  type PaymentMethod,
  type PendingDeliveryRequest,
  type QuoteRequestPayload,
  type SavedOrderReceipt,
  type ShippingMethod,
  type StorefrontQuote,
  type TaxMode,
} from './checkout-logic';

type DemoOrder = {
  id: string;
  email: string;
  createdAt: string;
  subtotalMinor?: number;
  discountMinor?: number;
  shippingMinor?: number | null;
  taxMode?: TaxMode | null;
  taxRateBps?: number | null;
  taxMinor?: number | null;
  totalMinor: number;
  currency: string;
  shippingMethod?: ShippingMethod;
  deliveryArea?: string;
  deliveryReason?: string | null;
  paymentMethod?: PaymentMethod;
  lines: CartLine[];
  promoCode?: string | null;
  giftNote?: string;
};

type QuoteChangedState = {
  previous: StorefrontQuote;
  next: StorefrontQuote;
  changes: string[];
  message: string;
};

function href(base: string, part: string): string {
  return `${base}${part}`;
}

function money(amountMinor: number, currency: string): string {
  return formatMinorAmount(amountMinor, currency);
}

function readDemoOrder(storeId: string): DemoOrder | null {
  try {
    const raw = localStorage.getItem(orderKey(storeId));
    if (!raw) return null;
    const value = JSON.parse(raw) as DemoOrder;
    return value && typeof value.id === 'string' && typeof value.email === 'string' ? value : null;
  } catch {
    return null;
  }
}

function quoteToTotals(quote: StorefrontQuote | null): QuoteTotals | null {
  if (!quote) return null;
  return {
    subtotalMinor: quote.subtotalMinor,
    discountMinor: quote.discountMinor,
    shippingMinor: quote.shippingMinor,
    taxMinor: quote.taxMinor,
    totalMinor: quote.totalMinor,
    taxMode: quote.taxMode,
    taxRateBps: quote.taxRateBps,
    deliveryReason: quote.deliveryReason,
    deliveryLabel: quote.deliveryLabel,
    promoApplied: quote.promoApplied,
  };
}

function useCart(storeId: string) {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const update = () => setLines(readCart(storeId));
    update();
    const handleUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storeId) update();
    };
    window.addEventListener('rooqx:cart-updated', handleUpdate);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('rooqx:cart-updated', handleUpdate);
      window.removeEventListener('storage', update);
    };
  }, [storeId]);
  return [
    lines,
    (next: CartLine[]) => {
      writeCart(storeId, next);
      setLines(next);
    },
  ] as const;
}

export function CartCount({ storeId }: { storeId: string }) {
  const [lines] = useCart(storeId);
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return count > 0 ? (
    <span className="sf-cart-count" aria-hidden="true">
      {count}
    </span>
  ) : null;
}

export function AddToCart({ storeId, product, large = false }: { storeId: string; product: Product; large?: boolean }) {
  const [added, setAdded] = useState(false);
  const variants = product.variants ?? [];
  const purchasableVariants = variants.filter(isVariantOrderable);
  const requiresVariantChoice = purchasableVariants.length > 1;
  const singleVariantId = purchasableVariants.length === 1 ? purchasableVariants[0].id : undefined;

  return (
    <button
      type="button"
      className={large ? 'sf-button sf-add-large' : 'sf-add-small'}
      disabled={!product.available || requiresVariantChoice || (variants.length > 0 && purchasableVariants.length === 0)}
      title={requiresVariantChoice ? 'Select an option on the product page' : undefined}
      onClick={() => {
        if (requiresVariantChoice) return;
        try {
          addCartLine(storeId, product.id, { variantId: singleVariantId });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1600);
        } catch {
          setAdded(false);
        }
      }}
      aria-label={
        requiresVariantChoice
          ? `Select an option for ${product.name}`
          : product.available
            ? `Add ${product.name} to bag`
            : `${product.name} is sold out`
      }
    >
      {large ? (
        <>
          {added
            ? 'Added to bag'
            : requiresVariantChoice
              ? 'Select options'
              : product.available
                ? 'Add to bag'
                : 'Sold out'}{' '}
          <ShoppingBag size={18} />
        </>
      ) : (
        <>
          <Plus size={17} />{' '}
          <span>
            {requiresVariantChoice
              ? 'Options'
              : product.available
                ? added
                  ? 'Added'
                  : 'Add'
                : 'Sold out'}
          </span>
        </>
      )}
    </button>
  );
}

function buildWhatsAppOrderUrl(
  phone: string | undefined,
  items: { line: CartLine; product: Product }[],
  subtotalMinor: number,
  currency: string,
): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const lines = items.map(({ line, product }) => {
    const { unitPriceMinor } = resolveLineProductDetails(line, product, currency);
    return `• ${product.name} × ${line.quantity} (${money(unitPriceMinor * line.quantity, currency)})`;
  });
  const text = `Hi! I'd like to order:\n${lines.join('\n')}\nSubtotal: ${money(subtotalMinor, currency)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function CartPage({
  storeId,
  products,
  basePath,
  currency: merchantCurrency,
  copy,
  merchantPhone,
  whatsappCheckoutEnabled = true,
  payOnlineEnabled = true,
  demo = false,
  backendUrl = '',
}: {
  storeId: string;
  products: Product[];
  basePath: string;
  currency?: string;
  copy?: StorefrontCopy;
  merchantPhone?: string;
  whatsappCheckoutEnabled?: boolean;
  payOnlineEnabled?: boolean;
  demo?: boolean;
  backendUrl?: string;
}) {
  const [lines, setLines] = useCart(storeId);
  const [offers] = useCartOffers(storeId);
  const resolvedProducts = useResolvedProducts({
    storeId,
    snapshotProducts: products,
    lines,
    demo,
    backendUrl,
  });
  const resolution = useMemo(() => resolveCartLines(lines, resolvedProducts), [lines, resolvedProducts]);
  const currency = merchantCurrency || resolvedProducts[0]?.currency || 'USD';
  const subtotal = resolution.validItems.reduce(
    (sum, item) => sum + item.unitPriceMinor * item.line.quantity,
    0,
  );
  const waItems = resolution.validItems
    .filter((entry): entry is typeof entry & { product: Product } => Boolean(entry.product))
    .map(({ line, product }) => ({ line, product }));
  const waUrl = whatsappCheckoutEnabled ? buildWhatsAppOrderUrl(merchantPhone, waItems, subtotal, currency) : null;
  const update = (index: number, quantity: number) =>
    setLines(
      quantity <= 0
        ? lines.filter((_, i) => i !== index)
        : lines.map((line, i) => (i === index ? { ...line, quantity: Math.min(quantity, 99) } : line)),
    );

  return (
    <main className="sf-container sf-functional-page sf-bag-page">
      <div className="sf-bag-page-head">
        <span className="sf-eyebrow">Shopping Bag</span>
        <h1>Your Shopping Bag</h1>
        <p>Review your items and proceed to checkout.</p>
      </div>
      {lines.length === 0 ? (
        <div className="sf-rich-empty sf-bag-page-empty">
          <span>
            <ShoppingBag size={32} />
          </span>
          <h2>{copy?.emptyBagTitle || 'Your bag is empty'}</h2>
          <p>{copy?.emptyBagText || 'Browse the catalog to add items to your bag.'}</p>
          <Link className="sf-button" href={href(basePath, '/shop')}>
            Browse Catalog <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="sf-bag-page-layout">
          <section className="sf-bag-page-items" aria-label="Shopping bag items">
            {resolution.resolved.map(({ index, line, product, issue }) =>
              product ? (
                <div key={`${product.id}-${line.variantId || ''}-${line.color || ''}-${line.size || ''}-${index}`}>
                  <BagLine
                    line={line}
                    product={product}
                    basePath={basePath}
                    currency={currency}
                    onQuantity={(quantity) => update(index, quantity)}
                    onRemove={() => update(index, 0)}
                  />
                  {issue && (
                    <div role="alert" className="sf-line-issue">
                      <span>{issue.message}</span>
                      {issue.code === 'missing_variant' && (
                        <Link href={href(basePath, `/products/${product.slug}`)}>Choose option</Link>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <article key={`missing-${line.productId}-${index}`} className="sf-bag-line sf-bag-line-blocked">
                  <div className="sf-panel-line-copy">
                    <div className="sf-panel-line-top">
                      <h3>Unavailable item</h3>
                      <strong>× {line.quantity}</strong>
                    </div>
                    <p role="alert" className="sf-error">
                      {issue?.message || 'This item is no longer available in this store.'}
                    </p>
                    <div className="sf-panel-line-actions">
                      <button type="button" className="sf-mini-remove" onClick={() => update(index, 0)}>
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>
                </article>
              ),
            )}
          </section>
          <aside className="sf-bag-page-summary">
            <h2>Order Summary</h2>
            <CartOffersEditor storeId={storeId} />
            <BagTotals subtotalMinor={subtotal} promoCode={offers.promoCode} currency={currency} />
            {resolution.blockingIssues.length > 0 ? (
              <p role="alert" className="sf-error">
                Resolve unavailable or incomplete items before checkout.
              </p>
            ) : (
              <>
                {payOnlineEnabled && (
                  <Link className="sf-button sf-checkout-link" href={href(basePath, '/checkout')}>
                    Proceed to Checkout <ArrowRight size={16} />
                  </Link>
                )}
                {waUrl && (
                  <a className="sf-button sf-wa-button" href={waUrl} target="_blank" rel="noopener noreferrer">
                    Continue Order on WhatsApp <ArrowRight size={16} />
                  </a>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

function QuoteBreakdownCard({ quote }: { quote: StorefrontQuote }) {
  const shippingReason = deliveryReasonLabel(quote.deliveryReason, quote.deliveryLabel);
  const taxText = taxLabel(quote.taxMode, quote.taxRateBps);
  return (
    <div className="sf-bag-totals">
      {quote.inventoryTerms?.type==='backorder'&&<p>Available to order · estimated delivery {quote.inventoryTerms.minDays}–{quote.inventoryTerms.maxDays} days.</p>}
      {quote.inventoryTerms?.type==='unavailable'&&<p role="alert">Requested basket unavailable.</p>}
      <div>
        <span>Subtotal</span>
        <strong>{money(quote.subtotalMinor, quote.currency)}</strong>
      </div>
      {quote.discountMinor > 0 && (
        <div className="sf-discount">
          <span>Discount{quote.promoApplied?.code ? ` (${quote.promoApplied.code})` : ''}</span>
          <strong>−{money(quote.discountMinor, quote.currency)}</strong>
        </div>
      )}
      <div>
        <span>Shipping{shippingReason ? ` · ${shippingReason}` : ''}</span>
        <strong>
          {quote.shippingMinor === null
            ? 'Pending quote'
            : quote.shippingMinor > 0
              ? money(quote.shippingMinor, quote.currency)
              : 'Free'}
        </strong>
      </div>
      {(quote.taxMode === 'inclusive' || quote.taxMode === 'exclusive' || (quote.taxMinor !== null && quote.taxMinor > 0)) && (
        <div>
          <span>{taxText || 'Tax'}</span>
          <strong>{quote.taxMinor === null ? 'Pending' : money(quote.taxMinor, quote.currency)}</strong>
        </div>
      )}
      <div className="sf-total">
        <span>Total</span>
        <strong>{quote.totalMinor === null ? 'Pending quote' : money(quote.totalMinor, quote.currency)}</strong>
      </div>
    </div>
  );
}

function PaymentTermsDetails({terms}:{terms:PublicPaymentTerms}){
 const balance=terms.acceptedTotalMinor-terms.amountDueNowMinor;
 return <div className="sf-status-notice" aria-label="Agreed payment terms">
   <strong>{terms.arrangement==='full_pod'?'Pay on delivery':terms.arrangement.startsWith('deposit')?'Deposit agreement':'Full prepayment'}</strong>
   <p>Due now <strong>{money(terms.amountDueNowMinor,terms.currency)}</strong></p>
   {balance>0&&<p>Remaining {money(balance,terms.currency)} {terms.remainderDue==='on_delivery'?'on delivery':'before dispatch'}.</p>}
   <p>Placing this order does not confirm funds.</p>
 </div>;
}
function BuyerPaymentDetails({summary,currency}:{summary:BuyerPaymentSummary|null|undefined;currency:string}){
 if(!summary||summary.legacyUnknown)return <p className="sf-status-notice">Historical payment amount unknown. Please ask the store to verify; no new payment is requested.</p>;
 return <div className="sf-status-notice" aria-label="Verified payment balance">
  {summary.terms&&<p>Agreed: {summary.terms.arrangement.replaceAll('_',' ')} · {summary.terms.remainderDue.replaceAll('_',' ')}</p>}
  <p>Verified received: <strong>{money(summary.netReceivedMinor??0,currency)}</strong></p>
  {(summary.refundsMinor??0)>0&&<p>Refunded: {money(summary.refundsMinor!,currency)}</p>}
  {(summary.excessMinor??0)>0&&<p>Excess received: {money(summary.excessMinor!,currency)}</p>}
  {summary.reviewRequired||summary.paymentStatus==='refunded'?<p>{summary.paymentStatus==='refunded'?'Payment refunded.':'Payment under review.'} No collection is requested.</p>:<>
   <p>Outstanding balance: <strong>{money(summary.balanceMinor??0,currency)}</strong></p>
   {(summary.depositGapMinor??0)>0&&<p>Remaining deposit: {money(summary.depositGapMinor!,currency)}</p>}
   {(summary.stillRequiredBeforeDispatchMinor??0)>0&&<p>Required before dispatch: {money(summary.stillRequiredBeforeDispatchMinor!,currency)}</p>}
   {(summary.collectionOnDeliveryMinor??0)>0&&<p>Agreed collection on delivery: {money(summary.collectionOnDeliveryMinor!,currency)}</p>}
  </>}
 </div>;
}

export function CheckoutPage({
  storeId,
  products,
  basePath,
  demo,
  currency: merchantCurrency,
  copy,
  merchantPhone,
  whatsappCheckoutEnabled = true,
  payOnlineEnabled = true,
  payOnDeliveryEnabled = true,
  bankTransferEnabled = false,
  allowPickup = true,
  deliveryMode,
  deliveryZones,
  backendUrl = '',
}: {
  storeId: string;
  products: Product[];
  basePath: string;
  demo: boolean;
  currency?: string;
  copy?: StorefrontCopy;
  merchantPhone?: string;
  whatsappCheckoutEnabled?: boolean;
  payOnlineEnabled?: boolean;
  payOnDeliveryEnabled?: boolean;
  bankTransferEnabled?:boolean;
  allowPickup?: boolean;
  deliveryMode?: DeliveryMode;
  deliveryZones?: DeliveryZoneOption[];
  backendUrl?: string;
}) {
  const router = useRouter();
  const [lines, setLines] = useCart(storeId);
  const [offers] = useCartOffers(storeId);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('delivery');
  const [deliveryArea, setDeliveryArea] = useState('');
  const [deliveryZoneId, setDeliveryZoneId] = useState('');

  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestingFee, setRequestingFee] = useState(false);
  const [checkingRequest, setCheckingRequest] = useState(false);
  const [acceptingQuote, setAcceptingQuote] = useState(false);
  const [decliningQuote, setDecliningQuote] = useState(false);

  const [quote, setQuote] = useState<StorefrontQuote | null>(null);
  const [acceptedBackorderQuote,setAcceptedBackorderQuote]=useState<string|null>(null);
  const backorderSignature=quote?.inventoryTerms?.type==='backorder'?JSON.stringify(quote):null;
  const needsBackorderConsent=backorderSignature!==null&&backorderSignature!==acceptedBackorderQuote;
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteChanged, setQuoteChanged] = useState<QuoteChangedState | null>(null);
  const [quoteRefreshNonce, setQuoteRefreshNonce] = useState(0);

  const [pendingAttempt, setPendingAttempt] = useState<CheckoutAttempt | null>(null);
  const [pendingRequest, setPendingRequest] = useState<PendingDeliveryRequest | null>(null);

  const quoteSeqRef = useRef(0);
  const latestFingerprintRef = useRef('');

  const pickupAvailable = allowPickup !== false;
  useEffect(() => {
    if (!pickupAvailable && shippingMethod === 'pickup') {
      setShippingMethod('delivery');
    }
  }, [pickupAvailable, shippingMethod]);

  const enabledMethods = useMemo(() => {
    const list: Array<{ id: 'gateway' | 'pod' | 'bank_transfer'; label: string }> = [];
    if (payOnlineEnabled !== false) list.push({ id: 'gateway', label: 'Pay online (card / bank)' });
    if(bankTransferEnabled)list.push({id:'bank_transfer',label:'Bank transfer (seller verifies)'});
    if (payOnDeliveryEnabled !== false) list.push({ id: 'pod', label: 'Pay on delivery' });
    return list;
  }, [payOnlineEnabled, payOnDeliveryEnabled,bankTransferEnabled]);

  const [paymentMethod, setPaymentMethod] = useState<'gateway' | 'pod' | 'bank_transfer'>(enabledMethods[0]?.id ?? 'gateway');
  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(enabledMethods[0].id);
    }
  }, [enabledMethods, paymentMethod]);

  const resolvedProducts = useResolvedProducts({
    storeId,
    snapshotProducts: products,
    lines,
    demo,
    backendUrl,
  });
  const resolution = useMemo(() => resolveCartLines(lines, resolvedProducts), [lines, resolvedProducts]);
  const checkoutItems = useMemo(() => buildCheckoutItems(resolution.validItems), [resolution.validItems]);
  const currency = merchantCurrency || resolvedProducts[0]?.currency || 'USD';
  const quoteCurrency = quote?.currency || currency;
  const subtotal = resolution.validItems.reduce(
    (sum, item) => sum + item.unitPriceMinor * item.line.quantity,
    0,
  );
  const fullAddress = useMemo(
    () => [address.trim(), city.trim(), postalCode.trim()].filter(Boolean).join(', '),
    [address, city, postalCode],
  );

  const waItems = resolution.validItems
    .filter((entry): entry is typeof entry & { product: Product } => Boolean(entry.product))
    .map(({ line, product }) => ({ line, product }));
  const waUrl = whatsappCheckoutEnabled ? buildWhatsAppOrderUrl(merchantPhone, waItems, subtotal, currency) : null;

  const zoneOptions = useMemo(() => {
    if (quote?.candidateZones && quote.candidateZones.length > 0) return quote.candidateZones;
    return deliveryZones ?? [];
  }, [quote?.candidateZones, deliveryZones]);

  const completeOrderWithReceipt = useCallback(
    (receipt: SavedOrderReceipt) => {
      writeSavedOrderReceipt(storeId, receipt);
      clearCheckoutAttempt(storeId);
      clearDeliveryRequestAttempt(storeId);
      clearPendingDeliveryRequest(storeId);
      setPendingAttempt(null);
      setPendingRequest(null);
      setLines([]);
      writeCartOffers(storeId, { promoCode: null, giftNote: '' });
      router.push(href(basePath, '/order/confirmation'));
    },
    [storeId, basePath, router, setLines],
  );

  const refreshDeliveryRequest = useCallback(
    async (req: PendingDeliveryRequest) => {
      if (demo || !backendUrl) return;
      setCheckingRequest(true);
      setError('');
      const res = await fetchDeliveryRequest(backendUrl, storeId, req.requestId, req.buyerToken, req);
      setCheckingRequest(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      if (res.receipt) {
        completeOrderWithReceipt(res.receipt);
        return;
      }
      if (res.request.status === 'declined' || res.request.status === 'expired') {
        clearPendingDeliveryRequest(storeId);
        setPendingRequest(null);
        setInfoMessage(
          res.request.status === 'declined'
            ? 'Delivery quote declined. No order was created.'
            : 'This delivery quote expired. Please request a new quote.',
        );
        return;
      }
      writePendingDeliveryRequest(storeId, res.request);
      setPendingRequest(res.request);
    },
    [demo, backendUrl, storeId, completeOrderWithReceipt],
  );

  // Hydrate persisted uncertain attempt and pending delivery request after reload.
  useEffect(() => {
    if (demo) return;
    const savedAttempt = readCheckoutAttempt(storeId);
    if (savedAttempt && (savedAttempt.status === 'pending' || savedAttempt.status === 'unknown' || savedAttempt.status === 'conflict')) {
      setPendingAttempt(savedAttempt);
      const p = savedAttempt.payload;
      if (p.customerEmail) setEmail(p.customerEmail);
      if (p.customerName) setFullName(p.customerName);
      if (p.customerPhone) setPhone(p.customerPhone);
      if (p.shippingMethod) setShippingMethod(p.shippingMethod);
      if (p.deliveryArea) setDeliveryArea(p.deliveryArea);
      if (p.deliveryZoneId) setDeliveryZoneId(p.deliveryZoneId);
      if (p.address) setAddress(p.address);
    }
    const savedRequest = readPendingDeliveryRequest(storeId);
    if (savedRequest && (savedRequest.status === 'awaiting_seller_acceptance' || savedRequest.status === 'awaiting_seller' || savedRequest.status === 'awaiting_buyer' || savedRequest.status==='converted')) {
      setPendingRequest(savedRequest);
      if (savedRequest.customerEmail) setEmail(savedRequest.customerEmail);
      if (savedRequest.customerName) setFullName(savedRequest.customerName);
      if (savedRequest.customerPhone) setPhone(savedRequest.customerPhone);
      if (savedRequest.deliveryArea) setDeliveryArea(savedRequest.deliveryArea);
      if (savedRequest.deliveryZoneId) setDeliveryZoneId(savedRequest.deliveryZoneId);
      if (savedRequest.address) setAddress(savedRequest.address);
      if (backendUrl) {
        void refreshDeliveryRequest(savedRequest);
      }
    }
  }, [storeId, demo, backendUrl, refreshDeliveryRequest]);

  const [acceptedDepositQuote,setAcceptedDepositQuote]=useState<string|null>(null);
  const depositSignature=quote?.paymentTerms?.arrangement.startsWith('deposit')?JSON.stringify(quote):null;
  const needsDepositConsent=Boolean(depositSignature&&acceptedDepositQuote!==depositSignature);
  const quoteRequest: QuoteRequestPayload | null = useMemo(() => {
    if (demo || !backendUrl || !resolution.canCheckout || checkoutItems.length === 0) return null;
    return {
      items: checkoutItems,
      paymentMethod,
      ...(offers.promoCode ? { promoCode: offers.promoCode } : {}),
      shippingMethod,
      ...(shippingMethod === 'delivery' && deliveryArea.trim() ? { deliveryArea: deliveryArea.trim() } : {}),
      ...(shippingMethod === 'delivery' && deliveryZoneId ? { deliveryZoneId } : {}),
      ...(shippingMethod === 'delivery' && fullAddress ? { address: fullAddress } : {}),
    };
  }, [demo, backendUrl, resolution.canCheckout, checkoutItems, offers.promoCode, shippingMethod, deliveryArea, deliveryZoneId, fullAddress,paymentMethod]);

  const quoteFingerprint = useMemo(
    () => (quoteRequest ? buildQuoteFingerprint(quoteRequest) : ''),
    [quoteRequest],
  );

  useEffect(() => {
    latestFingerprintRef.current = quoteFingerprint;
    // Immediately clear stale quote whenever inputs change.
    setQuote(null);
    setQuoteError('');
    setQuoteChanged(null);

    if (!quoteRequest || !quoteFingerprint || pendingRequest) {
      setQuoteLoading(false);
      return;
    }

    const seq = ++quoteSeqRef.current;
    const controller = new AbortController();
    setQuoteLoading(true);

    const timer = window.setTimeout(() => {
      void fetchQuote(backendUrl, storeId, quoteRequest, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return;
        if (seq !== quoteSeqRef.current || latestFingerprintRef.current !== quoteFingerprint) return;
        setQuoteLoading(false);
        if (!result.ok) {
          if (result.kind === 'aborted') return;
          setQuote(null);
          setQuoteError(result.message);
          return;
        }
        setQuoteError('');
        setQuote(result.quote);
      });
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [quoteRequest, quoteFingerprint, backendUrl, storeId, quoteRefreshNonce, pendingRequest]);

  const removeCartLineAt = (index: number) => {
    setLines(lines.filter((_, i) => i !== index));
  };

  async function executeCheckout(payload: CheckoutRequestPayload, signature: string) {
    setSubmitting(true);
    setError('');
    setInfoMessage('');

    const attempt: CheckoutAttempt = {
      idempotencyKey: payload.idempotencyKey,
      payloadSignature: signature,
      payload,
      status: 'pending',
      createdAt: pendingAttempt?.payloadSignature === signature ? pendingAttempt.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    writeCheckoutAttempt(storeId, attempt);
    setPendingAttempt(attempt);

    const result = await submitCheckout(backendUrl, storeId, payload);
    setSubmitting(false);

    if (result.ok) {
      if(result.request){
        writePendingDeliveryRequest(storeId,result.request);setPendingRequest(result.request);
        clearCheckoutAttempt(storeId);setPendingAttempt(null);
        if(result.request.orderCreated)void refreshDeliveryRequest(result.request);
      }else completeOrderWithReceipt(result.receipt);

      return;
    }

    if (result.kind === 'uncertain') {
      const unknownAttempt: CheckoutAttempt = {
        ...attempt,
        status: 'unknown',
        updatedAt: new Date().toISOString(),
        lastError: result.message,
      };
      writeCheckoutAttempt(storeId, unknownAttempt);
      setPendingAttempt(unknownAttempt);
      setError(result.message);
      return;
    }

    if (result.kind === 'quote_changed') {
      // Backend guaranteed zero writes — clear pending attempt and require explicit re-acceptance.
      clearCheckoutAttempt(storeId);
      setPendingAttempt(null);
      if (result.quote) {
        const diff = compareQuotes(payload.acceptedQuote, result.quote);
        setQuote(result.quote);
        setQuoteChanged({
          previous: payload.acceptedQuote,
          next: result.quote,
          changes: diff.changes.length > 0 ? diff.changes : ['pricing or terms'],
          message: result.message,
        });
      }
      setError(result.message);
      return;
    }

    if (result.kind === 'requires_delivery_review') {
      clearCheckoutAttempt(storeId);
      setPendingAttempt(null);
      if (result.quote) setQuote(result.quote);
      setError(result.message);
      return;
    }

    if (result.kind === 'idempotency_conflict') {
      const conflictAttempt: CheckoutAttempt = {
        ...attempt,
        status: 'conflict',
        updatedAt: new Date().toISOString(),
        lastError: result.message,
      };
      writeCheckoutAttempt(storeId, conflictAttempt);
      setPendingAttempt(conflictAttempt);
      setError(result.message);
      return;
    }

    // Definitive validation / stock error: zero writes guaranteed.
    clearCheckoutAttempt(storeId);
    setPendingAttempt(null);
    setError(result.message);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setInfoMessage('');

    if (lines.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    if (!resolution.canCheckout) {
      setError('Resolve unavailable or incomplete items in your bag before checkout.');
      return;
    }
    if (enabledMethods.length === 0) {
      setError('Online checkout is currently unavailable for this store.');
      return;
    }
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!phone.trim()) {
      setError('Please enter your phone or WhatsApp number.');
      return;
    }
    if (!demo && !email.trim()) {
      setError('Please enter your email.');
      return;
    }
    if (shippingMethod === 'delivery' && !address.trim()) {
      setError('Please enter your delivery address.');
      return;
    }

    if (demo) {
      if (!email.trim()) {
        setError('Please enter your email.');
        return;
      }
      const order: DemoOrder = {
        id: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        email: email.trim(),
        createdAt: new Date().toISOString(),
        subtotalMinor: subtotal,
        discountMinor: 0,
        shippingMinor: shippingMethod === 'pickup' ? 0 : 0,
        taxMode: 'disabled',
        taxRateBps: 0,
        taxMinor: 0,
        totalMinor: subtotal,
        currency,
        shippingMethod,
        deliveryArea: shippingMethod === 'delivery' ? deliveryArea.trim() || city.trim() : undefined,
        deliveryReason: shippingMethod === 'pickup' ? 'pickup' : 'free',
        paymentMethod,
        lines: resolution.validItems.map((item) => item.line),
        promoCode: offers.promoCode,
        giftNote: offers.giftNote,
      };
      try {
        localStorage.setItem(orderKey(storeId), JSON.stringify(order));
        setLines([]);
        writeCartOffers(storeId, { promoCode: null, giftNote: '' });
        router.push(href(basePath, '/order/confirmation'));
      } catch {
        setError('The demo order could not be saved in this browser.');
      }
      return;
    }

    if (!backendUrl) {
      setError('Storefront backend URL is not configured.');
      return;
    }
    if (quoteLoading) {
      setError('Please wait for the latest quote before placing your order.');
      return;
    }
    if (quoteError || !quote) {
      setError('We could not verify the latest total. Retry the quote before placing your order.');
      return;
    }
    if(quote.inventoryTerms?.type==='unavailable'){setError('This basket is unavailable. Update your bag.');return;}
    if(needsBackorderConsent){setError('Accept the supplier delivery estimate before placing your order.');return;}
    if(!quote.paymentTerms||needsDepositConsent){setError('Review and accept the latest payment terms before placing your order.');return;}
    if (quote.status !== 'ready' || quote.totalMinor === null || quote.shippingMinor === null) {
      setError(
        quote.status === 'requires_review'
          ? PENDING_DELIVERY_MESSAGE
          : quote.status === 'needs_location'
            ? 'Please enter your delivery area to calculate shipping.'
            : quote.message || 'This delivery choice is unavailable.',
      );
      return;
    }
    if (quoteChanged) {
      setError('Please accept the updated quote before placing your order.');
      return;
    }

    const basePayload: Omit<CheckoutRequestPayload, 'idempotencyKey'> = {
      customerName: fullName.trim(),
      customerPhone: phone.trim(),
      ...(email.trim() ? { customerEmail: email.trim() } : {}),
      shippingMethod,
      ...(shippingMethod === 'delivery' && deliveryArea.trim() ? { deliveryArea: deliveryArea.trim() } : {}),
      ...(shippingMethod === 'delivery' && deliveryZoneId ? { deliveryZoneId } : {}),
      address: shippingMethod === 'pickup' ? 'Store pickup' : fullAddress,
      ...(offers.giftNote ? { notes: offers.giftNote } : {}),
      ...(offers.promoCode ? { promoCode: offers.promoCode } : {}),
      paymentMethod,
      items: checkoutItems,
      acceptedQuote: quote,
    };
    const signature = buildCheckoutSignature(basePayload);
    const attemptKey = resolveAttemptKey(storeId, signature);
    if (attemptKey.conflictWithPending) {
      setPendingAttempt(attemptKey.conflictWithPending);
      setError(
        'An earlier order attempt is still unconfirmed. Retry the same order or discard it before starting a new checkout.',
      );
      return;
    }

    await executeCheckout({ ...basePayload, idempotencyKey: attemptKey.idempotencyKey }, signature);
  }

  async function handleRequestDeliveryFee() {
    setError('');
    setInfoMessage('');
    if (!backendUrl || !resolution.canCheckout) return;
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setError('Enter your full name, phone number, and delivery address to request a delivery fee.');
      return;
    }
    const payloadBase = {
      items: checkoutItems,
      ...(offers.promoCode ? { promoCode: offers.promoCode } : {}),
      shippingMethod: 'delivery' as const,
      ...(deliveryArea.trim() ? { deliveryArea: deliveryArea.trim() } : {}),
      ...(deliveryZoneId ? { deliveryZoneId } : {}),
      address: fullAddress,
      customerName: fullName.trim(),
      customerPhone: phone.trim(),
      ...(email.trim() ? { customerEmail: email.trim() } : {}),
      ...(offers.giftNote ? { notes: offers.giftNote } : {}),
      paymentMethod,
    };
    const sig = JSON.stringify(payloadBase);
    const keyInfo = resolveDeliveryRequestAttemptKey(storeId, sig);
    writeDeliveryRequestAttempt(storeId, {
      idempotencyKey: keyInfo.idempotencyKey,
      payloadSignature: sig,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    setRequestingFee(true);
    const res = await submitDeliveryRequest(backendUrl, storeId, {
      ...payloadBase,
      idempotencyKey: keyInfo.idempotencyKey,
    });
    setRequestingFee(false);

    if (!res.ok) {
      if (res.kind === 'uncertain') {
        writeDeliveryRequestAttempt(storeId, {
          idempotencyKey: keyInfo.idempotencyKey,
          payloadSignature: sig,
          status: 'unknown',
          createdAt: new Date().toISOString(),
        });
      } else {
        clearDeliveryRequestAttempt(storeId);
      }
      setError(res.message);
      return;
    }

    clearDeliveryRequestAttempt(storeId);
    writePendingDeliveryRequest(storeId, res.request);
    setPendingRequest(res.request);
    setInfoMessage(res.request.message || PENDING_DELIVERY_MESSAGE);
  }

  async function handleAcceptPendingRequest() {
    if (!pendingRequest || !pendingRequest.quote || pendingRequest.quote.status !== 'ready'||pendingRequest.quote.inventoryTerms?.type==='unavailable') return;
    if (!backendUrl) {
      setError('Storefront backend URL is not configured.');
      return;
    }
    setError('');
    setInfoMessage('');
    const acceptSig = JSON.stringify({
      requestId: pendingRequest.requestId,
      version: pendingRequest.version,
      quote: pendingRequest.quote,
    });
    const acceptKey =
      pendingRequest.acceptSignature === acceptSig && pendingRequest.acceptIdempotencyKey
        ? pendingRequest.acceptIdempotencyKey
        : crypto.randomUUID();
    const updatedReq: PendingDeliveryRequest = {
      ...pendingRequest,
      acceptIdempotencyKey: acceptKey,
      acceptSignature: acceptSig,
      updatedAt: new Date().toISOString(),
    };
    writePendingDeliveryRequest(storeId, updatedReq);
    setPendingRequest(updatedReq);

    setAcceptingQuote(true);
    const res = await acceptDeliveryRequest(backendUrl, storeId, pendingRequest.requestId, {
      buyerToken: pendingRequest.buyerToken,
      version: pendingRequest.version,
      acceptedQuote: pendingRequest.quote,
      idempotencyKey: acceptKey,
      customerEmail: pendingRequest.customerEmail || email.trim() || undefined,
      deliveryArea: pendingRequest.deliveryArea || deliveryArea.trim() || undefined,
      promoCode: pendingRequest.promoCode ?? offers.promoCode,
    });
    setAcceptingQuote(false);

    if (res.ok) {
      completeOrderWithReceipt(res.receipt);
      return;
    }
    if (res.kind === 'uncertain') {
      setError(res.message);
      return;
    }
    if (res.kind === 'quote_changed' || res.kind === 'version_conflict') {
      const refreshed: PendingDeliveryRequest = {
        ...updatedReq,
        version: res.version ?? updatedReq.version,
        quote: res.quote ?? updatedReq.quote,
        acceptIdempotencyKey: undefined,
        acceptSignature: undefined,
        updatedAt: new Date().toISOString(),
      };
      writePendingDeliveryRequest(storeId, refreshed);
      setPendingRequest(refreshed);
      setError(res.message);
      return;
    }
    setError(res.message);
  }

  async function handleDeclinePendingRequest() {
    if (!pendingRequest || !backendUrl) return;
    setError('');
    setInfoMessage('');
    setDecliningQuote(true);
    const res = await declineDeliveryRequest(backendUrl, storeId, pendingRequest.requestId, {
      buyerToken: pendingRequest.buyerToken,
      version: pendingRequest.version,
    });
    setDecliningQuote(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    clearPendingDeliveryRequest(storeId);
    setPendingRequest(null);
    setInfoMessage(res.message || 'Delivery quote declined. No order was created.');
  }

  const canPlaceOrder =
    lines.length > 0 &&
    resolution.canCheckout &&
    enabledMethods.length > 0 &&
    !submitting &&
    (demo ||
      (!quoteLoading &&
        !quoteError &&
        quote !== null &&
        quote.status === 'ready' &&
        quote.inventoryTerms?.type!=='unavailable' && !needsBackorderConsent && Boolean(quote.paymentTerms) && !needsDepositConsent &&
        quote.totalMinor !== null &&
        quote.shippingMinor !== null &&
        !quoteChanged &&
        !pendingRequest));

  const showPendingReviewCard = Boolean(pendingRequest);
  const showEmptyBag = lines.length === 0 && !showPendingReviewCard && !pendingAttempt;

  return (
    <main className="sf-container sf-functional-page sf-checkout-page">
      <div className="sf-bag-page-head">
        <span className="sf-eyebrow">Checkout</span>
        <h1>Checkout</h1>
        <p>Review your selection and delivery details.</p>
      </div>
      {demo && <div className="sf-demo-notice">Demo checkout: no payment is taken and no real order is created.</div>}
      {infoMessage && (
        <p role="status" className="sf-status-notice">
          {infoMessage}
        </p>
      )}

      {pendingAttempt && (
        <section role="alert" className="sf-checkout-alert sf-checkout-alert-warn">
          <div className="sf-checkout-alert-head">
            <AlertCircle size={18} />
            <strong>
              {pendingAttempt.status === 'conflict'
                ? 'Previous checkout attempt conflict'
                : 'Unconfirmed checkout attempt'}
            </strong>
          </div>
          <p>
            {pendingAttempt.lastError ||
              "We couldn't confirm whether your previous order went through. Retry safely to check without creating a duplicate order."}
          </p>
          <div className="sf-checkout-alert-actions">
            {pendingAttempt.status !== 'conflict' && (
              <button
                type="button"
                className="sf-button"
                disabled={submitting}
                onClick={() => {
                  void executeCheckout(pendingAttempt.payload, pendingAttempt.payloadSignature);
                }}
              >
                {submitting ? 'Checking order…' : 'Retry same order'} <RefreshCw size={15} />
              </button>
            )}
            <button
              type="button"
              className="sf-button sf-button-secondary"
              disabled={submitting}
              onClick={() => {
                clearCheckoutAttempt(storeId);
                setPendingAttempt(null);
                setError('');
                setQuoteRefreshNonce((n) => n + 1);
              }}
            >
              Start a new checkout
            </button>
          </div>
        </section>
      )}

      {showPendingReviewCard && pendingRequest ? (() => {
        const isConverted =
          pendingRequest.status === 'converted' ||
          pendingRequest.status === 'accepted' ||
          pendingRequest.orderCreated;
        const heading = isConverted
          ? 'Order created'
          : pendingRequest.status === 'awaiting_buyer'
            ? 'Delivery quote ready for your approval'
            : pendingRequest.status === 'awaiting_seller_acceptance' ? 'Waiting for seller acceptance'
            : pendingRequest.status === 'awaiting_seller'
              ? 'Delivery fee pending review'
              : 'Delivery quote closed';
        return (
        <section className="sf-checkout-review-card" aria-live="polite">
          <div className="sf-checkout-alert-head">
            <Clock size={20} />
            <div>
              <h2>{heading}</h2>
              <small>
                Request reference: <strong>{pendingRequest.requestId}</strong> · Version {pendingRequest.version}
              </small>
            </div>
          </div>

          {(pendingRequest.status === 'awaiting_seller_acceptance'||pendingRequest.status === 'awaiting_seller') && !isConverted ? (
            <>
              <p className="sf-status-notice">{pendingRequest.status==="awaiting_seller_acceptance"?"Waiting for seller acceptance. This is a request only.":PENDING_DELIVERY_MESSAGE}</p>
              <p className="sf-muted-note">
                No order has been created, no stock is reserved and no payment is due yet. Your items stay saved while the seller reviews your request.
              </p>
              {pendingRequest.quote && <QuoteBreakdownCard quote={pendingRequest.quote} />}
              {error && (
                <p role="alert" className="sf-error">
                  {error}
                </p>
              )}
              <div className="sf-checkout-alert-actions">
                <button
                  type="button"
                  className="sf-button"
                  disabled={checkingRequest}
                  onClick={() => void refreshDeliveryRequest(pendingRequest)}
                >
                  {checkingRequest ? 'Checking status…' : 'Check request status'} <RefreshCw size={15} />
                </button>
                <button
                  type="button"
                  className="sf-button sf-button-secondary"
                  disabled={checkingRequest}
                  onClick={() => {
                    clearPendingDeliveryRequest(storeId);
                    setPendingRequest(null);
                    setInfoMessage('Returned to checkout. Your previous request remains with the seller until declined or expired.');
                  }}
                >
                  Edit checkout selection
                </button>
              </div>
            </>
          ) : isConverted ? (
            <>
              <p className="sf-status-notice">
                {pendingRequest.orderNumber
                  ? `Order ${pendingRequest.orderNumber} has been created from this delivery quote.`
                  : 'Your order has been created from this delivery quote.'}
              </p>
              {pendingRequest.quote && <QuoteBreakdownCard quote={pendingRequest.quote} />}
              {error && (
                <p role="alert" className="sf-error">
                  {error}
                </p>
              )}
              <div className="sf-checkout-alert-actions">
                <button
                  type="button"
                  className="sf-button"
                  onClick={() => {
                    clearPendingDeliveryRequest(storeId);
                    setPendingRequest(null);
                    setError('');
                  }}
                >
                  Start a new checkout
                </button>
                <button
                  type="button"
                  className="sf-quiet-action"
                  disabled={checkingRequest}
                  onClick={() => void refreshDeliveryRequest(pendingRequest)}
                >
                  Refresh
                </button>
              </div>
            </>
          ) : pendingRequest.status === 'awaiting_buyer' ? (
            <>
              <p className="sf-status-notice">
                The seller sent a delivery quote. Review the full total below and choose whether to accept or decline.
              </p>
              {pendingRequest.quote && <QuoteBreakdownCard quote={pendingRequest.quote} />}
              {error && (
                <p role="alert" className="sf-error">
                  {error}
                </p>
              )}
              <div className="sf-checkout-alert-actions">
                {pendingRequest.quote?.paymentTerms&&<PaymentTermsDetails terms={pendingRequest.quote.paymentTerms}/>}
                <button
                  type="button"
                  className="sf-button"
                  disabled={acceptingQuote || decliningQuote || !pendingRequest.quote || pendingRequest.quote.status !== 'ready'||pendingRequest.quote.inventoryTerms?.type==='unavailable'}
                  onClick={() => void handleAcceptPendingRequest()}
                >
                  {acceptingQuote ? 'Placing order…' : pendingRequest.quote?.paymentTerms?.arrangement.startsWith('deposit')?'Accept payment terms & Place Order':pendingRequest.quote?.inventoryTerms?.type==='backorder'?'Accept estimate & Place Order':'Accept & Place Order'} <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="sf-button sf-button-secondary"
                  disabled={acceptingQuote || decliningQuote}
                  onClick={() => void handleDeclinePendingRequest()}
                >
                  {decliningQuote ? 'Declining…' : 'Decline quote'}
                </button>
                <button
                  type="button"
                  className="sf-quiet-action"
                  disabled={checkingRequest}
                  onClick={() => void refreshDeliveryRequest(pendingRequest)}
                >
                  Refresh
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="sf-status-notice">
                {pendingRequest.message || 'This delivery quote is no longer active.'}
              </p>
              {error && (
                <p role="alert" className="sf-error">
                  {error}
                </p>
              )}
              <div className="sf-checkout-alert-actions">
                <button
                  type="button"
                  className="sf-button"
                  onClick={() => {
                    clearPendingDeliveryRequest(storeId);
                    setPendingRequest(null);
                    setError('');
                  }}
                >
                  Start a new checkout
                </button>
                <button
                  type="button"
                  className="sf-quiet-action"
                  disabled={checkingRequest}
                  onClick={() => void refreshDeliveryRequest(pendingRequest)}
                >
                  Refresh
                </button>
              </div>
            </>
          )}
        </section>
        );
      })() : showEmptyBag ? (
        <div className="sf-rich-empty sf-bag-page-empty">
          <span>
            <ShoppingBag size={32} />
          </span>
          <h2>{copy?.emptyBagTitle || 'Your bag is empty'}</h2>
          <p>{copy?.emptyBagText || 'Browse the catalog to add items to your bag.'}</p>
          <Link className="sf-button" href={href(basePath, '/shop')}>
            Continue Shopping <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="sf-checkout-layout">
          <form onSubmit={submit} className="sf-checkout-form">
            <div className="sf-checkout-stepbar">
              <span>Delivery details</span>
              <span>Order summary →</span>
            </div>
            <h2>Contact &amp; Fulfilment</h2>

            {resolution.blockingIssues.length > 0 && (
              <div role="alert" className="sf-checkout-alert sf-checkout-alert-error">
                <div className="sf-checkout-alert-head">
                  <AlertCircle size={18} />
                  <strong>Fix these items before checkout</strong>
                </div>
                <ul className="sf-issue-list">
                  {resolution.blockingIssues.map((entry) => (
                    <li key={`issue-${entry.line.productId}-${entry.index}`}>
                      <span>
                        <strong>{entry.product?.name || 'Unavailable item'}</strong> — {entry.issue?.message}
                      </span>
                      <span className="sf-issue-actions">
                        {entry.product && entry.issue?.code === 'missing_variant' && (
                          <Link href={href(basePath, `/products/${entry.product.slug}`)}>Choose option</Link>
                        )}
                        <button type="button" className="sf-mini-remove" onClick={() => removeCartLineAt(entry.index)}>
                          <Trash2 size={13} /> Remove
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {enabledMethods.length === 0 && (
              <p role="alert" className="sf-error">
                Online checkout is currently unavailable for this store.
              </p>
            )}

            {pickupAvailable && (
              <fieldset className="sf-fieldset">
                <legend>Fulfilment</legend>
                <div className="sf-radio-pair">
                  <label className="sf-radio-option">
                    <input
                      type="radio"
                      name="shippingMethod"
                      value="delivery"
                      checked={shippingMethod === 'delivery'}
                      onChange={() => {
                        setShippingMethod('delivery');
                      }}
                    />
                    <span>Delivery</span>
                  </label>
                  <label className="sf-radio-option">
                    <input
                      type="radio"
                      name="shippingMethod"
                      value="pickup"
                      checked={shippingMethod === 'pickup'}
                      onChange={() => {
                        setShippingMethod('pickup');
                        setDeliveryZoneId('');
                        setDeliveryArea('');
                      }}
                    />
                    <span>Store pickup (Free)</span>
                  </label>
                </div>
              </fieldset>
            )}

            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Full name
              <input
                name="fullName"
                autoComplete="name"
                required
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </label>
            <label>
              Phone / WhatsApp
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                placeholder="+1 555 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>

            {shippingMethod === 'delivery' && (
              <>
                <h2>Shipping Destination</h2>
                {zoneOptions.length > 0 && (
                  <label>
                    Delivery zone
                    <select
                      name="deliveryZoneId"
                      value={deliveryZoneId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setDeliveryZoneId(nextId);
                        const match = zoneOptions.find((z) => z.id === nextId);
                        if (match) setDeliveryArea(match.area);
                      }}
                    >
                      <option value="">Choose a zone or enter an area below</option>
                      {zoneOptions.map((zone) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.area} ({money(zone.feeMinor, quoteCurrency)})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Delivery area / neighborhood
                  <input
                    name="deliveryArea"
                    placeholder={deliveryMode === 'zones' ? 'e.g. Ikeja, Lekki' : 'Area or neighborhood'}
                    value={deliveryArea}
                    onChange={(e) => {
                      setDeliveryArea(e.target.value);
                      if (deliveryZoneId) {
                        const match = zoneOptions.find((z) => z.id === deliveryZoneId);
                        if (!match || match.area.toLowerCase() !== e.target.value.trim().toLowerCase()) {
                          setDeliveryZoneId('');
                        }
                      }
                    }}
                  />
                </label>
                <label>
                  Address
                  <input
                    name="address"
                    autoComplete="street-address"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </label>
                <div className="sf-field-pair">
                  <label>
                    City
                    <input
                      name="city"
                      autoComplete="address-level2"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                  <label>
                    Postal code
                    <input
                      name="postalCode"
                      autoComplete="postal-code"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {enabledMethods.length > 0 && (
              <fieldset className="sf-fieldset">
                <legend>Payment Method</legend>
                {enabledMethods.map((m) => (
                  <label key={m.id} className="sf-radio-option">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={m.id}
                      checked={paymentMethod === m.id}
                      onChange={() => setPaymentMethod(m.id)}
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </fieldset>
            )}

            {!demo&&quote?.paymentTerms&&<PaymentTermsDetails terms={quote.paymentTerms}/>}
            {!demo&&depositSignature&&<label className="sf-status-notice"><input type="checkbox" checked={!needsDepositConsent} onChange={e=>setAcceptedDepositQuote(e.target.checked?depositSignature:null)}/> I accept the deposit and remaining balance terms.</label>}

            {!demo && quoteError && (
              <div role="alert" className="sf-checkout-alert sf-checkout-alert-error">
                <p>{quoteError}</p>
                <button
                  type="button"
                  className="sf-button sf-button-secondary"
                  onClick={() => setQuoteRefreshNonce((n) => n + 1)}
                >
                  Retry quote <RefreshCw size={15} />
                </button>
              </div>
            )}

            {!demo && quote?.promoError && (
              <p role="alert" className="sf-error">
                Promo code: {quote.promoError}
              </p>
            )}

            {!demo && quote?.status === 'needs_location' && (
              <div role="status" className="sf-checkout-alert sf-checkout-alert-warn">
                <strong>Delivery location needed</strong>
                <p>
                  {quote.message ||
                    (quote.deliveryReason === 'ambiguous_zone'
                      ? 'Multiple delivery zones match your area. Please select one to continue.'
                      : 'Enter your delivery area or choose a zone to calculate shipping.')}
                </p>
                {quote.candidateZones && quote.candidateZones.length > 0 && (
                  <div className="sf-zone-chips">
                    {quote.candidateZones.map((zone) => (
                      <button
                        key={zone.id}
                        type="button"
                        className="sf-button sf-button-secondary"
                        onClick={() => {
                          setDeliveryZoneId(zone.id);
                          setDeliveryArea(zone.area);
                        }}
                      >
                        {zone.area} · {money(zone.feeMinor, quote.currency)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!demo && quote?.status === 'blocked' && (
              <div role="alert" className="sf-checkout-alert sf-checkout-alert-error">
                <strong>Delivery unavailable</strong>
                <p>
                  {quote.message ||
                    deliveryReasonLabel(quote.deliveryReason) ||
                    'This delivery choice is unavailable. Choose another area or store pickup.'}
                </p>
              </div>
            )}

            {!demo && quote?.status === 'requires_review' && (
              <div role="status" className="sf-checkout-alert sf-checkout-alert-warn">
                <strong>Delivery fee pending</strong>
                <p>{PENDING_DELIVERY_MESSAGE}</p>
                <p className="sf-muted-note">
                  Submitting a request does not place an order, reserve stock, or initiate payment.
                </p>
              </div>
            )}

            {!demo && quoteChanged && (
              <div role="alert" className="sf-checkout-alert sf-checkout-alert-warn">
                <strong>Quote updated — acceptance required</strong>
                <p>{quoteChanged.message}</p>
                <p className="sf-muted-note">Changed: {quoteChanged.changes.join(', ')}.</p>
                <div className="sf-quote-diff">
                  <div>
                    <small>Previous total</small>
                    <span>
                      {quoteChanged.previous.totalMinor === null
                        ? 'Pending'
                        : money(quoteChanged.previous.totalMinor, quoteChanged.previous.currency)}
                    </span>
                  </div>
                  <div>
                    <small>Updated total</small>
                    <strong>
                      {quoteChanged.next.totalMinor === null
                        ? 'Pending'
                        : money(quoteChanged.next.totalMinor, quoteChanged.next.currency)}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="sf-button"
                  onClick={() => {
                    setQuote(quoteChanged.next);
                    setQuoteChanged(null);
                    setError('');
                  }}
                >
                  Accept updated total <CheckCircle2 size={16} />
                </button>
              </div>
            )}

            {offers.giftNote && <p className="sf-checkout-gift">Order note: “{offers.giftNote}”</p>}
            {error && (
              <p role="alert" className="sf-error">
                {error}
              </p>
            )}

            {!demo&&quote?.manualAcceptanceRequired&&<p className="sf-status-notice">Seller acceptance is required. Do not pay yet; stock is not reserved until your request is accepted.</p>}
            {!demo&&quote?.inventoryTerms?.type==='backorder' &&quote.status==='ready'&&<label className="sf-status-notice"><input type="checkbox" checked={!needsBackorderConsent} onChange={e=>setAcceptedBackorderQuote(e.target.checked?backorderSignature:null)}/> I accept available-to-order delivery in {quote.inventoryTerms.minDays}–{quote.inventoryTerms.maxDays} days.</label>}
            {!demo&&quote?.inventoryTerms?.type==='unavailable'&&<p role="alert" className="sf-error">Requested basket unavailable. Update your bag.</p>}
            {!demo && quote?.status === 'requires_review' ? (
              <button
                className="sf-button"
                type="button"
                disabled={requestingFee || !resolution.canCheckout}
                onClick={() => void handleRequestDeliveryFee()}
              >
                {requestingFee ? 'Sending request…' : 'Request delivery fee'} <ArrowRight size={18} />
              </button>
            ) : (
              <button className="sf-button" type="submit" disabled={!canPlaceOrder}>
                {submitting
                  ? 'Placing order…'
                  : quoteLoading && !demo
                    ? 'Updating total…'
                    : demo
                      ? 'Create demo order'
                      : quote?.manualAcceptanceRequired?'Submit order request':'Place Order'}{' '}
                <ArrowRight size={18} />
              </button>
            )}

            {waUrl && (
              <a className="sf-button sf-wa-button" href={waUrl} target="_blank" rel="noopener noreferrer">
                Complete Order on WhatsApp <ArrowRight size={16} />
              </a>
            )}
          </form>

          <aside className="sf-order-summary sf-checkout-summary">
            <h2>Your Order</h2>
            {resolution.resolved.map(({ line, product, index, unitPriceMinor, optionsLabel, issue }) => (
              <div
                key={`${line.productId}-${line.variantId || ''}-${line.color || ''}-${line.size || ''}-${index}`}
                className={issue ? 'sf-summary-line-blocked' : undefined}
              >
                <span>
                  {product ? product.name : 'Unavailable item'}
                  {optionsLabel ? ` · ${optionsLabel}` : ''} × {line.quantity}
                  {issue ? ' (needs action)' : ''}
                </span>
                <span>{product ? money(unitPriceMinor * line.quantity, currency) : '—'}</span>
              </div>
            ))}
            <BagTotals
              subtotalMinor={quote?.subtotalMinor ?? subtotal}
              promoCode={offers.promoCode}
              currency={quoteCurrency}
              quote={demo ? undefined : quoteToTotals(quote)}
              quotePending={!demo && quoteLoading}
              quoteFailed={!demo && Boolean(quoteError)}
            />
            {!demo && quote?.status === 'ready' && quote.deliveryReason === 'fallback' && (
              <p className="sf-muted-note">Standard delivery fee applied for your area.</p>
            )}
            {!demo && quote?.status === 'ready' && quote.deliveryReason === 'threshold' && quote.originalShippingMinor != null && (
              <p className="sf-muted-note">
                Delivery fee ({money(quote.originalShippingMinor, quote.currency)}) waived for qualifying order total.
              </p>
            )}
            {!demo && !quoteLoading && !quoteError && quote?.status === 'ready' && (
              <button
                type="button"
                className="sf-quiet-action"
                onClick={() => setQuoteRefreshNonce((n) => n + 1)}
              >
                Refresh quote
              </button>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

function SavedReceiptDetails({ receipt }: { receipt: SavedOrderReceipt }) {
  const shippingReason = deliveryReasonLabel(receipt.deliveryReason, receipt.deliveryLabel);
  const taxText = taxLabel(receipt.taxMode, receipt.taxRateBps);
  const showTax =
    receipt.taxMode === 'inclusive' ||
    receipt.taxMode === 'exclusive' ||
    (receipt.taxMinor !== null && receipt.taxMinor > 0);

  return (
    <section className="sf-receipt-card" aria-label="Order receipt">
      <div className="sf-receipt-head">
        <div>
          <span className="sf-eyebrow">Order Reference</span>
          <h2>{receipt.orderNumber}</h2>
        </div>
        {receipt.mode==='api'&&<span className="sf-receipt-status">Order saved; funds only confirmed by seller</span>}
      </div>
      {receipt.replayed && (
        <p role="status" className="sf-status-notice">
          Showing your existing confirmed order — no duplicate order was created.
        </p>
      )}
      {receipt.supplierEstimate&&<p className="sf-status-notice">Agreed estimated delivery: {receipt.supplierEstimate.minDays}–{receipt.supplierEstimate.maxDays} days.</p>}
      {receipt.paymentMethod && (
        <p className="sf-muted-note">
          Payment method: {(receipt.paymentMethod === 'pod'||receipt.paymentMethod==='cod') ? 'Pay on delivery' : receipt.paymentMethod === 'gateway' ? 'Online payment' : receipt.paymentMethod==='bank_transfer'||receipt.paymentMethod==='whatsapp'?'Bank transfer':receipt.paymentMethod}
        </p>
      )}
      {receipt.mode==='api'&&<BuyerPaymentDetails summary={receipt.paymentSummary} currency={receipt.currency}/>}
      {receipt.mode==='api'&&(receipt.paymentMethod==='bank_transfer'||receipt.paymentMethod==='whatsapp')&&receipt.paymentSummary&&!receipt.paymentSummary.legacyUnknown&&!receipt.paymentSummary.reviewRequired&&(receipt.paymentSummary.balanceMinor??0)>0&&(
        <div className="sf-status-notice"><strong>Bank transfer instructions</strong>{receipt.bankTransferInstructions?<><p>{receipt.bankTransferInstructions.bankName} · {receipt.bankTransferInstructions.accountNumber}</p><p>Account name: {receipt.bankTransferInstructions.accountName}</p></>:<p>Ask the seller for current verified bank instructions.</p>}<p>Only transfer the agreed amount due; payment is confirmed by the seller after verification.</p></div>
      )}

      {receipt.lineItems.length > 0 && (
        <div className="sf-receipt-lines">
          {receipt.lineItems.map((item, idx) => (
            <div key={`${item.productId}-${item.variantId || ''}-${idx}`}>
              <span>
                {item.name || item.productId}
                {item.optionsLabel ? ` · ${item.optionsLabel}` : ''} × {item.quantity}
              </span>
              <strong>{money(item.lineTotalMinor, receipt.currency)}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="sf-bag-totals">
        <div>
          <span>Subtotal</span>
          <strong>{money(receipt.subtotalMinor, receipt.currency)}</strong>
        </div>
        {receipt.discountMinor > 0 && (
          <div className="sf-discount">
            <span>
              Discount{receipt.promoApplied?.code || receipt.promoCode ? ` (${receipt.promoApplied?.code || receipt.promoCode})` : ''}
            </span>
            <strong>−{money(receipt.discountMinor, receipt.currency)}</strong>
          </div>
        )}
        <div>
          <span>Delivery{shippingReason ? ` · ${shippingReason}` : ''}</span>
          <strong>
            {receipt.shippingMinor === null
              ? 'Not recorded'
              : receipt.shippingMinor > 0
                ? money(receipt.shippingMinor, receipt.currency)
                : 'Free'}
          </strong>
        </div>
        {showTax && (
          <div>
            <span>{taxText || 'Tax'}</span>
            <strong>{receipt.taxMinor === null ? 'Not recorded' : money(receipt.taxMinor, receipt.currency)}</strong>
          </div>
        )}
        <div className="sf-total">
          <span>Total</span>
          <strong>{money(receipt.totalMinor, receipt.currency)}</strong>
        </div>
      </div>
      {receipt.approvedDeliveryChanges && receipt.approvedDeliveryChanges.length > 0 && (
        <div className="sf-receipt-changes">
          <h3>Approved delivery updates</h3>
          {receipt.approvedDeliveryChanges.map((change, idx) => (
            <p key={idx}>
              {change.previousShippingMinor != null && change.newShippingMinor != null
                ? `Delivery updated from ${money(change.previousShippingMinor, receipt.currency)} to ${money(change.newShippingMinor, receipt.currency)}`
                : 'Approved delivery change applied'}
              {change.reason ? ` (${change.reason})` : ''}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

export function ConfirmationPage({ storeId, basePath, demo }: { storeId: string; basePath: string; demo: boolean }) {
  const [demoOrder, setDemoOrder] = useState<DemoOrder | null>(null);
  const [apiReceipt, setApiReceipt] = useState<SavedOrderReceipt | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (demo) {
      setDemoOrder(readDemoOrder(storeId));
      setApiReceipt(null);
    } else {
      setApiReceipt(readSavedOrderReceipt(storeId));
      setDemoOrder(null);
    }
    setLoaded(true);
  }, [storeId, demo]);

  const hasOrder = demo ? Boolean(demoOrder) : Boolean(apiReceipt);

  return (
    <main className="sf-container sf-functional-page sf-confirmation">
      <h1>
        {!loaded
          ? 'Checking order'
          : !hasOrder
            ? 'No order to show'
            : demo
              ? 'Preview complete'
              : 'Order confirmed'}
      </h1>
      {demo && demoOrder ? (
        <>
          <div className="sf-demo-notice">
            This is a demonstration only. No payment was taken and no real order was placed.
          </div>
          <p>
            Demo reference <strong>{demoOrder.id}</strong>
          </p>
          <div className="sf-receipt-card">
            <div className="sf-bag-totals">
              <div>
                <span>Subtotal</span>
                <strong>{money(demoOrder.subtotalMinor ?? demoOrder.totalMinor, demoOrder.currency)}</strong>
              </div>
              {demoOrder.deliveryReason && (
                <div>
                  <span>Delivery · {deliveryReasonLabel(demoOrder.deliveryReason) || demoOrder.deliveryReason}</span>
                  <strong>{demoOrder.shippingMinor ? money(demoOrder.shippingMinor, demoOrder.currency) : 'Free'}</strong>
                </div>
              )}
              <div className="sf-total">
                <span>Total</span>
                <strong>{money(demoOrder.totalMinor, demoOrder.currency)}</strong>
              </div>
            </div>
          </div>
        </>
      ) : !demo && apiReceipt ? (
        <SavedReceiptDetails receipt={apiReceipt} />
      ) : loaded ? (
        <p>
          {demo
            ? 'Start with the shop to explore this demonstration.'
            : 'No saved order confirmation was found in this browser. Use order tracking to look up your order.'}
        </p>
      ) : null}
      <div className="sf-confirmation-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
        <Link
          className="sf-button"
          href={href(
            basePath,
            demo && demoOrder
              ? `/track-order?reference=${encodeURIComponent(demoOrder.id)}`
              : !demo && apiReceipt
                ? `/track-order?reference=${encodeURIComponent(apiReceipt.orderNumber)}`
                : '/track-order',
          )}
        >
          Track your order <ArrowRight size={18} />
        </Link>
        <Link className="sf-button sf-button-outline" href={href(basePath, '/shop')}>
          Back to shop <ArrowRight size={18} />
        </Link>
      </div>
    </main>
  );
}

export function TrackingPage({
  storeId,
  demo,
  backendUrl = '',
  initialReference = '',
}: {
  storeId: string;
  demo: boolean;
  backendUrl?: string;
  initialReference?: string;
}) {
  const [reference, setReference] = useState(initialReference);
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<'none' | 'found' | 'missing'>('none');
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<PublicOrderTracking | null>(null);

  useEffect(() => {
    if (initialReference) setReference(initialReference);
  }, [initialReference]);

  const canTrackLive = Boolean(!demo && backendUrl && storeId);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanRef = reference.trim();
    if (!cleanRef) return;

    if (demo) {
      const order = readDemoOrder(storeId);
      setResult(
        order &&
          order.id === cleanRef &&
          order.email.toLowerCase() === email.trim().toLowerCase()
          ? 'found'
          : 'missing',
      );
      return;
    }

    if (!canTrackLive) {
      setApiError('Order tracking is currently unavailable for this store.');
      return;
    }

    setApiLoading(true);
    setApiError(null);
    setTrackedOrder(null);
    const lookup = await fetchPublicOrderTracking(backendUrl, storeId, cleanRef);
    setApiLoading(false);
    if (lookup.ok) {
      setTrackedOrder(lookup.order);
    } else {
      setApiError(lookup.message);
    }
  }

  return (
    <main className="sf-container sf-functional-page sf-tracking">
      <h1>Track an order</h1>
      <p>
        {demo
          ? 'You can look up a demo reference from this browser.'
          : 'Enter your order reference to check your current order status and saved totals.'}
      </p>
      <form onSubmit={handleSubmit}>
        <label>
          Order reference
          <input
            name="reference"
            required
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder={demo ? 'DEMO-XXXXXXXX' : 'ORD-XXXXXXXX'}
          />
        </label>
        {demo && (
          <label>
            Email address
            <input
              name="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
        )}
        <button className="sf-button" disabled={(!demo && !canTrackLive) || apiLoading} type="submit">
          {apiLoading ? 'Checking order...' : 'Find order'} <ArrowRight size={18} />
        </button>
      </form>
      {demo && result === 'found' && (
        <p role="status" className="sf-demo-notice">
          Demo reference found. No real order or shipment exists.
        </p>
      )}
      {demo && result === 'missing' && <p role="status">No matching demo reference was found in this browser.</p>}
      {!demo && apiError && (
        <p role="alert" className="sf-error">
          {apiError}
        </p>
      )}
      {!demo && trackedOrder && (
        <section className="sf-receipt-card" aria-label="Tracked order status" role="status">
          <div className="sf-receipt-head">
            <div>
              <span className="sf-eyebrow">Order reference</span>
              <h2>{trackedOrder.orderNumber}</h2>
            </div>
            <span className="sf-receipt-badge">
              {formatOrderStatusLabel(trackedOrder.handoverStatus??trackedOrder.fulfillmentStatus)}
            </span>
          </div>
          <BuyerPaymentDetails summary={trackedOrder.paymentSummary} currency={trackedOrder.currency}/>
          {trackedOrder.items.length > 0 && (
            <div className="sf-receipt-lines">
              {trackedOrder.items.map((item, idx) => (
                <div key={`${item.productName}-${idx}`}>
                  <span>
                    {item.productName}
                    {item.variantLabel ? ` · ${item.variantLabel}` : ''} × {item.quantity}
                  </span>
                  <strong>{money(item.unitPriceMinor * item.quantity, trackedOrder.currency)}</strong>
                </div>
              ))}
            </div>
          )}
          <div className="sf-bag-totals">
            <div>
              <span>Subtotal</span>
              <strong>{money(trackedOrder.subtotalMinor, trackedOrder.currency)}</strong>
            </div>
            {trackedOrder.discountMinor > 0 && (
              <div className="sf-discount">
                <span>Discount</span>
                <strong>−{money(trackedOrder.discountMinor, trackedOrder.currency)}</strong>
              </div>
            )}
            {trackedOrder.shippingMinor != null && (
              <div>
                <span>Delivery</span>
                <strong>
                  {trackedOrder.shippingMinor > 0
                    ? money(trackedOrder.shippingMinor, trackedOrder.currency)
                    : 'Free'}
                </strong>
              </div>
            )}
            {trackedOrder.taxMinor != null && trackedOrder.taxMinor > 0 && (
              <div>
                <span>Tax</span>
                <strong>{money(trackedOrder.taxMinor, trackedOrder.currency)}</strong>
              </div>
            )}
            <div className="sf-total">
              <span>Total</span>
              <strong>{money(trackedOrder.totalMinor, trackedOrder.currency)}</strong>
            </div>
          </div>
          {trackedOrder.events.length > 0 && (
            <div className="sf-receipt-changes">
              <h3>Status timeline</h3>
              <ol>
                {trackedOrder.events.map((evt, idx) => (
                  <li key={`${evt.status}-${evt.timestamp}-${idx}`}>
                    <strong>{formatOrderStatusLabel(evt.status)}</strong> ·{' '}
                    <span>{new Date(evt.timestamp).toLocaleString('en')}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
