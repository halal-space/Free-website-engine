'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Eye, Heart, Menu, Minus, Plus, Search, ShoppingBag, Sparkles, Star, User, X } from 'lucide-react';
import type { Collection, Merchant, Product } from '../types';
import { StoreImage } from './StoreImage';
import { addCartLine, readCart, writeCart, type CartLine } from './cart-state';
import { readFavorites, toggleFavorite } from './favorites-state';
import { formatMinorAmount } from '../money';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';
const price = (product: Product) => formatMinorAmount(product.priceMinor, product.currency);

function useStoredCart(storeId: string) {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const update = () => setLines(readCart(storeId));
    update();
    const onUpdate = (event: Event) => { if ((event as CustomEvent<string>).detail === storeId) update(); };
    window.addEventListener('rooqx:cart-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener('rooqx:cart-updated', onUpdate); window.removeEventListener('storage', update); };
  }, [storeId]);
  return [lines, (next: CartLine[]) => { writeCart(storeId, next); setLines(next); }] as const;
}
function useFavorites(storeId: string) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setIds(readFavorites(storeId));
    update();
    const onUpdate = (event: Event) => { if ((event as CustomEvent<string>).detail === storeId) update(); };
    window.addEventListener('rooqx:favorites-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener('rooqx:favorites-updated', onUpdate); window.removeEventListener('storage', update); };
  }, [storeId]);
  return ids;
}

export function ModernCareHeader({ merchant, collections, products, announcements, basePath }: {
  merchant: Merchant; collections: Collection[]; products: Product[]; announcements: string[]; basePath: string;
}) {
  const [announcement, setAnnouncement] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panel, setPanel] = useState<'cart' | 'favorites' | 'search' | 'account' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [lines, setLines] = useStoredCart(merchant.id);
  const favorites = useFavorites(merchant.id);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + (products.find(p => p.id === line.productId)?.priceMinor || 0) * line.quantity, 0);
  useEffect(() => {
    if (announcements.length < 2) return;
    const timer = window.setInterval(() => setAnnouncement(current => (current + 1) % announcements.length), 5000);
    return () => window.clearInterval(timer);
  }, [announcements.length]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setPanel(null); setMobileOpen(false); }
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setMobileOpen(false);
        setPanel('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const categories = collections.slice(0, 6);
  const desktopOrder = ['baby-essentials', 'baby-accessories', 'kids-clothing', 'nursery-feeding', 'toys-play', 'school-essentials'];
  const desktopCategories = [...categories].sort((a, b) => desktopOrder.indexOf(a.slug) - desktopOrder.indexOf(b.slug));
  const desktopLabels: Record<string, string> = { 'baby-accessories': 'Accessories', 'kids-clothing': 'Organic Clothing', 'toys-play': 'Heirloom Toys' };
  return <>
    <header className="mc-header">
      <div className="mc-announcement"><div className="mc-wrap mc-announcement-inner"><span className="mc-announcement-left"><Sparkles size={14} /> Conscious Childhood Luxury</span><span className="mc-announcement-message">{announcements[announcement] || merchant.tagline}</span><span className="mc-announcement-right"><Link href={href(basePath, '/about')}>Our Ethics</Link><span>│</span>{merchant.currency} ($)</span></div></div>
      <div className="mc-main-nav"><div className="mc-wrap mc-nav-inner">
        <div className="mc-nav-left"><button className="mc-icon mc-mobile-only" aria-label="Open navigation menu" onClick={() => setMobileOpen(true)}><Menu size={22} /></button><button className="mc-icon mc-mobile-only" aria-label="Search" onClick={() => setPanel('search')}><Search size={20} /></button><nav aria-label="Primary"><Link href={href(basePath, '/shop')}>Shop All <ChevronDown size={13} /></Link><Link className="mc-gold" href={href(basePath, '/shop?sort=newest')}>New In</Link><Link href={href(basePath, '/about')}>Our Story</Link></nav></div>
        <Link className="mc-brand" href={href(basePath, '/')}><strong>{merchant.logoText}</strong><span>{merchant.tagline}</span></Link>
        <div className="mc-nav-right"><button className="mc-search-pill" onClick={() => setPanel('search')} aria-label="Open search"><Search size={15} /> Search... <kbd>⌘K</kbd></button><button className="mc-icon mc-account-icon" aria-label="Customer account" onClick={() => setPanel('account')}><User size={20} /></button><button className="mc-icon mc-count-icon" aria-label="View wishlist" onClick={() => setPanel('favorites')}><Heart size={21} />{favorites.length > 0 && <span>{favorites.length}</span>}</button><button className="mc-bag-button" aria-label="View shopping bag" onClick={() => setPanel('cart')}><ShoppingBag size={18} /><span>Bag ({count})</span></button></div>
      </div></div>
      <nav className="mc-category-nav" aria-label="Shop categories"><div className="mc-wrap">{desktopCategories.map(item => <Link key={item.id} href={href(basePath, `/shop?category=${item.slug}`)}>{desktopLabels[item.slug] || item.name}</Link>)}<span className="mc-category-divider">│</span><Link className="mc-gold" href={href(basePath, '/shop')}>Curated Edits</Link></div></nav>
    </header>
    {mobileOpen && <div className="mc-modal-layer"><button className="mc-overlay" aria-label="Close menu" onClick={() => setMobileOpen(false)} /><aside className="mc-drawer mc-drawer-left" role="dialog" aria-modal="true" aria-label="Navigation menu"><div className="mc-drawer-head"><span className="mc-drawer-brand">{merchant.logoText}</span><button className="mc-icon" aria-label="Close menu" onClick={() => setMobileOpen(false)}><X size={22} /></button></div><nav className="mc-mobile-nav"><Link href={href(basePath, '/shop')}>Shop All Collections <ArrowRight size={17} /></Link>{categories.map(item => <Link key={item.id} href={href(basePath, `/shop?category=${item.slug}`)}>{item.name}</Link>)}<Link href={href(basePath, '/shop?sort=newest')}>New Arrivals</Link><Link href={href(basePath, '/about')}>Our Story & Ethics</Link><Link href={href(basePath, '/favorites')}>Saved Favorites ({favorites.length})</Link></nav></aside></div>}
    {panel && <div className="mc-modal-layer"><button className="mc-overlay" aria-label="Close panel" onClick={() => setPanel(null)} /><aside className={`mc-drawer ${panel === 'search' ? 'mc-search-drawer' : ''}`} role="dialog" aria-modal="true" aria-label={panel === 'cart' ? 'Shopping bag' : panel === 'favorites' ? 'Saved favorites' : panel === 'search' ? 'Search products' : 'Customer account'}><div className="mc-drawer-head"><span className="mc-drawer-brand">{panel === 'cart' ? 'Your Shopping Bag' : panel === 'favorites' ? 'Saved Favorites' : panel === 'search' ? 'Search the Boutique' : 'Your Account'}</span><button className="mc-icon" aria-label="Close panel" onClick={() => setPanel(null)}><X size={22} /></button></div>
      {panel === 'cart' && <><div className="mc-drawer-content">{lines.length === 0 ? <p className="mc-drawer-empty">Your bag is waiting for something lovely.</p> : lines.map((line, index) => { const product = products.find(p => p.id === line.productId); if (!product) return null; return <div className="mc-drawer-item" key={`${product.id}-${line.color}-${line.size}-${index}`}><Link href={href(basePath, `/products/${product.slug}`)}><StoreImage src={product.image} alt={product.name} width={76} height={94} /></Link><div><Link href={href(basePath, `/products/${product.slug}`)}>{product.name}</Link><small>{[line.color, line.size].filter(Boolean).join(' · ')}</small><strong>{formatMinorAmount(product.priceMinor * line.quantity, product.currency)}</strong><div className="mc-qty"><button aria-label="Decrease quantity" onClick={() => setLines(line.quantity === 1 ? lines.filter((_, i) => i !== index) : lines.map((item, i) => i === index ? { ...item, quantity: item.quantity - 1 } : item))}><Minus size={14} /></button><span>{line.quantity}</span><button aria-label="Increase quantity" onClick={() => setLines(lines.map((item, i) => i === index ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item))}><Plus size={14} /></button></div></div></div>; })}</div><div className="mc-drawer-foot"><div><span>Subtotal</span><strong>{formatMinorAmount(subtotal, merchant.currency)}</strong></div><p>Shipping and tax are confirmed at checkout.</p><Link className="mc-button mc-button-dark" href={href(basePath, lines.length ? '/checkout' : '/shop')}>{lines.length ? 'Continue to checkout' : 'Explore the boutique'} <ArrowRight size={16} /></Link><Link className="mc-text-link" href={href(basePath, '/cart')}>View bag</Link></div></>}
      {panel === 'favorites' && <><div className="mc-drawer-content">{favorites.length === 0 ? <p className="mc-drawer-empty">Save the pieces you love and find them here.</p> : favorites.map(id => { const product = products.find(p => p.id === id); if (!product) return null; return <div className="mc-drawer-item" key={id}><Link href={href(basePath, `/products/${product.slug}`)}><StoreImage src={product.image} alt={product.name} width={76} height={94} /></Link><div><Link href={href(basePath, `/products/${product.slug}`)}>{product.name}</Link><strong>{price(product)}</strong><button className="mc-text-link" onClick={() => toggleFavorite(merchant.id, id)}>Remove</button></div></div>; })}</div><div className="mc-drawer-foot"><Link className="mc-button mc-button-dark" href={href(basePath, '/favorites')}>View all favorites <ArrowRight size={16} /></Link></div></>}
      {panel === 'search' && <div className="mc-drawer-content"><form className="mc-search-form" action={href(basePath, '/search')}><label htmlFor="mc-header-search">What are you looking for?</label><div><Search size={20} /><input id="mc-header-search" name="q" type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search products..." required /><button type="submit"><ArrowRight size={19} /></button></div></form><p className="mc-eyebrow">Popular categories</p>{categories.slice(0, 4).map(item => <Link className="mc-search-suggestion" key={item.id} href={href(basePath, `/shop?category=${item.slug}`)}>{item.name} <ArrowRight size={15} /></Link>)}</div>}
      {panel === 'account' && <div className="mc-drawer-content"><p className="mc-drawer-empty">Customer accounts will be available when this storefront connects to the main Rooqx backend.</p><Link className="mc-button mc-button-dark" href={href(basePath, '/contact')}>Contact the concierge <ArrowRight size={16} /></Link></div>}
    </aside></div>}
  </>;
}

export function ProductCard({ product, collection, basePath }: { product: Product; collection?: Collection; basePath: string }) {
  const [selectedColor, setSelectedColor] = useState(product.presentation?.colors?.[0]?.name || '');
  const [quickView, setQuickView] = useState(false);
  const [added, setAdded] = useState(false);
  const favorites = useFavorites(product.storeId);
  const isFavorite = favorites.includes(product.id);
  const productUrl = href(basePath, `/products/${product.slug}`);
  const colors = product.presentation?.colors || [];
  function add() { if (!product.available) return; addCartLine(product.storeId, product.id, { color: selectedColor || undefined }); setAdded(true); window.setTimeout(() => setAdded(false), 1500); }
  return <article className="mc-product-card"><div className="mc-product-visual"><Link href={productUrl} aria-label={product.name}><StoreImage src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />{product.images[1] && <StoreImage className="mc-product-hover-image" src={product.images[1]} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />}</Link><div className="mc-product-badges">{product.featured && <span>Bestseller</span>}{product.presentation?.organic && <span className="mc-badge-organic">Organic GOTS</span>}{product.presentation?.compareAtPriceMinor && <span className="mc-badge-sale">Sale</span>}</div><button className={`mc-heart-button ${isFavorite ? 'is-active' : ''}`} aria-label={isFavorite ? `Remove ${product.name} from favorites` : `Save ${product.name} to favorites`} aria-pressed={isFavorite} onClick={() => toggleFavorite(product.storeId, product.id)}><Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} /></button><div className="mc-card-actions"><button onClick={() => setQuickView(true)}><Eye size={15} /> Quick View</button><button onClick={add} disabled={!product.available}><ShoppingBag size={15} /> {added ? 'Added' : product.available ? 'Quick Add' : 'Sold Out'}</button></div></div><div className="mc-product-copy"><span className="mc-card-category">{collection?.name || 'Collection'}</span><h3><Link href={productUrl}>{product.name}</Link></h3><p>{product.presentation?.subtitle || product.description}</p><div className="mc-card-bottom"><div className="mc-card-prices"><strong>{price(product)}</strong>{product.presentation?.compareAtPriceMinor && <s>{formatMinorAmount(product.presentation.compareAtPriceMinor, product.currency)}</s>}</div><div className="mc-swatches">{colors.slice(0, 3).map(color => <button key={color.name} className={selectedColor === color.name ? 'selected' : ''} style={{ backgroundColor: color.hex }} title={color.name} aria-label={`Select ${color.name}`} aria-pressed={selectedColor === color.name} onClick={() => setSelectedColor(color.name)} />)}{colors.length > 3 && <small>+{colors.length - 3}</small>}</div></div><button className="mc-mobile-add" onClick={add} disabled={!product.available}><ShoppingBag size={15} /> {added ? 'Added' : product.available ? 'Add to Bag' : 'Sold Out'}</button></div>
    {quickView && <div className="mc-modal-layer"><button className="mc-overlay" aria-label="Close quick view" onClick={() => setQuickView(false)} /><div className="mc-quick-view" role="dialog" aria-modal="true" aria-label={`Quick view ${product.name}`}><button className="mc-quick-close mc-icon" aria-label="Close quick view" onClick={() => setQuickView(false)}><X size={22} /></button><div className="mc-quick-image"><StoreImage src={product.image} alt={product.name} fill sizes="(max-width: 700px) 100vw, 420px" /></div><div className="mc-quick-copy"><span className="mc-eyebrow">{collection?.name}</span><h2>{product.name}</h2><p>{product.presentation?.subtitle}</p><strong>{price(product)}</strong><p>{product.description}</p><div className="mc-quick-actions"><button className="mc-button mc-button-dark" onClick={add} disabled={!product.available}>{added ? 'Added to bag' : 'Add to bag'} <ShoppingBag size={16} /></button><Link className="mc-text-link" href={productUrl}>View full details <ArrowRight size={16} /></Link></div></div></div></div>}
  </article>;
}

export function ProductDetailActions({ product }: { product: Product }) {
  const colors = product.presentation?.colors || [];
  const sizes = product.presentation?.sizes || [];
  const [color, setColor] = useState(colors[0]?.name || '');
  const [size, setSize] = useState(sizes[0] || '');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const favorites = useFavorites(product.storeId);
  const favorite = favorites.includes(product.id);
  function add() { for (let i = 0; i < quantity; i++) addCartLine(product.storeId, product.id, { color: color || undefined, size: size || undefined }); setAdded(true); window.setTimeout(() => setAdded(false), 1600); }
  return <div className="mc-detail-actions">{colors.length > 0 && <div><p className="mc-detail-label">Color: <strong>{color}</strong></p><div className="mc-detail-swatches">{colors.map(item => <button key={item.name} aria-label={`Select ${item.name}`} aria-pressed={color === item.name} className={color === item.name ? 'selected' : ''} style={{ backgroundColor: item.hex }} onClick={() => setColor(item.name)}>{color === item.name && <Check size={16} />}</button>)}</div></div>}{sizes.length > 0 && <label className="mc-size-select">Size / Dimension<select value={size} onChange={event => setSize(event.target.value)}>{sizes.map(item => <option key={item}>{item}</option>)}</select></label>}<div className="mc-detail-purchase"><div className="mc-qty"><button aria-label="Decrease quantity" onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={16} /></button><span>{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(value => Math.min(99, value + 1))}><Plus size={16} /></button></div><button className="mc-button mc-button-dark" disabled={!product.available} onClick={add}><ShoppingBag size={17} /> {added ? 'Added to bag' : product.available ? 'Add to bag' : 'Sold out'}</button><button className={`mc-favorite-large ${favorite ? 'is-active' : ''}`} aria-label={favorite ? 'Remove from favorites' : 'Save to favorites'} aria-pressed={favorite} onClick={() => toggleFavorite(product.storeId, product.id)}><Heart size={20} fill={favorite ? 'currentColor' : 'none'} /></button></div><p className="mc-detail-note">Shopping bag is a local demo. Shipping and payment are confirmed by the Rooqx backend in a live store.</p></div>;
}

export function Catalog({ products, collections, basePath, initialCategory = '', initialSort = 'featured', filterNote }: { products: Product[]; collections: Collection[]; basePath: string; initialCategory?: string; initialSort?: string; filterNote?: { title: string; text: string } }) {
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState(initialSort);
  const [search, setSearch] = useState('');
  const [age, setAge] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [organic, setOrganic] = useState(false);
  const [sale, setSale] = useState(false);
  useEffect(() => { setCategory(initialCategory); }, [initialCategory]);
  useEffect(() => { setSort(initialSort); }, [initialSort]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const items = products.filter(product => {
      const collection = collections.find(item => item.id === product.collectionId);
      const amount = product.priceMinor / 100;
      return (!category || collection?.slug === category)
        && (!query || `${product.name} ${product.description} ${collection?.name || ''}`.toLowerCase().includes(query))
        && (!age || product.presentation?.ageRange?.includes(age))
        && (!priceRange || (priceRange === 'under40' ? amount < 40 : priceRange === '40to65' ? amount >= 40 && amount <= 65 : amount > 65))
        && (!organic || product.presentation?.organic)
        && (!sale || Boolean(product.presentation?.compareAtPriceMinor));
    });
    return items.sort((a, b) => sort === 'price-asc' ? a.priceMinor - b.priceMinor : sort === 'price-desc' ? b.priceMinor - a.priceMinor : sort === 'rating' ? (b.presentation?.rating || 0) - (a.presentation?.rating || 0) : sort === 'newest' ? Number(Boolean(b.presentation?.newArrival)) - Number(Boolean(a.presentation?.newArrival)) : Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [products, collections, category, search, age, priceRange, organic, sale, sort]);
  function updateUrl(nextCategory: string, nextSort: string) { const params = new URLSearchParams(); if (nextCategory) params.set('category', nextCategory); if (nextSort !== 'featured') params.set('sort', nextSort); window.history.replaceState(null, '', `${href(basePath, '/shop')}${params.size ? `?${params}` : ''}`); }
  return <><div className="mc-catalog-categories"><button className={!category ? 'selected' : ''} onClick={() => { setCategory(''); updateUrl('', sort); }}>All</button>{collections.map(item => <button key={item.id} className={category === item.slug ? 'selected' : ''} onClick={() => { setCategory(item.slug); updateUrl(item.slug, sort); }}>{item.name}</button>)}</div><div className="mc-catalog-toolbar"><label className="mc-catalog-search"><Search size={16} /><input type="search" placeholder="Search within collection..." value={search} onChange={event => setSearch(event.target.value)} aria-label="Search within collection" /></label><div><span>Showing <strong>{visible.length}</strong> items</span><label>Sort by <select value={sort} onChange={event => { setSort(event.target.value); updateUrl(category, event.target.value); }}><option value="featured">Sort: Curated Bestsellers</option><option value="newest">Sort: Newest Arrivals</option><option value="price-asc">Sort: Price Low to High</option><option value="price-desc">Sort: Price High to Low</option><option value="rating">Sort: Highest Customer Rating</option></select></label></div></div><div className="mc-catalog-layout"><aside className="mc-filters"><fieldset><legend>Age Stage</legend>{[['', 'All Ages'], ['0-6M', 'Newborn (0–6 Months)'], ['6-12M', 'Infant (6–12 Months)'], ['1-3Y', 'Toddler (1–3 Years)'], ['3-6Y', 'Early Childhood (3–6 Years)']].map(([value, label]) => <label key={value}><input type="radio" name="age" checked={age === value} onChange={() => setAge(value)} />{label}</label>)}</fieldset><fieldset><legend>Price Range</legend>{[['', 'All Prices'], ['under40', 'Under $40'], ['40to65', '$40 to $65'], ['over65', 'Over $65']].map(([value, label]) => <label key={value}><input type="radio" name="price" checked={priceRange === value} onChange={() => setPriceRange(value)} />{label}</label>)}</fieldset><fieldset><legend>Conscious Features</legend><label><input type="checkbox" checked={organic} onChange={event => setOrganic(event.target.checked)} />100% GOTS Certified Organic</label><label><input type="checkbox" checked={sale} onChange={event => setSale(event.target.checked)} />Special Offers & Sale Items</label></fieldset>{filterNote && <div className="mc-filter-note"><strong>{filterNote.title}</strong><p>{filterNote.text}</p></div>}</aside><div>{visible.length ? <div className="mc-product-grid mc-catalog-grid">{visible.map(product => <ProductCard key={product.id} product={product} collection={collections.find(item => item.id === product.collectionId)} basePath={basePath} />)}</div> : <div className="mc-no-results"><h2>No pieces match those filters.</h2><p>Try another category or adjust your selection.</p><button className="mc-button mc-button-dark" onClick={() => { setCategory(''); setSearch(''); setAge(''); setPriceRange(''); setOrganic(false); setSale(false); updateUrl('', sort); }}>Clear filters</button></div>}</div></div></>;
}

export function FavoritesPage({ storeId, products, collections, basePath }: { storeId: string; products: Product[]; collections: Collection[]; basePath: string }) {
  const ids = useFavorites(storeId);
  const saved = products.filter(product => ids.includes(product.id));
  return <main className="mc-wrap mc-simple-page"><span className="mc-eyebrow">Your private edit</span><h1>Saved Favorites</h1><p>Keep the little things you love close at hand.</p>{saved.length ? <div className="mc-product-grid">{saved.map(product => <ProductCard key={product.id} product={product} collection={collections.find(item => item.id === product.collectionId)} basePath={basePath} />)}</div> : <div className="mc-empty"><Heart size={30} /><h2>Nothing saved just yet.</h2><p>Tap the heart on a product to add it to your favorites.</p><Link className="mc-button mc-button-dark" href={href(basePath, '/shop')}>Explore the boutique <ArrowRight size={16} /></Link></div>}</main>;
}

export function NewsletterForm() {
  return <div className="mc-newsletter-form"><label htmlFor="mc-newsletter-email">Email address</label><div><input id="mc-newsletter-email" type="email" placeholder="Enter your email address..." disabled aria-describedby="mc-newsletter-note" /><button disabled>Join the list <ArrowRight size={15} /></button></div><p id="mc-newsletter-note">Newsletter signup will be available when connected to the merchant’s mailing service.</p></div>;
}
