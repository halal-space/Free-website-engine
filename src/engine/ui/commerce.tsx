'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Product, StorefrontCopy } from '../types';
import { addCartLine, orderKey, readCart, writeCart, type CartLine } from './cart-state';
import { formatMinorAmount } from '../money';
import { BagLine, BagTotals, CartOffersEditor, resolveLineProductDetails } from './StorefrontPanels';
import { previewCartTotals, writeCartOffers, type QuoteTotals } from './cart-offers';
import { useCartOffers } from './use-cart-offers';

type DemoOrder = {
  id: string;
  email: string;
  createdAt: string;
  totalMinor: number;
  currency: string;
  lines: CartLine[];
  promoCode?: string | null;
  giftNote?: string;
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
  return (
    <button
      type="button"
      className={large ? 'sf-button sf-add-large' : 'sf-add-small'}
      disabled={!product.available}
      onClick={() => {
        try {
          addCartLine(storeId, product.id, { variantId: product.defaultVariantId ?? undefined });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1600);
        } catch {
          setAdded(false);
        }
      }}
      aria-label={product.available ? `Add ${product.name} to bag` : `${product.name} is sold out`}
    >
      {large ? (
        <>
          {added ? 'Added to bag' : product.available ? 'Add to bag' : 'Sold out'} <ShoppingBag size={18} />
        </>
      ) : (
        <>
          <Plus size={17} /> <span>{product.available ? (added ? 'Added' : 'Add') : 'Sold out'}</span>
        </>
      )}
    </button>
  );
}

function validLines(lines: CartLine[], products: Product[]) {
  return lines
    .map((line) => ({ line, product: products.find((p) => p.id === line.productId) }))
    .filter((item): item is { line: CartLine; product: Product } => Boolean(item.product));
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
}: {
  storeId: string;
  products: Product[];
  basePath: string;
  currency?: string;
  copy?: StorefrontCopy;
  merchantPhone?: string;
  whatsappCheckoutEnabled?: boolean;
  payOnlineEnabled?: boolean;
}) {
  const [lines, setLines] = useCart(storeId);
  const [offers] = useCartOffers(storeId);
  const items = useMemo(() => validLines(lines, products), [lines, products]);
  const hasUnavailable = items.some(({ product }) => !product.available);
  const currency = merchantCurrency || products[0]?.currency || 'USD';
  const subtotal = items.reduce(
    (sum, { line, product }) => sum + resolveLineProductDetails(line, product, currency).unitPriceMinor * line.quantity,
    0,
  );
  const waUrl = whatsappCheckoutEnabled ? buildWhatsAppOrderUrl(merchantPhone, items, subtotal, currency) : null;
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
      {items.length === 0 ? (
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
            {items.map(({ line, product }) => {
              const index = lines.indexOf(line);
              return (
                <BagLine
                  key={`${product.id}-${line.variantId || ''}-${line.color || ''}-${line.size || ''}-${index}`}
                  line={line}
                  product={product}
                  basePath={basePath}
                  currency={currency}
                  onQuantity={(quantity) => update(index, quantity)}
                  onRemove={() => update(index, 0)}
                />
              );
            })}
          </section>
          <aside className="sf-bag-page-summary">
            <h2>Order Summary</h2>
            <CartOffersEditor storeId={storeId} />
            <BagTotals subtotalMinor={subtotal} promoCode={offers.promoCode} currency={currency} />
            {hasUnavailable ? (
              <p role="alert" className="sf-error">
                Remove unavailable products before checkout.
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
  backendUrl?: string;
}) {
  const router = useRouter();
  const [lines, setLines] = useCart(storeId);
  const [offers] = useCartOffers(storeId);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [quote, setQuote] = useState<QuoteTotals | null>(null);
  const enabledMethods = useMemo(() => {
    const list: Array<{ id: 'gateway' | 'pod'; label: string }> = [];
    if (payOnlineEnabled !== false) list.push({ id: 'gateway', label: 'Pay online (card / bank)' });
    if (payOnDeliveryEnabled !== false) list.push({ id: 'pod', label: 'Pay on delivery' });
    return list;
  }, [payOnlineEnabled, payOnDeliveryEnabled]);
  const [paymentMethod, setPaymentMethod] = useState<'gateway' | 'pod'>(enabledMethods[0]?.id ?? 'gateway');
  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(enabledMethods[0].id);
    }
  }, [enabledMethods, paymentMethod]);
  const items = useMemo(() => validLines(lines, products), [lines, products]);
  const hasUnavailable = items.some(({ product }) => !product.available);
  const currency = merchantCurrency || products[0]?.currency || 'USD';
  const subtotal = items.reduce(
    (sum, { line, product }) => sum + resolveLineProductDetails(line, product, currency).unitPriceMinor * line.quantity,
    0,
  );
  const totals = previewCartTotals(subtotal, quote);
  const waUrl = whatsappCheckoutEnabled ? buildWhatsAppOrderUrl(merchantPhone, items, subtotal, currency) : null;

  useEffect(() => {
    if (demo || !backendUrl || items.length === 0) {
      setQuote(null);
      return;
    }
    const controller = new AbortController();
    fetch(`${backendUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        items: items.map(({ line, product }) => ({
          productId: product.id,
          variantId: line.variantId ?? product.defaultVariantId ?? undefined,
          quantity: line.quantity,
        })),
        promoCode: offers.promoCode || undefined,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<QuoteTotals> | null) => {
        if (data && typeof data.totalMinor === 'number') {
          setQuote({
            subtotalMinor: data.subtotalMinor ?? subtotal,
            discountMinor: data.discountMinor ?? 0,
            shippingMinor: data.shippingMinor ?? 0,
            taxMinor: data.taxMinor ?? 0,
            totalMinor: data.totalMinor,
          });
        } else {
          setQuote(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setQuote(null);
      });
    return () => controller.abort();
  }, [storeId, demo, backendUrl, items, offers.promoCode, subtotal]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (items.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    if (hasUnavailable) {
      setError('Remove unavailable products before checkout.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim();
    const fullName = String(form.get('fullName') || '').trim();
    const phone = String(form.get('phone') || '').trim();
    const address = String(form.get('address') || '').trim();
    const city = String(form.get('city') || '').trim();
    if (!email) {
      setError('Please enter your email.');
      return;
    }

    if (demo) {
      const order: DemoOrder = {
        id: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        email,
        createdAt: new Date().toISOString(),
        totalMinor: totals.totalMinor,
        currency,
        lines: items.map((item) => item.line),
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

    setSubmitting(true);
    try {
      const res = await fetch(`${backendUrl}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: fullName || email,
          customerPhone: phone,
          customerEmail: email,
          address: `${address}${city ? `, ${city}` : ''}`,
          notes: offers.giftNote || undefined,
          promoCode: offers.promoCode || undefined,
          paymentMethod,
          idempotencyKey: crypto.randomUUID(),
          items: items.map(({ line, product }) => ({
            productId: product.id,
            variantId: line.variantId ?? product.defaultVariantId ?? undefined,
            quantity: line.quantity,
          })),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || 'Could not place order');
      }
      const created = (await res.json()) as { orderNumber: string; totalMinor: number; currency: string };
      localStorage.setItem(
        orderKey(storeId),
        JSON.stringify({
          id: created.orderNumber,
          email,
          createdAt: new Date().toISOString(),
          totalMinor: created.totalMinor,
          currency: created.currency,
          lines: items.map((i) => i.line),
        }),
      );
      setLines([]);
      writeCartOffers(storeId, { promoCode: null, giftNote: '' });
      router.push(href(basePath, '/order/confirmation'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="sf-container sf-functional-page sf-checkout-page">
      <div className="sf-bag-page-head">
        <span className="sf-eyebrow">Checkout</span>
        <h1>Checkout</h1>
        <p>Review your selection and delivery details.</p>
      </div>
      {demo && <div className="sf-demo-notice">Demo checkout: no payment is taken and no real order is created.</div>}
      {items.length === 0 ? (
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
            <h2>Shipping Destination</h2>
            {hasUnavailable && (
              <p role="alert" className="sf-error">
                Remove unavailable products from your bag before checkout.
              </p>
            )}
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
            </label>
            <label>
              Full name
              <input name="fullName" autoComplete="name" required placeholder="Your full name" />
            </label>
            <label>
              Phone / WhatsApp
              <input name="phone" type="tel" autoComplete="tel" required placeholder="+1 555 000 0000" />
            </label>
            <label>
              Address
              <input name="address" autoComplete="street-address" required />
            </label>
            <div className="sf-field-pair">
              <label>
                City
                <input name="city" autoComplete="address-level2" required />
              </label>
              <label>
                Postal code
                <input name="postalCode" autoComplete="postal-code" />
              </label>
            </div>
            {enabledMethods.length > 1 && (
              <fieldset style={{ border: '1px solid var(--sf-border)', borderRadius: 'var(--sf-radius)', padding: '12px 14px', display: 'grid', gap: 8 }}>
                <legend style={{ fontSize: 13, fontWeight: 600, paddingInline: 6 }}>Payment Method</legend>
                {enabledMethods.map((m) => (
                  <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flexDirection: 'row' }}>
                    <input type="radio" name="paymentMethod" value={m.id} checked={paymentMethod === m.id} onChange={() => setPaymentMethod(m.id)} style={{ width: 'auto' }} />
                    <span>{m.label}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {offers.giftNote && <p className="sf-checkout-gift">Order note: “{offers.giftNote}”</p>}
            {error && (
              <p role="alert" className="sf-error">
                {error}
              </p>
            )}
            <button className="sf-button" type="submit" disabled={submitting || hasUnavailable}>
              {submitting ? 'Placing order…' : demo ? 'Create demo order' : 'Place Order'} <ArrowRight size={18} />
            </button>
            {waUrl && (
              <a className="sf-button sf-wa-button" href={waUrl} target="_blank" rel="noopener noreferrer">
                Complete Order on WhatsApp <ArrowRight size={16} />
              </a>
            )}
          </form>
          <aside className="sf-order-summary sf-checkout-summary">
            <h2>Your Order</h2>
            {items.map(({ line, product }, index) => {
              const { unitPriceMinor } = resolveLineProductDetails(line, product, currency);
              const label = line.optionsLabel || [line.color, line.size].filter(Boolean).join(' · ');
              return (
                <div key={`${product.id}-${line.variantId || ''}-${line.color || ''}-${line.size || ''}-${index}`}>
                  <span>
                    {product.name}
                    {label ? ` · ${label}` : ''} × {line.quantity}
                  </span>
                  <span>{money(unitPriceMinor * line.quantity, currency)}</span>
                </div>
              );
            })}
            <BagTotals subtotalMinor={subtotal} promoCode={offers.promoCode} currency={currency} quote={quote} />
          </aside>
        </div>
      )}
    </main>
  );
}

export function ConfirmationPage({ storeId, basePath, demo }: { storeId: string; basePath: string; demo: boolean }) {
  const [order, setOrder] = useState<DemoOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setOrder(demo ? readDemoOrder(storeId) : null);
    setLoaded(true);
  }, [storeId, demo]);

  return (
    <main className="sf-container sf-functional-page sf-confirmation">
      <h1>{!loaded ? 'Checking order' : order ? 'Preview complete' : 'No order to show'}</h1>
      {order ? (
        <>
          <div className="sf-demo-notice">
            This is a demonstration only. No payment was taken and no real order was placed.
          </div>
          <p>
            Demo reference <strong>{order.id}</strong>
          </p>
          <p>A live storefront will show a confirmation only after backend payment verification.</p>
        </>
      ) : loaded ? (
        <p>
          {demo
            ? 'Start with the shop to explore this demonstration.'
            : 'Order confirmation requires backend payment verification.'}
        </p>
      ) : null}
      <Link className="sf-button" href={href(basePath, '/shop')}>
        Back to shop <ArrowRight size={18} />
      </Link>
    </main>
  );
}

export function TrackingPage({ storeId, demo }: { storeId: string; demo: boolean }) {
  const [result, setResult] = useState<'none' | 'found' | 'missing'>('none');
  return (
    <main className="sf-container sf-functional-page sf-tracking">
      <h1>Track an order</h1>
      <p>
        {demo
          ? 'You can look up a demo reference from this browser.'
          : 'Live order tracking will be available after backend integration.'}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!demo) return;
          const form = new FormData(event.currentTarget);
          const order = readDemoOrder(storeId);
          setResult(
            order &&
              order.id === String(form.get('reference')).trim() &&
              order.email.toLowerCase() === String(form.get('email')).trim().toLowerCase()
              ? 'found'
              : 'missing',
          );
        }}
      >
        <label>
          Order reference
          <input name="reference" required placeholder="DEMO-XXXXXXXX" />
        </label>
        <label>
          Email address
          <input name="email" type="email" required placeholder="you@example.com" />
        </label>
        <button className="sf-button" disabled={!demo} type="submit">
          Find order <ArrowRight size={18} />
        </button>
      </form>
      {result === 'found' && (
        <p role="status" className="sf-demo-notice">
          Demo reference found. No real order or shipment exists.
        </p>
      )}
      {result === 'missing' && <p role="status">No matching demo reference was found in this browser.</p>}
    </main>
  );
}
