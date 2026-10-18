'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Gift, Heart, Minus, Plus, Search, ShieldCheck, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import type { Collection, Product } from '../types';
import { formatMinorAmount } from '../money';
import { searchProducts } from '../search-products';
import { StoreImage } from './StoreImage';
import { addCartLine, type CartLine } from './cart-state';
import { clearFavorites, toggleFavorite } from './favorites-state';
import { previewCartTotals, resolvePromoCode } from './cart-offers';
import { useCartOffers } from './use-cart-offers';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';
const popularSearches = ['Organic Swaddle', 'Silicone Feeding Set', 'Wooden Puzzle', 'Linen Romper', 'Bento Lunchbox', 'Explorer Backpack', 'Pacifier Clip'];

function closeAfterNavigation(onClose: () => void) {
  window.setTimeout(onClose, 0);
}

export function SearchDialog({ products, collections, basePath, onClose }: {
  products: Product[]; collections: Collection[]; basePath: string; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const term = query.trim().toLowerCase();
  const collectionById = new Map(collections.map(collection => [collection.id, collection]));
  const results = searchProducts(products, collections, term);
  const suggestions = ['baby-essentials', 'nursery-feeding', 'toys-play', 'school-essentials']
    .map(slug => collections.find(collection => collection.slug === slug)).filter((item): item is Collection => Boolean(item));

  return <div className="mc-modal-layer mc-search-layer">
    <button className="mc-overlay" aria-label="Close search" onClick={onClose} />
    <section className="mc-search-modal" role="dialog" aria-modal="true" aria-label="Search the boutique">
      <div className="mc-search-input-row"><Search size={20} /><input ref={input} type="search" aria-label="Search products" placeholder="Search baby essentials, nursery linens, school bags..." value={query} onChange={event => setQuery(event.target.value)} />{query ? <button aria-label="Clear query" onClick={() => { setQuery(''); input.current?.focus(); }}><X size={17} /></button> : <kbd>ESC</kbd>}</div>
      <div className="mc-search-modal-body">{!term ? <>
        <p className="mc-search-label"><Sparkles size={15} /> Popular Inquiries</p>
        <div className="mc-search-chips">{popularSearches.map(item => <button key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>
        <div className="mc-search-categories"><p className="mc-search-label">Browse by Category</p><div>{suggestions.map(item => <Link key={item.id} href={href(basePath, `/shop?category=${item.slug}`)} onClick={() => closeAfterNavigation(onClose)}>{item.name}<ArrowRight size={15} /></Link>)}</div></div>
      </> : results.length ? <>
        <p className="mc-search-count">Found {results.length} matching {results.length === 1 ? 'item' : 'items'}</p>
        <div className="mc-search-results">{results.map(product => <Link key={product.id} href={href(basePath, `/products/${product.slug}`)} onClick={() => closeAfterNavigation(onClose)}><span className="mc-search-result-image"><StoreImage src={product.image} alt={product.name} fill sizes="56px" /></span><span className="mc-search-result-copy"><small>{collectionById.get(product.collectionId)?.name}</small><strong>{product.name}</strong><span>{product.presentation?.subtitle || product.description}</span></span><span className="mc-search-result-price">{formatMinorAmount(product.priceMinor, product.currency)}<ArrowRight size={16} /></span></Link>)}</div>
      </> : <div className="mc-search-no-results"><p>No products found for “{query}”</p><span>Try a shorter phrase or browse a category.</span></div>}</div>
    </section>
  </div>;
}

export function WishlistLine({ product, basePath, onRemove, onMove, onNavigate }: {
  product: Product; basePath: string; onRemove: () => void; onMove: () => void; onNavigate?: () => void;
}) {
  return <article className="mc-wishlist-line">
    <Link className="mc-panel-image" href={href(basePath, `/products/${product.slug}`)} onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}><StoreImage src={product.image} alt={product.name} fill sizes="80px" /></Link>
    <div className="mc-panel-line-copy"><div className="mc-panel-line-top"><h3><Link href={href(basePath, `/products/${product.slug}`)} onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}>{product.name}</Link></h3><strong>{formatMinorAmount(product.priceMinor, product.currency)}</strong></div><p>{product.presentation?.subtitle || product.description}</p><span className={`mc-stock-tag ${product.available ? '' : 'is-unavailable'}`}>{product.available ? 'In Stock' : 'Unavailable'}</span><div className="mc-panel-line-actions"><button className="mc-mini-dark" onClick={onMove} disabled={!product.available}><ShoppingBag size={14} /> Move to Bag</button><button className="mc-mini-remove" onClick={onRemove}><Trash2 size={14} /> Remove</button></div></div>
  </article>;
}

export function WishlistDrawer({ storeId, favorites, products, basePath, onClose, onShowBag }: {
  storeId: string; favorites: string[]; products: Product[]; basePath: string; onClose: () => void; onShowBag: () => void;
}) {
  const saved = favorites.map(id => products.find(product => product.id === id)).filter((product): product is Product => Boolean(product));
  return <div className="mc-modal-layer"><button className="mc-overlay" aria-label="Close wishlist" onClick={onClose} /><aside className="mc-drawer mc-rich-drawer" role="dialog" aria-modal="true" aria-label="Saved wishlist">
    <header className="mc-rich-head"><div className="mc-rich-title"><Heart size={21} fill="#b66c5233" /><h2>Saved Wishlist</h2><span>{saved.length}</span></div><button className="mc-icon" aria-label="Close wishlist" onClick={onClose}><X size={21} /></button><p>Keep track of cherished items for upcoming milestones, birthdays, or gifting.</p></header>
    <div className="mc-rich-items">{saved.length ? saved.map(product => <WishlistLine key={product.id} product={product} basePath={basePath} onNavigate={onClose} onRemove={() => toggleFavorite(storeId, product.id)} onMove={() => { addCartLine(storeId, product.id, { color: product.presentation?.colors?.[0]?.name, size: product.presentation?.sizes?.[0] }); toggleFavorite(storeId, product.id); }} />) : <div className="mc-rich-empty"><span><Heart size={32} /></span><h3>Your wishlist is empty</h3><p>Tap the heart icon on any product to save timeless nursery essentials for later.</p><Link className="mc-button mc-button-dark" href={href(basePath, '/shop')} onClick={() => closeAfterNavigation(onClose)}>Explore Collection <ArrowRight size={15} /></Link></div>}</div>
    {saved.length > 0 && <footer className="mc-rich-footer mc-wishlist-footer"><div><button className="mc-quiet-action" onClick={() => clearFavorites(storeId)}>Clear all items</button><button className="mc-arrow-action" onClick={onShowBag}>View Shopping Bag <ArrowRight size={15} /></button></div><Link href={href(basePath, '/favorites')} onClick={() => closeAfterNavigation(onClose)}>View all saved favorites</Link></footer>}
  </aside></div>;
}

export function ShippingProgress({ subtotalMinor, currency }: { subtotalMinor: number; currency: string }) {
  const totals = previewCartTotals(subtotalMinor, null);
  return <div className="mc-shipping-progress"><div><span><Sparkles size={15} />{totals.shippingNeededMinor ? <>Add <strong>{formatMinorAmount(totals.shippingNeededMinor, currency)}</strong> for free shipping</> : <strong className="mc-shipping-unlocked">Complimentary Luxury Delivery Unlocked!</strong>}</span><small>{totals.shippingProgress}%</small></div><div className="mc-progress-track"><span style={{ width: `${totals.shippingProgress}%` }} /></div></div>;
}

export function BagLine({ line, product, basePath, onQuantity, onRemove, onNavigate }: {
  line: CartLine; product: Product; basePath: string; onQuantity: (quantity: number) => void; onRemove: () => void; onNavigate?: () => void;
}) {
  const colorHex = product.presentation?.colors?.find(color => color.name === line.color)?.hex;
  return <article className="mc-bag-line"><Link className="mc-panel-image" href={href(basePath, `/products/${product.slug}`)} onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}><StoreImage src={product.image} alt={product.name} fill sizes="80px" /></Link><div className="mc-panel-line-copy"><div className="mc-panel-line-top"><h3><Link href={href(basePath, `/products/${product.slug}`)} onClick={onNavigate ? () => closeAfterNavigation(onNavigate) : undefined}>{product.name}</Link></h3><strong>{formatMinorAmount(product.priceMinor * line.quantity, product.currency)}</strong></div><div className="mc-variant-chips">{line.color && <span>{colorHex && <i style={{ backgroundColor: colorHex }} />}{line.color}</span>}{line.size && <span>• {line.size}</span>}</div><div className="mc-panel-line-actions"><div className="mc-panel-stepper"><button aria-label={`Decrease ${product.name} quantity`} onClick={() => onQuantity(line.quantity - 1)}><Minus size={13} /></button><span>{line.quantity}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => onQuantity(Math.min(99, line.quantity + 1))}><Plus size={13} /></button></div><button className="mc-mini-remove" onClick={onRemove}><Trash2 size={14} /> Remove</button></div></div></article>;
}

export function CartOffersEditor({ storeId }: { storeId: string }) {
  const [offers, save] = useCartOffers(storeId);
  const [noteOpen, setNoteOpen] = useState(false);
  useEffect(() => { if (offers.giftNote) setNoteOpen(true); }, [offers.giftNote]);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  function applyPromo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = resolvePromoCode(promoInput);
    if (!code) { setPromoError('Invalid promo code. Try WELCOME10.'); return; }
    save({ ...offers, promoCode: code });
    setPromoInput(''); setPromoError('');
  }
  return <div className="mc-cart-offers"><div className="mc-gift-box"><button onClick={() => setNoteOpen(open => !open)}><span><Gift size={17} /> Complimentary Handwritten Gift Card</span><span>{noteOpen ? 'Hide' : '+ Add Note'}</span></button>{noteOpen && <textarea value={offers.giftNote} maxLength={250} rows={2} aria-label="Gift card note" placeholder="Write a sweet congratulatory message to include on our letterpress note card..." onChange={event => save({ ...offers, giftNote: event.target.value })} />}</div>{offers.promoCode ? <div className="mc-promo-applied"><span>Code <strong>{offers.promoCode}</strong> applied</span><button onClick={() => save({ ...offers, promoCode: null })}>Remove</button></div> : <form onSubmit={applyPromo}><input aria-label="Promo code" placeholder="Promo code (try WELCOME10)" value={promoInput} onChange={event => setPromoInput(event.target.value)} /><button type="submit">Apply</button></form>}{promoError && <p role="alert" className="mc-promo-error">{promoError}</p>}</div>;
}

export function BagTotals({ subtotalMinor, promoCode, currency }: { subtotalMinor: number; promoCode: string | null; currency: string }) {
  const totals = previewCartTotals(subtotalMinor, promoCode);
  return <div className="mc-bag-totals"><div><span>Subtotal</span><strong>{formatMinorAmount(subtotalMinor, currency)}</strong></div>{totals.discountMinor > 0 && <div className="mc-discount"><span>Privilege Discount</span><strong>−{formatMinorAmount(totals.discountMinor, currency)}</strong></div>}<div><span>Shipping</span><strong>{totals.shippingMinor ? formatMinorAmount(totals.shippingMinor, currency) : 'Free'}</strong></div><div className="mc-total"><span>Estimated Total</span><strong>{formatMinorAmount(totals.totalMinor, currency)}</strong></div></div>;
}

export function BagDrawer({ storeId, lines, setLines, products, basePath, currency, onClose }: {
  storeId: string; lines: CartLine[]; setLines: (lines: CartLine[]) => void; products: Product[]; basePath: string; currency: string; onClose: () => void;
}) {
  const [offers] = useCartOffers(storeId);
  const items = lines.map((line, index) => ({ line, index, product: products.find(product => product.id === line.productId) })).filter((item): item is { line: CartLine; index: number; product: Product } => Boolean(item.product));
  const subtotalMinor = items.reduce((sum, item) => sum + item.product.priceMinor * item.line.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.line.quantity, 0);
  const hasUnavailable = items.some(item => !item.product.available);
  const update = (index: number, quantity: number) => setLines(quantity <= 0 ? lines.filter((_, i) => i !== index) : lines.map((line, i) => i === index ? { ...line, quantity } : line));
  return <div className="mc-modal-layer"><button className="mc-overlay" aria-label="Close bag" onClick={onClose} /><aside className="mc-drawer mc-rich-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
    <header className="mc-rich-head"><div className="mc-rich-title"><ShoppingBag size={21} /><h2>Your Shopping Bag</h2><span>{count}</span></div><button className="mc-icon" aria-label="Close bag" onClick={onClose}><X size={21} /></button><ShippingProgress subtotalMinor={subtotalMinor} currency={currency} /></header>
    <div className="mc-rich-items">{items.length ? items.map(({ line, index, product }) => <BagLine key={`${product.id}-${line.color}-${line.size}-${index}`} line={line} product={product} basePath={basePath} onNavigate={onClose} onQuantity={quantity => update(index, quantity)} onRemove={() => update(index, 0)} />) : <div className="mc-rich-empty"><span><ShoppingBag size={32} /></span><h3>Your bag is empty</h3><p>Discover our thoughtfully selected baby and children’s essentials designed for everyday wonder.</p><Link className="mc-button mc-button-dark" href={href(basePath, '/shop')} onClick={() => closeAfterNavigation(onClose)}>Explore Collection <ArrowRight size={15} /></Link></div>}</div>
    {items.length > 0 && <footer className="mc-rich-footer"><CartOffersEditor storeId={storeId} /><BagTotals subtotalMinor={subtotalMinor} promoCode={offers.promoCode} currency={currency} />{hasUnavailable ? <p role="alert" className="sf-error">Remove unavailable products before checkout.</p> : <Link className="mc-button mc-button-dark mc-checkout-link" href={href(basePath, '/checkout')} onClick={() => closeAfterNavigation(onClose)}>Proceed to Checkout <ArrowRight size={16} /></Link>}<p className="mc-demo-honesty"><ShieldCheck size={14} /> Demo estimate · No payment is taken</p><Link className="mc-drawer-page-link" href={href(basePath, '/cart')} onClick={() => closeAfterNavigation(onClose)}>View full shopping bag</Link></footer>}
  </aside></div>;
}
