'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Gift, Heart, Minus, Plus, Search, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import type { Collection, Product, StorefrontCopy } from '../types';
import { formatMinorAmount } from '../money';
import { getVariantEffectivePriceMinor } from '../product-variants';
import { searchProducts } from '../search-products';
import { StoreImage } from './StoreImage';
import { addCartLine, type CartLine } from './cart-state';
import { clearFavorites, toggleFavorite } from './favorites-state';
import { previewCartTotals, resolvePromoCode, type QuoteTotals } from './cart-offers';
import { deliveryReasonLabel, resolveCartLines, taxLabel } from './checkout-logic';
import { useCartOffers } from './use-cart-offers';
import { useResolvedProducts } from './use-resolved-products';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';

function closeAfterNavigation(onClose: () => void) {
  window.setTimeout(onClose, 0);
}

export function resolveLineProductDetails(line: CartLine, product: Product, fallbackCurrency: string) {
  const variant = line.variantId
    ? product.variants?.find((v) => v.id === line.variantId)
    : undefined;
  const unitPriceMinor = variant ? getVariantEffectivePriceMinor(variant) : product.priceMinor;
  const image = variant?.imageUrl || product.image;
  const currency = product.currency || fallbackCurrency;
  const colorHex = product.presentation?.colors?.find((c) => c.name === line.color)?.hex;
  return { variant, unitPriceMinor, image, currency, colorHex };
}

export function SearchDialog({
  products,
  collections,
  basePath,
  currency = 'USD',
  copy,
  onClose,
}: {
  products: Product[];
  collections: Collection[];
  basePath: string;
  currency?: string;
  copy?: StorefrontCopy;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const term = query.trim().toLowerCase();
  const collectionById = new Map(collections.map((collection) => [collection.id, collection]));
  const results = searchProducts(products, collections, term);
  const categories = collections.slice(0, 6);

  return (
    <div className="sf-modal-layer sf-search-layer">
      <button type="button" className="sf-overlay" aria-label="Close search" onClick={onClose} />
      <section className="sf-search-modal" role="dialog" aria-modal="true" aria-label="Search store">
        <div className="sf-search-input-row">
          <Search size={20} />
          <input
            ref={input}
            type="search"
            aria-label="Search products"
            placeholder={copy?.searchPlaceholder || 'Search products...'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear query"
              onClick={() => {
                setQuery('');
                input.current?.focus();
              }}
            >
              <X size={17} />
            </button>
          ) : (
            <kbd>ESC</kbd>
          )}
        </div>
        <div className="sf-search-modal-body">
          {!term ? (
            categories.length > 0 ? (
              <div className="sf-search-categories">
                <p className="sf-search-label">Browse by Category</p>
                <div>
                  {categories.map((item) => (
                    <Link
                      key={item.id}
                      href={href(basePath, `/shop?category=${item.slug}`)}
                      onClick={() => closeAfterNavigation(onClose)}
                    >
                      {item.name}
                      <ArrowRight size={15} />
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <div className="sf-search-no-results">
                <p>Start typing to search</p>
                <span>Search by product name, category, or description.</span>
              </div>
            )
          ) : results.length ? (
            <>
              <p className="sf-search-count">
                Found {results.length} matching {results.length === 1 ? 'item' : 'items'}
              </p>
              <div className="sf-search-results">
                {results.map((product) => (
                  <Link
                    key={product.id}
                    href={href(basePath, `/products/${product.slug}`)}
                    onClick={() => closeAfterNavigation(onClose)}
                  >
                    <span className="sf-search-result-image">
                      <StoreImage src={product.image} alt={product.name} fill sizes="56px" />
                    </span>
                    <span className="sf-search-result-copy">
                      <small>{collectionById.get(product.collectionId)?.name}</small>
                      <strong>{product.name}</strong>
                      <span>{product.presentation?.subtitle || product.description}</span>
                    </span>
                    <span className="sf-search-result-price">
                      {formatMinorAmount(product.priceMinor, product.currency || currency)}
                      <ArrowRight size={16} />
                    </span>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="sf-search-no-results">
              <p>No products found for “{query}”</p>
              <span>Try a shorter phrase or browse a category.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function WishlistLine({
  product,
  basePath,
  currency = 'USD',
  onRemove,
  onMove,
  onNavigate,
}: {
  product: Product;
  basePath: string;
  currency?: string;
  onRemove: () => void;
  onMove: () => void;
  onNavigate?: () => void;
}) {
  return (
    <article className="sf-wishlist-line">
      <Link
        className="sf-panel-image"
        href={href(basePath, `/products/${product.slug}`)}
        onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}
      >
        <StoreImage src={product.image} alt={product.name} fill sizes="80px" />
      </Link>
      <div className="sf-panel-line-copy">
        <div className="sf-panel-line-top">
          <h3>
            <Link
              href={href(basePath, `/products/${product.slug}`)}
              onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}
            >
              {product.name}
            </Link>
          </h3>
          <strong>{formatMinorAmount(product.priceMinor, product.currency || currency)}</strong>
        </div>
        <p>{product.presentation?.subtitle || product.description}</p>
        <span className={`sf-stock-tag ${product.available ? '' : 'is-unavailable'}`}>
          {product.available ? 'In Stock' : 'Unavailable'}
        </span>
        <div className="sf-panel-line-actions">
          <button type="button" className="sf-mini-dark" onClick={onMove} disabled={!product.available}>
            <ShoppingBag size={14} /> Move to Bag
          </button>
          <button type="button" className="sf-mini-remove" onClick={onRemove}>
            <Trash2 size={14} /> Remove
          </button>
        </div>
      </div>
    </article>
  );
}

export function WishlistDrawer({
  storeId,
  favorites,
  products,
  basePath,
  currency = 'USD',
  copy,
  onClose,
  onShowBag,
}: {
  storeId: string;
  favorites: string[];
  products: Product[];
  basePath: string;
  currency?: string;
  copy?: StorefrontCopy;
  onClose: () => void;
  onShowBag: () => void;
}) {
  const saved = favorites
    .map((id) => products.find((product) => product.id === id))
    .filter((product): product is Product => Boolean(product));

  return (
    <div className="sf-modal-layer">
      <button type="button" className="sf-overlay" aria-label="Close wishlist" onClick={onClose} />
      <aside className="sf-drawer" role="dialog" aria-modal="true" aria-label="Saved wishlist">
        <header className="sf-rich-head">
          <div className="sf-rich-title">
            <Heart size={21} />
            <h2>Saved Wishlist</h2>
            <span>{saved.length}</span>
          </div>
          <button type="button" className="sf-icon-btn" aria-label="Close wishlist" onClick={onClose}>
            <X size={21} />
          </button>
          <p>Save items you like and move them to your bag whenever you are ready.</p>
        </header>
        <div className="sf-rich-items">
          {saved.length ? (
            saved.map((product) => (
              <WishlistLine
                key={product.id}
                product={product}
                basePath={basePath}
                currency={currency}
                onNavigate={onClose}
                onRemove={() => toggleFavorite(storeId, product.id)}
                onMove={() => {
                  addCartLine(storeId, product.id, {
                    variantId: product.defaultVariantId ?? undefined,
                    color: product.presentation?.colors?.[0]?.name,
                    size: product.presentation?.sizes?.[0],
                  });
                  toggleFavorite(storeId, product.id);
                }}
              />
            ))
          ) : (
            <div className="sf-rich-empty">
              <span>
                <Heart size={30} />
              </span>
              <h3>{copy?.emptyWishlistTitle || 'Your wishlist is empty'}</h3>
              <p>{copy?.emptyWishlistText || 'Save items you like to revisit them later.'}</p>
              <Link className="sf-button" href={href(basePath, '/shop')} onClick={() => closeAfterNavigation(onClose)}>
                Browse Catalog <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
        {saved.length > 0 && (
          <footer className="sf-rich-footer sf-wishlist-footer">
            <div>
              <button type="button" className="sf-quiet-action" onClick={() => clearFavorites(storeId)}>
                Clear all items
              </button>
              <button type="button" className="sf-arrow-action" onClick={onShowBag}>
                View Shopping Bag <ArrowRight size={15} />
              </button>
            </div>
            <Link href={href(basePath, '/favorites')} onClick={() => closeAfterNavigation(onClose)}>
              View all saved favorites
            </Link>
          </footer>
        )}
      </aside>
    </div>
  );
}

export function BagLine({
  line,
  product,
  basePath,
  currency = 'USD',
  onQuantity,
  onRemove,
  onNavigate,
}: {
  line: CartLine;
  product: Product;
  basePath: string;
  currency?: string;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  onNavigate?: () => void;
}) {
  const { unitPriceMinor, image, currency: itemCurrency, colorHex } = resolveLineProductDetails(
    line,
    product,
    currency,
  );
  const productHref = href(
    basePath,
    line.variantId
      ? `/products/${product.slug}?variant=${encodeURIComponent(line.variantId)}`
      : `/products/${product.slug}`,
  );
  return (
    <article className="sf-bag-line">
      <Link
        className="sf-panel-image"
        href={productHref}
        onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}
      >
        <StoreImage src={image} alt={product.name} fill sizes="80px" />
      </Link>
      <div className="sf-panel-line-copy">
        <div className="sf-panel-line-top">
          <h3>
            <Link
              href={productHref}
              onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}
            >
              {product.name}
            </Link>
          </h3>
          <strong>{formatMinorAmount(unitPriceMinor * line.quantity, itemCurrency)}</strong>
        </div>
        {(line.optionsLabel || line.color || line.size) && (
          <div className="sf-variant-chips">
            {line.optionsLabel ? (
              <span>{line.optionsLabel}</span>
            ) : (
              <>
                {line.color && (
                  <span>
                    {colorHex && <i style={{ backgroundColor: colorHex }} />}
                    {line.color}
                  </span>
                )}
                {line.size && <span>• {line.size}</span>}
              </>
            )}
          </div>
        )}
        <div className="sf-panel-line-actions">
          <div className="sf-panel-stepper">
            <button
              type="button"
              aria-label={`Decrease ${product.name} quantity`}
              onClick={() => onQuantity(line.quantity - 1)}
            >
              <Minus size={13} />
            </button>
            <span>{line.quantity}</span>
            <button
              type="button"
              aria-label={`Increase ${product.name} quantity`}
              onClick={() => onQuantity(Math.min(99, line.quantity + 1))}
            >
              <Plus size={13} />
            </button>
          </div>
          <button type="button" className="sf-mini-remove" onClick={onRemove}>
            <Trash2 size={14} /> Remove
          </button>
        </div>
      </div>
    </article>
  );
}

export function CartOffersEditor({ storeId }: { storeId: string }) {
  const [offers, save] = useCartOffers(storeId);
  const [noteOpen, setNoteOpen] = useState(false);
  useEffect(() => {
    if (offers.giftNote) setNoteOpen(true);
  }, [offers.giftNote]);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');

  function applyPromo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = resolvePromoCode(promoInput);
    if (!code) {
      setPromoError('Enter a promo code.');
      return;
    }
    save({ ...offers, promoCode: code });
    setPromoInput('');
    setPromoError('');
  }

  return (
    <div className="sf-cart-offers">
      <div className="sf-gift-box">
        <button type="button" onClick={() => setNoteOpen((open) => !open)}>
          <span>
            <Gift size={17} /> Order / Gift Note
          </span>
          <span>{noteOpen ? 'Hide' : '+ Add Note'}</span>
        </button>
        {noteOpen && (
          <textarea
            value={offers.giftNote}
            maxLength={250}
            rows={2}
            aria-label="Order or gift note"
            placeholder="Write a note to include with your order..."
            onChange={(event) => save({ ...offers, giftNote: event.target.value })}
          />
        )}
      </div>
      {offers.promoCode ? (
        <div className="sf-promo-applied">
          <span>
            Code <strong>{offers.promoCode}</strong> applied
          </span>
          <button type="button" onClick={() => save({ ...offers, promoCode: null })}>
            Remove
          </button>
        </div>
      ) : (
        <form onSubmit={applyPromo}>
          <input
            aria-label="Promo code"
            placeholder="Promo code"
            value={promoInput}
            onChange={(event) => setPromoInput(event.target.value)}
          />
          <button type="submit">Apply</button>
        </form>
      )}
      {promoError && (
        <p role="alert" className="sf-promo-error">
          {promoError}
        </p>
      )}
    </div>
  );
}

export function BagTotals({
  subtotalMinor,
  currency,
  quote,
  quotePending = false,
  quoteFailed = false,
}: {
  subtotalMinor: number;
  currency: string;
  promoCode?: string | null;
  quote?: Partial<QuoteTotals> | null;
  quotePending?: boolean;
  quoteFailed?: boolean;
}) {
  const totals = previewCartTotals(subtotalMinor, quote);
  const shippingReason = deliveryReasonLabel(totals.deliveryReason, totals.deliveryLabel);
  const taxText = taxLabel(totals.taxMode, totals.taxRateBps);
  const showPendingTotal = quote ? totals.totalMinor === null : quotePending || quoteFailed;
  const showPendingShipping = quote ? totals.shippingMinor === null : false;
  return (
    <div className="sf-bag-totals">
      <div>
        <span>Subtotal</span>
        <strong>{formatMinorAmount(totals.subtotalMinor, currency)}</strong>
      </div>
      {totals.discountMinor > 0 && (
        <div className="sf-discount">
          <span>
            Discount{totals.promoApplied?.code ? ` (${totals.promoApplied.code})` : ''}
          </span>
          <strong>−{formatMinorAmount(totals.discountMinor, currency)}</strong>
        </div>
      )}
      {quote && (
        <div>
          <span>
            Shipping{shippingReason ? ` · ${shippingReason}` : ''}
          </span>
          <strong>
            {showPendingShipping
              ? 'Pending quote'
              : totals.shippingMinor !== null && totals.shippingMinor > 0
                ? formatMinorAmount(totals.shippingMinor, currency)
                : 'Free'}
          </strong>
        </div>
      )}
      {quote && (totals.taxMode === 'inclusive' || totals.taxMode === 'exclusive' || (totals.taxMinor !== null && totals.taxMinor > 0)) && (
        <div>
          <span>{taxText || 'Tax'}</span>
          <strong>
            {totals.taxMinor === null ? 'Pending' : formatMinorAmount(totals.taxMinor, currency)}
          </strong>
        </div>
      )}
      <div className="sf-total">
        <span>{quote || quotePending || quoteFailed ? 'Total' : 'Subtotal'}</span>
        <strong>
          {showPendingTotal
            ? quoteFailed
              ? 'Unavailable'
              : 'Pending quote'
            : formatMinorAmount(totals.totalMinor ?? totals.subtotalMinor, currency)}
        </strong>
      </div>
    </div>
  );
}

export function BagDrawer({
  storeId,
  lines,
  setLines,
  products,
  basePath,
  currency,
  copy,
  demo = false,
  backendUrl = '',
  onClose,
}: {
  storeId: string;
  lines: CartLine[];
  setLines: (lines: CartLine[]) => void;
  products: Product[];
  basePath: string;
  currency: string;
  copy?: StorefrontCopy;
  demo?: boolean;
  backendUrl?: string;
  onClose: () => void;
}) {
  const [offers] = useCartOffers(storeId);
  const resolvedProducts = useResolvedProducts({
    storeId,
    snapshotProducts: products,
    lines,
    demo,
    backendUrl,
  });
  const resolution = resolveCartLines(lines, resolvedProducts);
  const items = resolution.resolved;
  const subtotalMinor = resolution.validItems.reduce(
    (sum, item) => sum + item.unitPriceMinor * item.line.quantity,
    0,
  );
  const count = items.reduce((sum, item) => sum + item.line.quantity, 0);
  const hasBlockingIssues = resolution.blockingIssues.length > 0;
  const update = (index: number, quantity: number) =>
    setLines(
      quantity <= 0
        ? lines.filter((_, i) => i !== index)
        : lines.map((line, i) => (i === index ? { ...line, quantity } : line)),
    );

  return (
    <div className="sf-modal-layer">
      <button type="button" className="sf-overlay" aria-label="Close bag" onClick={onClose} />
      <aside className="sf-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <header className="sf-rich-head">
          <div className="sf-rich-title">
            <ShoppingBag size={21} />
            <h2>Your Shopping Bag</h2>
            <span>{count}</span>
          </div>
          <button type="button" className="sf-icon-btn" aria-label="Close bag" onClick={onClose}>
            <X size={21} />
          </button>
        </header>
        <div className="sf-rich-items">
          {items.length ? (
            items.map(({ line, index, product, issue }) =>
              product ? (
                <div key={`${product.id}-${line.variantId || ''}-${line.color || ''}-${line.size || ''}-${index}`}>
                  <BagLine
                    line={line}
                    product={product}
                    basePath={basePath}
                    currency={currency}
                    onNavigate={onClose}
                    onQuantity={(quantity) => update(index, quantity)}
                    onRemove={() => update(index, 0)}
                  />
                  {issue && (
                    <div role="alert" className="sf-line-issue">
                      <span>{issue.message}</span>
                      {issue.code === 'missing_variant' && (
                        <Link href={href(basePath, `/products/${product.slug}`)} onClick={() => closeAfterNavigation(onClose)}>
                          Choose option
                        </Link>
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
            )
          ) : (
            <div className="sf-rich-empty">
              <span>
                <ShoppingBag size={30} />
              </span>
              <h3>{copy?.emptyBagTitle || 'Your bag is empty'}</h3>
              <p>{copy?.emptyBagText || 'Browse the catalog to add items to your bag.'}</p>
              <Link className="sf-button" href={href(basePath, '/shop')} onClick={() => closeAfterNavigation(onClose)}>
                Browse Catalog <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
        {items.length > 0 && (
          <footer className="sf-rich-footer">
            <CartOffersEditor storeId={storeId} />
            <BagTotals subtotalMinor={subtotalMinor} promoCode={offers.promoCode} currency={currency} />
            {hasBlockingIssues ? (
              <p role="alert" className="sf-error">
                Resolve unavailable or incomplete items before checkout.
              </p>
            ) : (
              <Link
                className="sf-button sf-checkout-link"
                href={href(basePath, '/checkout')}
                onClick={() => closeAfterNavigation(onClose)}
              >
                Proceed to Checkout <ArrowRight size={16} />
              </Link>
            )}
            {demo && (
              <p className="sf-demo-honesty">
                <ShieldCheck size={14} /> Demo estimate · No payment is taken
              </p>
            )}
            <Link className="sf-drawer-page-link" href={href(basePath, '/cart')} onClick={() => closeAfterNavigation(onClose)}>
              View full shopping bag
            </Link>
          </footer>
        )}
      </aside>
    </div>
  );
}
