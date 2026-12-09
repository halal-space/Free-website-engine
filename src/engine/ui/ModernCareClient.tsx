'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronDown, Eye, Heart, Menu, Minus, Plus, Search, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import type { Collection, Merchant, Product, ProductOption, ProductVariant, StorefrontCopy } from '../types';
import { StoreImage } from './StoreImage';
import { addCartLine, readCart, writeCart, type CartLine } from './cart-state';
import { clearFavorites, readFavorites, toggleFavorite } from './favorites-state';
import { formatMinorAmount } from '../money';
import { BagDrawer, SearchDialog, WishlistDrawer, WishlistLine } from './StorefrontPanels';
import { ThemeToggle } from './shared/ThemeToggle';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';

function useStoredCart(storeId: string) {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const update = () => setLines(readCart(storeId));
    update();
    const onUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storeId) update();
    };
    window.addEventListener('rooqx:cart-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('rooqx:cart-updated', onUpdate);
      window.removeEventListener('storage', update);
    };
  }, [storeId]);
  return [lines, (next: CartLine[]) => { writeCart(storeId, next); setLines(next); }] as const;
}

function useFavorites(storeId: string) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setIds(readFavorites(storeId));
    update();
    const onUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storeId) update();
    };
    window.addEventListener('rooqx:favorites-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('rooqx:favorites-updated', onUpdate);
      window.removeEventListener('storage', update);
    };
  }, [storeId]);
  return ids;
}

function isSwatchOption(option: ProductOption): boolean {
  return option.values.some((v) => Boolean(v.swatchHex)) || /color|colour|finish/i.test(option.name);
}

function getInitialSelectedOptions(product: Product): Record<string, string> {
  const options = product.options || [];
  if (!options.length) return {};
  const defaultVariant = product.defaultVariantId
    ? product.variants?.find((v) => v.id === product.defaultVariantId)
    : product.variants?.[0];
  const initial: Record<string, string> = {};
  for (const option of options) {
    const fromVariant = defaultVariant?.optionValues[option.name] ?? defaultVariant?.optionValues[option.id];
    const matched = option.values.find((v) => v.value === fromVariant || v.id === fromVariant);
    initial[option.name] = matched?.value ?? option.values[0]?.value ?? '';
  }
  return initial;
}

function resolveActiveVariant(product: Product, selectedOptions: Record<string, string>): ProductVariant | undefined {
  const variants = product.variants;
  const options = product.options;
  if (!variants?.length) return undefined;
  if (!options?.length) return variants[0];
  return (
    variants.find((variant) =>
      options.every((option) => {
        const selectedVal = selectedOptions[option.name];
        if (!selectedVal) return true;
        const variantVal = variant.optionValues[option.name] ?? variant.optionValues[option.id];
        const valueObj = option.values.find((v) => v.value === selectedVal);
        return variantVal === selectedVal || (valueObj ? variantVal === valueObj.id : false);
      }),
    ) ?? variants[0]
  );
}

function buildOptionsLabel(options: ProductOption[] | undefined, selected: Record<string, string>): string | undefined {
  if (!options?.length) return undefined;
  const parts = options
    .map((option) => (selected[option.name] ? `${option.name}: ${selected[option.name]}` : ''))
    .filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

function isVariantInStock(product: Product, variant?: ProductVariant): boolean {
  if (!product.available) return false;
  if (variant) return variant.stockQuantity > 0;
  return true;
}

export function ModernCareHeader({
  merchant,
  collections,
  products,
  announcements,
  copy,
  basePath,
}: {
  merchant: Merchant;
  collections: Collection[];
  products: Product[];
  announcements: string[];
  copy?: StorefrontCopy;
  basePath: string;
}) {
  const [announcement, setAnnouncement] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panel, setPanel] = useState<'cart' | 'favorites' | 'search' | 'account' | null>(null);
  const [lines, setLines] = useStoredCart(merchant.id);
  const favorites = useFavorites(merchant.id);
  const count = lines.reduce((sum, line) => sum + (products.some((product) => product.id === line.productId) ? line.quantity : 0), 0);

  useEffect(() => {
    if (announcements.length < 2) return;
    const timer = window.setInterval(() => setAnnouncement((current) => (current + 1) % announcements.length), 5000);
    return () => window.clearInterval(timer);
  }, [announcements.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanel(null);
        setMobileOpen(false);
      }
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setMobileOpen(false);
        setPanel((current) => (current === 'search' ? null : 'search'));
      }
    };
    window.addEventListener('keydown', onKey);
    const onOpenBag = (event: Event) => {
      if ((event as CustomEvent<string>).detail === merchant.id) {
        setMobileOpen(false);
        setPanel('cart');
      }
    };
    const onOpenSearch = (event: Event) => {
      if ((event as CustomEvent<string>).detail === merchant.id) {
        setMobileOpen(false);
        setPanel('search');
      }
    };
    const onOpenAccount = (event: Event) => {
      if ((event as CustomEvent<string>).detail === merchant.id) {
        setMobileOpen(false);
        setPanel('account');
      }
    };
    window.addEventListener('rooqx:open-bag', onOpenBag);
    window.addEventListener('rooqx:open-search', onOpenSearch);
    window.addEventListener('rooqx:open-account', onOpenAccount);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('rooqx:open-bag', onOpenBag);
      window.removeEventListener('rooqx:open-search', onOpenSearch);
      window.removeEventListener('rooqx:open-account', onOpenAccount);
    };
  }, [merchant.id]);

  const categories = collections.slice(0, 6);

  return (
    <>
      <header className="mc-header">
        <div className="mc-announcement">
          <div className="mc-wrap mc-announcement-inner">
            <span className="mc-announcement-left">
              <Sparkles size={14} /> {copy?.heroKicker || merchant.name}
            </span>
            <span className="mc-announcement-message">{announcements[announcement] || merchant.tagline}</span>
            <span className="mc-announcement-right">
              <Link href={href(basePath, '/about')}>About</Link>
              <span>│</span>
              {merchant.currency}
            </span>
          </div>
        </div>
        <div className="mc-main-nav">
          <div className="mc-wrap mc-nav-inner">
            <div className="mc-nav-left">
              <button className="mc-icon mc-mobile-only" aria-label="Open navigation menu" onClick={() => setMobileOpen(true)}>
                <Menu size={22} />
              </button>
              <button
                className="mc-icon mc-mobile-only mc-header-mobile-search"
                aria-label="Search"
                onClick={() => setPanel('search')}
              >
                <Search size={20} />
              </button>
              <nav aria-label="Primary">
                <Link href={href(basePath, '/shop')}>
                  Shop All <ChevronDown size={13} />
                </Link>
                <Link className="mc-gold" href={href(basePath, '/shop?sort=newest')}>
                  New In
                </Link>
                <Link href={href(basePath, '/about')}>Our Story</Link>
              </nav>
            </div>
            <Link className="mc-brand" href={href(basePath, '/')}>
              {merchant.logoUrl ? (
                <img src={merchant.logoUrl} alt={merchant.logoText} style={{ height: 34, width: 'auto', objectFit: 'contain' }} />
              ) : (
                <strong>{merchant.logoText}</strong>
              )}
              <span>{merchant.tagline}</span>
            </Link>
            <div className="mc-nav-right">
              <button className="mc-search-pill" onClick={() => setPanel('search')} aria-label="Open search">
                <Search size={15} /> {copy?.searchPlaceholder || 'Search...'} <kbd>⌘K</kbd>
              </button>
              <ThemeToggle storeId={merchant.id} />
              <button className="mc-icon mc-account-icon" aria-label="Customer account" onClick={() => setPanel('account')}>
                <User size={20} />
              </button>
              <button className="mc-icon mc-count-icon" aria-label="View wishlist" onClick={() => setPanel('favorites')}>
                <Heart size={21} />
                {favorites.length > 0 && <span>{favorites.length}</span>}
              </button>
              <button className="mc-bag-button" aria-label="View shopping bag" onClick={() => setPanel('cart')}>
                <ShoppingBag size={18} />
                <span>Bag ({count})</span>
              </button>
            </div>
          </div>
        </div>
        <nav className="mc-category-nav" aria-label="Shop categories">
          <div className="mc-wrap">
            {categories.map((item) => (
              <Link key={item.id} href={href(basePath, `/shop?category=${item.slug}`)}>
                {item.name}
              </Link>
            ))}
            <span className="mc-category-divider">│</span>
            <Link className="mc-gold" href={href(basePath, '/shop')}>
              All Products
            </Link>
          </div>
        </nav>
      </header>
      {mobileOpen && (
        <div className="mc-modal-layer">
          <button className="mc-overlay" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <aside className="mc-drawer mc-drawer-left" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="mc-drawer-head">
              <span className="mc-drawer-brand">{merchant.logoText}</span>
              <button className="mc-icon" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <nav className="mc-mobile-nav">
              <Link href={href(basePath, '/shop')}>
                Shop All Collections <ArrowRight size={17} />
              </Link>
              {categories.map((item) => (
                <Link key={item.id} href={href(basePath, `/shop?category=${item.slug}`)}>
                  {item.name}
                </Link>
              ))}
              <Link href={href(basePath, '/shop?sort=newest')}>New Arrivals</Link>
              <Link href={href(basePath, '/about')}>Our Story</Link>
              <Link href={href(basePath, '/favorites')}>Saved Favorites ({favorites.length})</Link>
            </nav>
          </aside>
        </div>
      )}
      {panel === 'search' && (
        <SearchDialog
          products={products}
          collections={collections}
          basePath={basePath}
          currency={merchant.currency}
          copy={copy}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'favorites' && (
        <WishlistDrawer
          storeId={merchant.id}
          favorites={favorites}
          products={products}
          basePath={basePath}
          currency={merchant.currency}
          copy={copy}
          onClose={() => setPanel(null)}
          onShowBag={() => setPanel('cart')}
        />
      )}
      {panel === 'cart' && (
        <BagDrawer
          storeId={merchant.id}
          lines={lines}
          setLines={setLines}
          products={products}
          basePath={basePath}
          currency={merchant.currency}
          copy={copy}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'account' && (
        <div className="mc-modal-layer">
          <button className="mc-overlay" aria-label="Close account panel" onClick={() => setPanel(null)} />
          <aside className="mc-drawer" role="dialog" aria-modal="true" aria-label="Customer account">
            <div className="mc-drawer-head">
              <span className="mc-drawer-brand">Your Account</span>
              <button className="mc-icon" aria-label="Close account panel" onClick={() => setPanel(null)}>
                <X size={22} />
              </button>
            </div>
            <div className="mc-drawer-content">
              <p className="mc-drawer-empty">Customer accounts will be available when this storefront connects to the main Rooqx backend.</p>
              <Link className="mc-button mc-button-dark" href={href(basePath, '/contact')}>
                Contact us <ArrowRight size={16} />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function ProductCard({ product, collection, basePath }: { product: Product; collection?: Collection; basePath: string }) {
  const hasOptions = Boolean(product.options?.length);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => getInitialSelectedOptions(product));
  const [selectedColor, setSelectedColor] = useState(product.presentation?.colors?.[0]?.name || '');
  const [quickView, setQuickView] = useState(false);
  const [added, setAdded] = useState(false);
  const favorites = useFavorites(product.storeId);
  const isFavorite = favorites.includes(product.id);
  const productUrl = href(basePath, `/products/${product.slug}`);

  const activeVariant = useMemo(
    () => (hasOptions ? resolveActiveVariant(product, selectedOptions) : undefined),
    [hasOptions, product, selectedOptions],
  );

  const swatchOption = useMemo(
    () => product.options?.find((opt) => isSwatchOption(opt)),
    [product.options],
  );

  const fallbackColors = product.presentation?.colors || [];
  const displayPriceMinor = activeVariant?.sellingPriceMinor ?? product.priceMinor;
  const compareAtMinor = activeVariant?.compareAtPriceMinor ?? product.presentation?.compareAtPriceMinor;
  const onSale = Boolean(compareAtMinor && compareAtMinor > displayPriceMinor);
  const displayImage = activeVariant?.imageUrl || product.image;
  const inStock = isVariantInStock(product, activeVariant);

  function add() {
    if (!inStock) return;
    if (hasOptions) {
      addCartLine(product.storeId, product.id, {
        variantId: activeVariant?.id,
        optionsLabel: buildOptionsLabel(product.options, selectedOptions),
      });
    } else {
      addCartLine(product.storeId, product.id, {
        color: selectedColor || undefined,
        size: product.presentation?.sizes?.[0],
      });
    }
    setQuickView(false);
    window.dispatchEvent(new CustomEvent('rooqx:open-bag', { detail: product.storeId }));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1500);
  }

  return (
    <article className="mc-product-card">
      <div className="mc-product-visual">
        <Link href={productUrl} aria-label={product.name}>
          <StoreImage src={displayImage} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
          {product.images[1] && !activeVariant?.imageUrl && (
            <StoreImage className="mc-product-hover-image" src={product.images[1]} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
          )}
        </Link>
        <div className="mc-product-badges">
          {product.featured && <span>Bestseller</span>}
          {onSale && <span className="mc-badge-sale">Sale</span>}
        </div>
        <button
          className={`mc-heart-button ${isFavorite ? 'is-active' : ''}`}
          aria-label={isFavorite ? `Remove ${product.name} from favorites` : `Save ${product.name} to favorites`}
          aria-pressed={isFavorite}
          onClick={() => toggleFavorite(product.storeId, product.id)}
        >
          <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
        <div className="mc-card-actions">
          <button onClick={() => setQuickView(true)}>
            <Eye size={15} /> Quick View
          </button>
          <button onClick={add} disabled={!inStock}>
            <ShoppingBag size={15} /> {added ? 'Added' : inStock ? 'Quick Add' : 'Sold Out'}
          </button>
        </div>
      </div>
      <div className="mc-product-copy">
        <span className="mc-card-category">{collection?.name || 'Collection'}</span>
        <h3>
          <Link href={productUrl}>{product.name}</Link>
        </h3>
        <p>{product.presentation?.subtitle || product.description}</p>
        <div className="mc-card-bottom">
          <div className="mc-card-prices">
            <strong>{formatMinorAmount(displayPriceMinor, product.currency)}</strong>
            {onSale && compareAtMinor && <s>{formatMinorAmount(compareAtMinor, product.currency)}</s>}
          </div>
          {swatchOption ? (
            <div className="mc-swatches">
              {swatchOption.values.slice(0, 3).map((val) => {
                const isSelected = selectedOptions[swatchOption.name] === val.value;
                return (
                  <button
                    key={val.id || val.value}
                    className={isSelected ? 'selected' : ''}
                    style={{ backgroundColor: val.swatchHex || val.value }}
                    title={val.value}
                    aria-label={`Select ${val.value}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedOptions((prev) => ({ ...prev, [swatchOption.name]: val.value }))}
                  />
                );
              })}
              {swatchOption.values.length > 3 && <small>+{swatchOption.values.length - 3}</small>}
            </div>
          ) : (
            <div className="mc-swatches">
              {fallbackColors.slice(0, 3).map((color) => (
                <button
                  key={color.name}
                  className={selectedColor === color.name ? 'selected' : ''}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                  aria-label={`Select ${color.name}`}
                  aria-pressed={selectedColor === color.name}
                  onClick={() => setSelectedColor(color.name)}
                />
              ))}
              {fallbackColors.length > 3 && <small>+{fallbackColors.length - 3}</small>}
            </div>
          )}
        </div>
        <button className="mc-mobile-add" onClick={add} disabled={!inStock}>
          <ShoppingBag size={15} /> {added ? 'Added' : inStock ? 'Add to Bag' : 'Sold Out'}
        </button>
      </div>
      {quickView && (
        <div className="mc-modal-layer">
          <button className="mc-overlay" aria-label="Close quick view" onClick={() => setQuickView(false)} />
          <div className="mc-quick-view" role="dialog" aria-modal="true" aria-label={`Quick view ${product.name}`}>
            <button className="mc-quick-close mc-icon" aria-label="Close quick view" onClick={() => setQuickView(false)}>
              <X size={22} />
            </button>
            <div className="mc-quick-image">
              <StoreImage src={displayImage} alt={product.name} fill sizes="(max-width: 700px) 100vw, 420px" />
            </div>
            <div className="mc-quick-copy">
              <span className="mc-eyebrow">{collection?.name}</span>
              <h2>{product.name}</h2>
              <p>{product.presentation?.subtitle}</p>
              <strong>{formatMinorAmount(displayPriceMinor, product.currency)}</strong>
              <p>{product.description}</p>
              <div className="mc-quick-actions">
                <button className="mc-button mc-button-dark" onClick={add} disabled={!inStock}>
                  {added ? 'Added to bag' : inStock ? 'Add to bag' : 'Sold out'} <ShoppingBag size={16} />
                </button>
                <Link className="mc-text-link" href={productUrl}>
                  View full details <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function ProductDetailActions({
  product,
  selectedOptions: controlledOptions,
  onSelectOption,
}: {
  product: Product;
  selectedOptions?: Record<string, string>;
  onSelectOption?: (optionName: string, value: string) => void;
}) {
  const hasOptions = Boolean(product.options?.length);
  const [internalOptions, setInternalOptions] = useState<Record<string, string>>(() => getInitialSelectedOptions(product));
  const selectedOptions = controlledOptions ?? internalOptions;

  const colors = product.presentation?.colors || [];
  const sizes = product.presentation?.sizes || [];
  const [color, setColor] = useState(colors[0]?.name || '');
  const [size, setSize] = useState(sizes[0] || '');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const favorites = useFavorites(product.storeId);
  const favorite = favorites.includes(product.id);

  const activeVariant = useMemo(
    () => (hasOptions ? resolveActiveVariant(product, selectedOptions) : undefined),
    [hasOptions, product, selectedOptions],
  );

  const inStock = isVariantInStock(product, activeVariant);
  const lowStock = Boolean(
    inStock &&
      activeVariant &&
      activeVariant.lowStockThreshold !== undefined &&
      activeVariant.stockQuantity > 0 &&
      activeVariant.stockQuantity <= activeVariant.lowStockThreshold,
  );

  function selectOption(optionName: string, value: string) {
    if (onSelectOption) {
      onSelectOption(optionName, value);
    } else {
      setInternalOptions((prev) => ({ ...prev, [optionName]: value }));
    }
  }

  function add() {
    if (!inStock) return;
    if (hasOptions) {
      addCartLine(
        product.storeId,
        product.id,
        {
          variantId: activeVariant?.id,
          optionsLabel: buildOptionsLabel(product.options, selectedOptions),
        },
        quantity,
      );
    } else {
      addCartLine(product.storeId, product.id, { color: color || undefined, size: size || undefined }, quantity);
    }
    window.dispatchEvent(new CustomEvent('rooqx:open-bag', { detail: product.storeId }));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div className="mc-detail-actions">
      {hasOptions ? (
        product.options!.map((option) => {
          const current = selectedOptions[option.name] || '';
          if (isSwatchOption(option)) {
            return (
              <div key={option.id || option.name}>
                <p className="mc-detail-label">
                  {option.name}: <strong>{current}</strong>
                </p>
                <div className="mc-detail-swatches">
                  {option.values.map((item) => (
                    <button
                      key={item.id || item.value}
                      type="button"
                      aria-label={`Select ${item.value}`}
                      aria-pressed={current === item.value}
                      className={current === item.value ? 'selected' : ''}
                      style={{ backgroundColor: item.swatchHex || item.value }}
                      onClick={() => selectOption(option.name, item.value)}
                    >
                      {current === item.value && <Check size={16} />}
                    </button>
                  ))}
                </div>
              </div>
            );
          }
          if (option.values.length > 6) {
            return (
              <label key={option.id || option.name} className="mc-size-select">
                {option.name}
                <select value={current} onChange={(event) => selectOption(option.name, event.target.value)}>
                  {option.values.map((item) => (
                    <option key={item.id || item.value} value={item.value}>
                      {item.value}
                    </option>
                  ))}
                </select>
              </label>
            );
          }
          return (
            <div key={option.id || option.name} className="mc-option-group">
              <p className="mc-detail-label">
                {option.name}: <strong>{current}</strong>
              </p>
              <div className="mc-option-pills">
                {option.values.map((item) => (
                  <button
                    key={item.id || item.value}
                    type="button"
                    aria-pressed={current === item.value}
                    className={current === item.value ? 'selected' : ''}
                    onClick={() => selectOption(option.name, item.value)}
                  >
                    {item.value}
                  </button>
                ))}
              </div>
            </div>
          );
        })
      ) : (
        <>
          {colors.length > 0 && (
            <div>
              <p className="mc-detail-label">
                Color: <strong>{color}</strong>
              </p>
              <div className="mc-detail-swatches">
                {colors.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    aria-label={`Select ${item.name}`}
                    aria-pressed={color === item.name}
                    className={color === item.name ? 'selected' : ''}
                    style={{ backgroundColor: item.hex }}
                    onClick={() => setColor(item.name)}
                  >
                    {color === item.name && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
          )}
          {sizes.length > 0 && (
            <label className="mc-size-select">
              Size
              <select value={size} onChange={(event) => setSize(event.target.value)}>
                {sizes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          )}
        </>
      )}

      {activeVariant && (
        <p className={`mc-stock-status ${!inStock ? 'is-out' : lowStock ? 'is-low' : ''}`}>
          {!inStock ? 'Out of stock' : lowStock ? `Only ${activeVariant.stockQuantity} left in stock` : 'In stock'}
        </p>
      )}

      <div className="mc-detail-purchase">
        <div className="mc-qty">
          <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>
            <Minus size={16} />
          </button>
          <span>{quantity}</span>
          <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(99, value + 1))}>
            <Plus size={16} />
          </button>
        </div>
        <button type="button" className="mc-button mc-button-dark" disabled={!inStock} onClick={add}>
          <ShoppingBag size={17} /> {added ? 'Added to bag' : inStock ? 'Add to bag' : 'Sold out'}
        </button>
        <button
          type="button"
          className={`mc-favorite-large ${favorite ? 'is-active' : ''}`}
          aria-label={favorite ? 'Remove from favorites' : 'Save to favorites'}
          aria-pressed={favorite}
          onClick={() => toggleFavorite(product.storeId, product.id)}
        >
          <Heart size={20} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <p className="mc-detail-note">Shipping and payment are confirmed at checkout.</p>
    </div>
  );
}

export function ProductDetailView({
  product,
  category,
  children,
}: {
  product: Product;
  category?: Collection;
  children?: ReactNode;
}) {
  const hasOptions = Boolean(product.options?.length);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => getInitialSelectedOptions(product));
  const [selectedThumb, setSelectedThumb] = useState<string>('');

  const activeVariant = useMemo(
    () => (hasOptions ? resolveActiveVariant(product, selectedOptions) : undefined),
    [hasOptions, product, selectedOptions],
  );

  const mainImage = selectedThumb || activeVariant?.imageUrl || product.image;
  const displayPriceMinor = activeVariant?.sellingPriceMinor ?? product.priceMinor;
  const compareAtMinor = activeVariant?.compareAtPriceMinor ?? product.presentation?.compareAtPriceMinor;
  const onSale = Boolean(compareAtMinor && compareAtMinor > displayPriceMinor);
  const details = product.presentation;
  const hasReviews = Boolean(details?.reviews?.length);

  return (
    <div className="mc-detail-grid">
      <div className="mc-detail-gallery">
        <div className="mc-detail-main-image">
          <StoreImage src={mainImage} alt={product.name} fill priority sizes="(max-width: 900px) 100vw, 55vw" />
          <div className="mc-product-badges">
            {product.featured && <span>Bestseller</span>}
            {onSale && <span className="mc-badge-sale">Sale</span>}
          </div>
        </div>
        {product.images.length > 1 && (
          <div className="mc-detail-thumbs">
            {product.images.slice(1).map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                className="mc-detail-thumb-btn"
                aria-label={`View ${product.name} image ${index + 2}`}
                onClick={() => setSelectedThumb(image)}
              >
                <StoreImage src={image} alt={`${product.name} view ${index + 2}`} fill sizes="180px" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mc-detail-copy">
        <span className="mc-eyebrow">{category?.name}</span>
        <h1>{product.name}</h1>
        {details?.subtitle && <p className="mc-detail-subtitle">{details.subtitle}</p>}
        {Boolean(details?.rating && hasReviews) && (
          <div className="mc-detail-rating">
            <span>{'★'.repeat(Math.min(5, Math.round(details!.rating!)))}</span>
            <strong>{details!.rating!.toFixed(2)}</strong>
            <a href="#reviews">{details!.reviews!.length} verified reviews</a>
          </div>
        )}
        <div className="mc-detail-price">
          <strong>{formatMinorAmount(displayPriceMinor, product.currency)}</strong>
          {onSale && compareAtMinor && (
            <>
              <s>{formatMinorAmount(compareAtMinor, product.currency)}</s>
              <span>Save {formatMinorAmount(compareAtMinor - displayPriceMinor, product.currency)}</span>
            </>
          )}
        </div>
        {details?.editorialQuote && <blockquote className="mc-detail-quote">“{details.editorialQuote}”</blockquote>}
        <ProductDetailActions
          product={product}
          selectedOptions={hasOptions ? selectedOptions : undefined}
          onSelectOption={
            hasOptions
              ? (name, value) => {
                  setSelectedThumb('');
                  setSelectedOptions((prev) => ({ ...prev, [name]: value }));
                }
              : undefined
          }
        />
        {children}
      </div>
    </div>
  );
}

const PAGE_SIZE = 12;

type PaginatedProductsResponse = {
  items?: Product[];
  products?: Product[];
  data?: Product[];
  nextCursor?: string | null;
  next_cursor?: string | null;
  hasMore?: boolean;
  total?: number;
};

type PriceBucket = { id: string; label: string; minMinor?: number; maxMinor?: number };

export function Catalog({
  products,
  collections,
  basePath,
  storeId,
  currency = 'USD',
  demo = true,
  backendUrl = '',
  initialCategory = '',
  initialSort = 'featured',
  initialQuery = '',
  filterNote,
}: {
  products: Product[];
  collections: Collection[];
  basePath: string;
  storeId?: string;
  currency?: string;
  demo?: boolean;
  backendUrl?: string;
  initialCategory?: string;
  initialSort?: string;
  initialQuery?: string;
  filterNote?: { title: string; text: string };
}) {
  const effectiveStoreId = storeId || products[0]?.storeId || '';
  const effectiveCurrency = currency || products[0]?.currency || 'USD';

  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState(initialSort);
  const [search, setSearch] = useState(initialQuery);
  const [priceBucketId, setPriceBucketId] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [selectedOpts, setSelectedOpts] = useState<Record<string, string[]>>({});

  // Server pagination state when !demo && backendUrl
  const canUseServer = Boolean(!demo && backendUrl && effectiveStoreId);
  const [serverItems, setServerItems] = useState<Product[] | null>(null);
  const [serverCursor, setServerCursor] = useState<string | null>(null);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Demo slice cursor
  const [demoLimit, setDemoLimit] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);
  useEffect(() => {
    setSort(initialSort);
  }, [initialSort]);

  // Dynamic price buckets derived from catalog in merchant.currency
  const priceBuckets = useMemo<PriceBucket[]>(() => {
    if (!products.length) return [];
    const prices = products.map((p) => p.priceMinor).sort((a, b) => a - b);
    const min = prices[0];
    const max = prices[prices.length - 1];
    if (max <= min) return [];
    const t1 = Math.round(min + (max - min) / 3);
    const t2 = Math.round(min + ((max - min) * 2) / 3);
    if (t1 === min || t2 === t1) return [];
    return [
      { id: 'low', label: `Under ${formatMinorAmount(t1, effectiveCurrency)}`, maxMinor: t1 - 1 },
      { id: 'mid', label: `${formatMinorAmount(t1, effectiveCurrency)} – ${formatMinorAmount(t2, effectiveCurrency)}`, minMinor: t1, maxMinor: t2 },
      { id: 'high', label: `Over ${formatMinorAmount(t2, effectiveCurrency)}`, minMinor: t2 + 1 },
    ];
  }, [products, effectiveCurrency]);

  // Dynamic facets from options & filterable attributes
  const dynamicFacets = useMemo(() => {
    const optMap = new Map<string, Set<string>>();
    const attrMap = new Map<string, { label: string; values: Set<string> }>();

    for (const p of products) {
      for (const opt of p.options || []) {
        if (!optMap.has(opt.name)) optMap.set(opt.name, new Set());
        const set = optMap.get(opt.name)!;
        for (const v of opt.values) set.add(v.value);
      }
      for (const attr of p.details?.attributes || []) {
        if (!attr.filterable) continue;
        if (!attrMap.has(attr.key)) attrMap.set(attr.key, { label: attr.label, values: new Set() });
        attrMap.get(attr.key)!.values.add(attr.value);
      }
    }

    const optionFacets = Array.from(optMap.entries())
      .slice(0, 3)
      .map(([name, vals]) => ({ key: name, label: name, values: Array.from(vals).slice(0, 6) }));
    const attrFacets = Array.from(attrMap.entries())
      .slice(0, 3)
      .map(([key, data]) => ({ key: `attr:${key}`, label: data.label, values: Array.from(data.values).slice(0, 6) }));

    return [...optionFacets, ...attrFacets];
  }, [products]);

  const activeBucket = priceBuckets.find((b) => b.id === priceBucketId);

  const buildQueryParams = useCallback(
    (cursor?: string | null) => {
      const params = new URLSearchParams();
      if (cursor) params.set('cursor', cursor);
      if (search.trim()) params.set('q', search.trim());
      if (category) params.set('category', category);
      if (sort && sort !== 'featured') params.set('sort', sort);
      if (activeBucket?.minMinor !== undefined) params.set('price_min', String(activeBucket.minMinor));
      if (activeBucket?.maxMinor !== undefined) params.set('price_max', String(activeBucket.maxMinor));
      if (inStockOnly) params.set('in_stock', 'true');
      if (onSaleOnly) params.set('on_sale', 'true');
      for (const [k, vals] of Object.entries(selectedOpts)) {
        if (vals.length) params.set(`opt[${k}]`, vals.join(','));
      }
      return params;
    },
    [search, category, sort, activeBucket, inStockOnly, onSaleOnly, selectedOpts],
  );

  // Sync URL with filters & sort
  const syncUrl = useCallback(
    (nextCategory: string, nextSort: string, nextSearch: string) => {
      const params = new URLSearchParams();
      if (nextCategory) params.set('category', nextCategory);
      if (nextSort && nextSort !== 'featured') params.set('sort', nextSort);
      if (nextSearch.trim()) params.set('q', nextSearch.trim());
      window.history.replaceState(null, '', `${href(basePath, '/shop')}${params.size ? `?${params}` : ''}`);
    },
    [basePath],
  );

  // Reset demo limit when filters change
  useEffect(() => {
    setDemoLimit(PAGE_SIZE);
  }, [category, sort, search, priceBucketId, inStockOnly, onSaleOnly, selectedOpts]);

  // Fetch initial page from server when !demo && backendUrl
  useEffect(() => {
    if (!canUseServer) {
      setServerItems(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const params = buildQueryParams(null);
    fetch(`${backendUrl}/api/v1/public/storefronts/${encodeURIComponent(effectiveStoreId)}/products?${params}`)
      .then((res) => (res.ok ? (res.json() as Promise<PaginatedProductsResponse>) : Promise.reject(new Error('Failed'))))
      .then((payload) => {
        if (cancelled) return;
        const items = payload.items ?? payload.products ?? payload.data ?? [];
        const next = payload.nextCursor ?? payload.next_cursor ?? null;
        setServerItems(items);
        setServerCursor(next);
        setServerHasMore(Boolean(payload.hasMore ?? next));
      })
      .catch(() => {
        if (!cancelled) setServerItems(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canUseServer, backendUrl, effectiveStoreId, buildQueryParams]);

  // Client-side filtered list (used in demo mode or as fallback if server fetch fails)
  const filteredDemo = useMemo(() => {
    const query = search.trim().toLowerCase();
    const items = products.filter((product) => {
      const collection = collections.find((item) => item.id === product.collectionId);
      const matchesCategory = !category || collection?.slug === category;
      const matchesQuery = !query || `${product.name} ${product.description} ${collection?.name || ''}`.toLowerCase().includes(query);
      const matchesMin = activeBucket?.minMinor === undefined || product.priceMinor >= activeBucket.minMinor;
      const matchesMax = activeBucket?.maxMinor === undefined || product.priceMinor <= activeBucket.maxMinor;
      const matchesStock = !inStockOnly || (product.available && (!product.variants?.length || product.variants.some((v) => v.stockQuantity > 0)));
      const matchesSale =
        !onSaleOnly ||
        Boolean(product.presentation?.compareAtPriceMinor && product.presentation.compareAtPriceMinor > product.priceMinor) ||
        Boolean(product.variants?.some((v) => v.compareAtPriceMinor && v.compareAtPriceMinor > v.sellingPriceMinor));
      const matchesOpts = Object.entries(selectedOpts).every(([key, vals]) => {
        if (!vals.length) return true;
        if (key.startsWith('attr:')) {
          const attrKey = key.slice(5);
          return product.details?.attributes?.some((a) => a.key === attrKey && vals.includes(a.value)) ?? false;
        }
        return product.options?.some((o) => o.name === key && o.values.some((v) => vals.includes(v.value))) ?? false;
      });
      return matchesCategory && matchesQuery && matchesMin && matchesMax && matchesStock && matchesSale && matchesOpts;
    });
    return items.sort((a, b) =>
      sort === 'price-asc'
        ? a.priceMinor - b.priceMinor
        : sort === 'price-desc'
          ? b.priceMinor - a.priceMinor
          : sort === 'rating'
            ? (b.presentation?.rating || 0) - (a.presentation?.rating || 0)
            : sort === 'newest'
              ? Number(Boolean(b.presentation?.newArrival)) - Number(Boolean(a.presentation?.newArrival))
              : Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
    );
  }, [products, collections, category, search, activeBucket, inStockOnly, onSaleOnly, selectedOpts, sort]);

  const visible = serverItems !== null ? serverItems : filteredDemo.slice(0, demoLimit);
  const hasMore = serverItems !== null ? serverHasMore : demoLimit < filteredDemo.length;
  const totalCount = serverItems !== null ? serverItems.length : filteredDemo.length;

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    if (serverItems !== null && canUseServer && serverCursor) {
      setLoadingMore(true);
      const params = buildQueryParams(serverCursor);
      fetch(`${backendUrl}/api/v1/public/storefronts/${encodeURIComponent(effectiveStoreId)}/products?${params}`)
        .then((res) => (res.ok ? (res.json() as Promise<PaginatedProductsResponse>) : Promise.reject(new Error('Failed'))))
        .then((payload) => {
          const items = payload.items ?? payload.products ?? payload.data ?? [];
          const next = payload.nextCursor ?? payload.next_cursor ?? null;
          setServerItems((prev) => [...(prev || []), ...items]);
          setServerCursor(next);
          setServerHasMore(Boolean(payload.hasMore ?? next));
        })
        .catch(() => setServerHasMore(false))
        .finally(() => setLoadingMore(false));
    } else {
      setDemoLimit((prev) => prev + PAGE_SIZE);
    }
  }, [loadingMore, hasMore, serverItems, canUseServer, serverCursor, buildQueryParams, backendUrl, effectiveStoreId]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  function toggleFacetValue(facetKey: string, val: string) {
    setSelectedOpts((prev) => {
      const current = prev[facetKey] || [];
      const next = current.includes(val) ? current.filter((v) => v !== val) : [...current, val];
      return { ...prev, [facetKey]: next };
    });
  }

  function clearAllFilters() {
    setCategory('');
    setSearch('');
    setPriceBucketId('');
    setInStockOnly(false);
    setOnSaleOnly(false);
    setSelectedOpts({});
    syncUrl('', sort, '');
  }

  return (
    <>
      <div className="mc-catalog-categories">
        <button
          className={!category ? 'selected' : ''}
          onClick={() => {
            setCategory('');
            syncUrl('', sort, search);
          }}
        >
          All
        </button>
        {collections.map((item) => (
          <button
            key={item.id}
            className={category === item.slug ? 'selected' : ''}
            onClick={() => {
              setCategory(item.slug);
              syncUrl(item.slug, sort, search);
            }}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="mc-catalog-toolbar">
        <label className="mc-catalog-search">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search products..."
            value={search}
            onChange={(event) => {
              const val = event.target.value;
              setSearch(val);
              syncUrl(category, sort, val);
            }}
            aria-label="Search products"
          />
        </label>
        <div>
          <span>
            Showing <strong>{visible.length}</strong>
            {serverItems === null && totalCount > visible.length ? ` of ${totalCount}` : ''} items
          </span>
          <label>
            Sort by{' '}
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                syncUrl(category, event.target.value, search);
              }}
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest Arrivals</option>
              <option value="price-asc">Sort: Price Low to High</option>
              <option value="price-desc">Sort: Price High to Low</option>
              <option value="rating">Sort: Highest Rated</option>
            </select>
          </label>
        </div>
      </div>
      <div className="mc-catalog-layout">
        <aside className="mc-filters">
          {priceBuckets.length > 0 && (
            <fieldset>
              <legend>Price Range</legend>
              <label>
                <input type="radio" name="price" checked={priceBucketId === ''} onChange={() => setPriceBucketId('')} />
                All Prices
              </label>
              {priceBuckets.map((bucket) => (
                <label key={bucket.id}>
                  <input
                    type="radio"
                    name="price"
                    checked={priceBucketId === bucket.id}
                    onChange={() => setPriceBucketId(bucket.id)}
                  />
                  {bucket.label}
                </label>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend>Availability</legend>
            <label>
              <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} />
              In Stock Only
            </label>
            <label>
              <input type="checkbox" checked={onSaleOnly} onChange={(event) => setOnSaleOnly(event.target.checked)} />
              Special Offers &amp; Sale
            </label>
          </fieldset>
          {dynamicFacets.map((facet) => (
            <fieldset key={facet.key}>
              <legend>{facet.label}</legend>
              {facet.values.map((val) => (
                <label key={val}>
                  <input
                    type="checkbox"
                    checked={(selectedOpts[facet.key] || []).includes(val)}
                    onChange={() => toggleFacetValue(facet.key, val)}
                  />
                  {val}
                </label>
              ))}
            </fieldset>
          ))}
          {filterNote && (
            <div className="mc-filter-note">
              <strong>{filterNote.title}</strong>
              <p>{filterNote.text}</p>
            </div>
          )}
        </aside>
        <div>
          {loading ? (
            <div className="mc-no-results">
              <p>Loading products...</p>
            </div>
          ) : visible.length ? (
            <>
              <div className="mc-product-grid mc-catalog-grid">
                {visible.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    collection={collections.find((item) => item.id === product.collectionId)}
                    basePath={basePath}
                  />
                ))}
              </div>
              {hasMore && (
                <div className="mc-load-more" ref={sentinelRef}>
                  <button type="button" className="mc-button mc-button-dark" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? 'Loading...' : 'Load more'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mc-no-results">
              <h2>No products match those filters.</h2>
              <p>Try another category or adjust your selection.</p>
              <button className="mc-button mc-button-dark" onClick={clearAllFilters}>
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function FavoritesPage({
  storeId,
  products,
  basePath,
  copy,
}: {
  storeId: string;
  products: Product[];
  collections: Collection[];
  basePath: string;
  copy?: StorefrontCopy;
}) {
  const ids = useFavorites(storeId);
  const saved = ids.map((id) => products.find((product) => product.id === id)).filter((product): product is Product => Boolean(product));
  return (
    <main className="mc-wrap mc-saved-page">
      <div className="mc-saved-heading">
        <span className="mc-eyebrow">Saved items</span>
        <div>
          <h1>Saved Wishlist</h1>
          <span>
            {saved.length} {saved.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        <p>{copy?.emptyWishlistText || 'Keep track of items you love and move them to your bag anytime.'}</p>
      </div>
      {saved.length ? (
        <>
          <div className="mc-saved-toolbar">
            <Link href={href(basePath, '/shop')}>
              Continue shopping <ArrowRight size={16} />
            </Link>
            <button onClick={() => clearFavorites(storeId)}>Clear all items</button>
          </div>
          <div className="mc-saved-grid">
            {saved.map((product) => (
              <WishlistLine
                key={product.id}
                product={product}
                basePath={basePath}
                onRemove={() => toggleFavorite(storeId, product.id)}
                onMove={() => {
                  const variant = product.defaultVariantId
                    ? product.variants?.find((v) => v.id === product.defaultVariantId)
                    : product.variants?.[0];
                  addCartLine(product.storeId, product.id, {
                    variantId: variant?.id,
                    color: product.presentation?.colors?.[0]?.name,
                    size: product.presentation?.sizes?.[0],
                  });
                  toggleFavorite(storeId, product.id);
                }}
              />
            ))}
          </div>
          <Link className="mc-saved-bag-link" href={href(basePath, '/cart')}>
            <ShoppingBag size={17} /> View Shopping Bag <ArrowRight size={16} />
          </Link>
        </>
      ) : (
        <div className="mc-rich-empty mc-saved-empty">
          <span>
            <Heart size={34} />
          </span>
          <h2>{copy?.emptyWishlistTitle || 'Your wishlist is empty'}</h2>
          <p>{copy?.emptyWishlistText || 'Tap the heart icon on any product to save items for later.'}</p>
          <Link className="mc-button mc-button-dark" href={href(basePath, '/shop')}>
            Explore Catalog <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </main>
  );
}

export function NewsletterForm() {
  return (
    <div className="mc-newsletter-form">
      <label htmlFor="mc-newsletter-email">Email address</label>
      <div>
        <input id="mc-newsletter-email" type="email" placeholder="Enter your email address..." disabled aria-describedby="mc-newsletter-note" />
        <button disabled>
          Join the list <ArrowRight size={15} />
        </button>
      </div>
      <p id="mc-newsletter-note">Newsletter signup will be available when connected to the merchant’s mailing service.</p>
    </div>
  );
}
