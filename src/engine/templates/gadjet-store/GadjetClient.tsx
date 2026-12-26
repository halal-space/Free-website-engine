'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  List,
  Menu,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Truck,
  User,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type { Collection, Merchant, Product, ProductVariant, StorefrontCopy } from '../../types';
import { formatMinorAmount } from '../../money';
import {
  buildSellerWhatsAppProductUrl,
  buildVariantOptionsLabel,
  findVariantByOptions,
  formatVariantShortLabel,
  getAlternativeInStockVariants,
  getSelectedOptionsForVariant,
  getVariantEffectivePriceMinor,
  isProductVariantOrderable,isVariantLocallyAvailable,isVariantOrderable,variantAvailabilityLabel,
  resolveDefaultVariant as sharedResolveDefaultVariant,
  resolveRequestedVariant,
} from '../../product-variants';
import { sortCatalogItemsStable } from '../../catalog-loader';
import { useCatalogLoader } from '../../ui/use-catalog-loader';
import { StoreImage } from '../../ui/StoreImage';
import { StoreMedia } from '../../ui/shared/StoreMedia';
import { ThemeToggle } from '../../ui/shared/ThemeToggle';
import { addCartLine, readCart, writeCart, type CartLine } from '../../ui/cart-state';
import { clearFavorites, readFavorites, toggleFavorite } from '../../ui/favorites-state';
import { BagDrawer, SearchDialog, WishlistDrawer, WishlistLine } from '../../ui/StorefrontPanels';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';

function useStoredCart(storeId: string) {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const update = () => setLines(readCart(storeId));
    update();
    const onUpdate = (e: Event) => {
      if ((e as CustomEvent<string>).detail === storeId) update();
    };
    window.addEventListener('rooqx:cart-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('rooqx:cart-updated', onUpdate);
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

function useFavorites(storeId: string) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setIds(readFavorites(storeId));
    update();
    const onUpdate = (e: Event) => {
      if ((e as CustomEvent<string>).detail === storeId) update();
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

function RatingStars({ value, count }: { value: number; count?: number }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }} aria-label={`Rated ${value} out of 5`}>
        {Array.from({ length: 5 }).map((_, i) => {
          const filled = value - i >= 0.5;
          return (
            <Star
              key={i}
              size={13}
              fill="currentColor"
              strokeWidth={0}
              style={{ color: filled ? 'var(--gs-warning)' : 'var(--gs-line-strong)' }}
            />
          );
        })}
      </div>
      {typeof count === 'number' && (
        <span style={{ fontSize: 12, color: 'var(--gs-ink-muted)' }}>({count.toLocaleString('en-US')})</span>
      )}
    </div>
  );
}

function discountPercent(priceMinor: number, compareAtMinor?: number): number | null {
  if (!compareAtMinor || compareAtMinor <= priceMinor) return null;
  return Math.round(((compareAtMinor - priceMinor) / compareAtMinor) * 100);
}

function resolveDefaultVariant(product: Product): ProductVariant | undefined {
  return sharedResolveDefaultVariant(product);
}

function formatVariantLabel(variant?: ProductVariant): string | undefined {
  return variant ? formatVariantShortLabel(variant) : undefined;
}

export function GadjetHeader({
  merchant,
  collections,
  products,
  navigation,
  copy,
  basePath,
  demo = true,
  backendUrl = '',
}: {
  merchant: Merchant;
  collections: Collection[];
  products: Product[];
  navigation: { label: string; href: string }[];
  copy?: StorefrontCopy;
  basePath: string;
  demo?: boolean;
  backendUrl?: string;
}) {
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<'cart' | 'favorites' | 'search' | 'account' | null>(null);
  const [lines, setLines] = useStoredCart(merchant.id);
  const favorites = useFavorites(merchant.id);

  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanel(null);
        setMenuOpen(false);
        setCategoryOpen(false);
      }
      const target = e.target as HTMLElement | null;
      const inEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !inEditable))) {
        e.preventDefault();
        setMenuOpen(false);
        setPanel((cur) => (cur === 'search' ? null : 'search'));
      }
    };
    const onOpenBag = (e: Event) => {
      if ((e as CustomEvent<string>).detail === merchant.id) {
        setMenuOpen(false);
        setPanel('cart');
      }
    };
    const onOpenSearch = (e: Event) => {
      if ((e as CustomEvent<string>).detail === merchant.id) {
        setMenuOpen(false);
        setPanel('search');
      }
    };
    const onOpenAccount = (e: Event) => {
      if ((e as CustomEvent<string>).detail === merchant.id) {
        setMenuOpen(false);
        setPanel('account');
      }
    };

    window.addEventListener('keydown', onKey);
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

  const navLinks = navigation.filter((n) => n.href !== '/shop').slice(0, 4);

  return (
    <>
      <header className="gs-header">
        <div className="gs-container gs-header-inner">
          <div className="gs-header-left">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="gs-icon-btn gs-mobile-only"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <Link href={href(basePath, '/')} className="gs-brand" aria-label={`${merchant.name} home`}>
              {merchant.logoUrl ? (
                <img
                  src={merchant.logoUrl}
                  alt={merchant.logoText}
                  style={{ height: 28, width: 'auto', objectFit: 'contain' }}
                />
              ) : (
                <span className="gs-brand-text">{merchant.logoText}</span>
              )}
              <span className="gs-brand-dot" aria-hidden="true" />
            </Link>
          </div>

          <nav className="gs-nav" aria-label="Primary">
            <Link href={href(basePath, '/shop')} className="gs-nav-link">
              Shop
            </Link>
            {collections.length > 0 && (
              <div
                className="gs-cat-dropdown-wrap"
                onMouseEnter={() => setCategoryOpen(true)}
                onMouseLeave={() => setCategoryOpen(false)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setCategoryOpen(false);
                  }
                }}
              >
                <button
                  type="button"
                  onClick={() => setCategoryOpen((o) => !o)}
                  className="gs-nav-link"
                  aria-expanded={categoryOpen}
                  aria-haspopup="true"
                >
                  Categories <ChevronDown size={14} />
                </button>
                {categoryOpen && (
                  <div className="gs-cat-dropdown">
                    <div className="gs-cat-dropdown-card">
                      <div className="gs-cat-dropdown-grid">
                        {collections.slice(0, 8).map((c) => {
                          const itemCount =
                            c.itemCount ?? products.filter((p) => p.collectionId === c.id).length;
                          return (
                            <Link
                              key={c.id}
                              href={href(basePath, `/shop?category=${c.slug}`)}
                              className="gs-cat-dropdown-item"
                              onClick={() => setCategoryOpen(false)}
                            >
                              <span>{c.name}</span>
                              <span style={{ fontSize: 12, color: 'var(--gs-ink-muted)' }}>{itemCount}</span>
                            </Link>
                          );
                        })}
                      </div>
                      <Link
                        href={href(basePath, '/shop')}
                        className="gs-cat-dropdown-all"
                        onClick={() => setCategoryOpen(false)}
                      >
                        View all products
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}
            {navLinks.map((link) => (
              <Link key={link.href} href={href(basePath, link.href)} className="gs-nav-link">
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="gs-header-actions">
            {/* Desktop Search */}
            <button
              type="button"
              onClick={() => setPanel('search')}
              className="gs-icon-btn gs-desktop-only"
              aria-label="Search"
            >
              <Search size={19} />
            </button>
            {/* Theme Toggle (both mobile & desktop) */}
            <div className="gs-icon-btn" style={{ padding: 0 }}>
              <ThemeToggle storeId={merchant.id} className="gs-icon-btn" />
            </div>
            {/* Desktop Account */}
            <button
              type="button"
              onClick={() => setPanel('account')}
              className="gs-icon-btn gs-desktop-only"
              aria-label="Account"
            >
              <User size={19} />
            </button>
            {/* Wishlist (both mobile & desktop) */}
            <button
              type="button"
              onClick={() => setPanel('favorites')}
              className="gs-icon-btn"
              aria-label="Wishlist"
            >
              <Heart size={19} />
              {favorites.length > 0 && <span className="gs-badge-count">{favorites.length}</span>}
            </button>
            {/* Desktop Cart (mobile uses MobileBottomNav) */}
            <button
              type="button"
              onClick={() => setPanel('cart')}
              className="gs-icon-btn gs-desktop-only"
              aria-label="Open cart"
            >
              <ShoppingBag size={19} />
              {count > 0 && <span className="gs-badge-count">{count}</span>}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="gs-mobile-drawer-backdrop">
          <button
            type="button"
            className="gs-mobile-drawer-overlay"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="gs-mobile-drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="gs-mobile-drawer-head">
              <span className="gs-brand-text">{merchant.logoText}</span>
              <button type="button" className="gs-icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <nav className="gs-mobile-drawer-body" aria-label="Mobile">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Link href={href(basePath, '/shop')} className="gs-mobile-nav-link" onClick={() => setMenuOpen(false)}>
                  <span>Shop</span>
                  <ArrowRight size={16} />
                </Link>
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={href(basePath, link.href)}
                    className="gs-mobile-nav-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>{link.label}</span>
                    <ArrowRight size={16} />
                  </Link>
                ))}
              </div>
              {collections.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <p className="gs-label-caps" style={{ padding: '0 12px 8px' }}>
                    Categories
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {collections.map((c) => {
                      const itemCount = c.itemCount ?? products.filter((p) => p.collectionId === c.id).length;
                      return (
                        <Link
                          key={c.id}
                          href={href(basePath, `/shop?category=${c.slug}`)}
                          className="gs-cat-dropdown-item"
                          onClick={() => setMenuOpen(false)}
                        >
                          <span>{c.name}</span>
                          <span style={{ fontSize: 12, color: 'var(--gs-ink-muted)' }}>{itemCount}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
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
          demo={demo}
          backendUrl={backendUrl}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'account' && (
        <div className="sf-modal-layer">
          <button type="button" className="sf-overlay" aria-label="Close account panel" onClick={() => setPanel(null)} />
          <aside className="sf-drawer" role="dialog" aria-modal="true" aria-label="Customer account">
            <div className="sf-drawer-head">
              <span className="sf-drawer-brand">Your Account</span>
              <button type="button" className="sf-icon-btn" aria-label="Close account panel" onClick={() => setPanel(null)}>
                <X size={21} />
              </button>
            </div>
            <div className="sf-drawer-content">
              <p className="sf-drawer-empty">
                Customer accounts & order history will appear here once connected to the Rooqx backend.
              </p>
              <Link className="sf-button" href={href(basePath, '/track-order')} onClick={() => setPanel(null)}>
                Track an Order <ArrowRight size={16} />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function GadjetProductCard({
  product,
  collection,
  basePath,
  rank,
  eager = false,
  onNavigate,
}: {
  product: Product;
  collection?: Collection;
  basePath: string;
  rank?: number;
  eager?: boolean;
  onNavigate?: () => void;
}) {
  const favorites = useFavorites(product.storeId);
  const inWishlist = favorites.includes(product.id);
  const defaultVariant = resolveDefaultVariant(product);
  const displayPrice = defaultVariant ? getVariantEffectivePriceMinor(defaultVariant) : product.priceMinor;
  const compareAt = defaultVariant?.compareAtPriceMinor ?? product.presentation?.compareAtPriceMinor;
  const discount = discountPercent(displayPrice, compareAt);
  const soldOut=!product.available||(defaultVariant?!isVariantOrderable(defaultVariant):false);
  const backorder=defaultVariant?.availability==='available_to_order';

  const badge = soldOut
    ? { text: 'Sold out', cls: 'gs-badge-danger' }
    : discount !== null
      ? { text: `-${discount}%`, cls: 'gs-badge-success' }
      : product.presentation?.newArrival
        ? { text: 'New', cls: 'gs-badge-accent' }
        : product.featured
          ? { text: 'Best Seller', cls: 'gs-badge-ink' }
          : null;

  const productUrl = href(
    basePath,
    defaultVariant?.id
      ? `/products/${product.slug}?variant=${encodeURIComponent(defaultVariant.id)}`
      : `/products/${product.slug}`,
  );

  function quickAdd() {
    if (soldOut) return;
    addCartLine(product.storeId, product.id, {
      variantId: defaultVariant?.id,
      optionsLabel: formatVariantLabel(defaultVariant),
      color: product.presentation?.colors?.[0]?.name,
      size: product.presentation?.sizes?.[0],
    });
    window.dispatchEvent(new CustomEvent('rooqx:open-bag', { detail: product.storeId }));
  }

  return (
    <article className="gs-card" data-product-id={product.id}>
      <div className="gs-card-media">
        <Link href={productUrl} aria-label={product.name} className="gs-card-media-link" onClick={onNavigate}>
          <StoreImage
            src={defaultVariant?.imageUrl || product.image}
            alt={product.name}
            fill
            priority={eager}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            style={{ objectFit: 'cover' }}
          />
        </Link>

        {badge && <span className={`gs-card-badge ${badge.cls}`}>{badge.text}</span>}

        <button
          type="button"
          onClick={() => toggleFavorite(product.storeId, product.id)}
          aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={inWishlist}
          className={`gs-card-wish ${inWishlist ? 'is-active' : ''}`}
        >
          <Heart size={16} fill={inWishlist ? 'currentColor' : 'none'} />
        </button>

        {!soldOut && (
          <button
            type="button"
            onClick={quickAdd}
            aria-label={`Add ${product.name} to cart`}
            className="gs-card-quick-add"
          >
            <Plus size={15} />
            Add to cart
          </button>
        )}
      </div>

      <div className="gs-card-body">
        <div className="gs-card-meta">
          <p className="gs-label-caps" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {rank !== undefined && (
              <span className="gs-tabular" style={{ fontWeight: 600, color: 'var(--gs-ink)' }}>
                {String(rank + 1).padStart(2, '0')} ·
              </span>
            )}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {collection?.name || product.productType || 'Collection'}
            </span>
          </p>
          {typeof product.presentation?.rating === 'number' && (
            <RatingStars value={product.presentation.rating} count={product.presentation.reviewCount} />
          )}
        </div>

        <Link href={productUrl} title={product.name} className="gs-link-underline gs-card-title" onClick={onNavigate}>
          {product.name}
        </Link>

        <p className="gs-card-sub">{product.presentation?.subtitle || product.description}</p>

        <div className="gs-card-price-row">
          <span className="gs-card-price gs-tabular">{formatMinorAmount(displayPrice, product.currency)}</span>
          {compareAt && compareAt > displayPrice && (
            <span className="gs-card-compare gs-tabular">{formatMinorAmount(compareAt, product.currency)}</span>
          )}
          {backorder&&defaultVariant&&<span className="gs-card-sub">{variantAvailabilityLabel(defaultVariant,!soldOut)}</span>}
        </div>
      </div>
    </article>
  );
}

export function GadjetHorizontalRail({
  products,
  collections,
  basePath,
}: {
  products: Product[];
  collections: Collection[];
  basePath: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const update = () => {
    const el = scroller.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <div style={{ position: 'relative' }}>
      <div ref={scroller} onScroll={update} className="gs-no-scrollbar gs-container gs-rail">
        {products.map((p) => (
          <div key={p.id} className="gs-rail-item">
            <GadjetProductCard
              product={p}
              collection={collections.find((c) => c.id === p.collectionId)}
              basePath={basePath}
            />
          </div>
        ))}
      </div>
      <div className="gs-container gs-rail-controls">
        <button type="button" onClick={() => scrollBy(-1)} disabled={!canLeft} aria-label="Scroll left" className="gs-circle-btn">
          <ChevronLeft size={16} />
        </button>
        <button type="button" onClick={() => scrollBy(1)} disabled={!canRight} aria-label="Scroll right" className="gs-circle-btn">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export function GadjetProductGallery({
  product,
  motion,
  initialVariantId,
}: {
  product: Product;
  motion?: 'full' | 'subtle' | 'none';
  initialVariantId?: string;
}) {
  const mediaImages = useMemo(() => {
    const selection = resolveRequestedVariant(product, initialVariantId);
    const variantImg = selection.status === 'selected' ? selection.variant.imageUrl : undefined;
    const all = [variantImg, product.image, ...(product.images || [])].filter(
      (img): img is string => Boolean(img),
    );
    return [...new Set(all)];
  }, [product, initialVariantId]);

  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const go = (dir: 1 | -1) => {
    if (!mediaImages.length) return;
    setActive((i) => (i + dir + mediaImages.length) % mediaImages.length);
  };

  return (
    <div className="gs-gallery-wrap">
      {mediaImages.length > 1 && (
        <div className="gs-gallery-thumbs">
          {mediaImages.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              aria-current={active === i}
              className={`gs-gallery-thumb ${active === i ? 'is-active' : ''}`}
            >
              <StoreImage src={src} alt="" width={160} height={160} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}

      <div className="gs-gallery-main">
        {!(active === 0 && product.videoUrl) && (
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Close zoomed view' : 'Zoom image'}
            style={{
              position: 'absolute',
              right: 16,
              top: 16,
              zIndex: 10,
              width: 40,
              height: 40,
              borderRadius: 9999,
              border: 0,
              background: 'color-mix(in srgb, var(--gs-surface) 90%, transparent)',
              color: 'var(--gs-ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
            }}
          >
            <ZoomIn size={16} />
          </button>
        )}

        <div
          style={{
            width: '100%',
            height: '100%',
            transition: 'transform 260ms var(--gs-ease-out)',
            transform: zoomed ? 'scale(1.12)' : 'scale(1)',
            cursor: zoomed ? 'zoom-out' : 'zoom-in',
          }}
          onClick={() => !(active === 0 && product.videoUrl) && setZoomed((z) => !z)}
        >
          <StoreMedia
            image={mediaImages[active] || product.image}
            videoUrl={active === 0 ? product.videoUrl : undefined}
            alt={product.name}
            motion={motion}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            style={{ objectFit: 'cover' }}
          />
        </div>

        {mediaImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous image"
              style={{
                position: 'absolute',
                left: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 40,
                height: 40,
                borderRadius: 9999,
                border: 0,
                background: 'color-mix(in srgb, var(--gs-surface) 90%, transparent)',
                color: 'var(--gs-ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next image"
              style={{
                position: 'absolute',
                right: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 40,
                height: 40,
                borderRadius: 9999,
                border: 0,
                background: 'color-mix(in srgb, var(--gs-surface) 90%, transparent)',
                color: 'var(--gs-ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function GadjetBuyBox({
  product,
  merchant,
  collection,
  basePath,
  initialVariantId,
}: {
  product: Product;
  merchant: Merchant;
  collection?: Collection;
  basePath: string;
  initialVariantId?: string;
}) {
  const router = useRouter();
  const options = product.options || [];
  const variants = product.variants || [];
  const initialSelection = useMemo(
    () => resolveRequestedVariant(product, initialVariantId),
    [product, initialVariantId],
  );
  const [invalidVariantId, setInvalidVariantId] = useState<string | null>(
    initialSelection.status === 'invalid' ? initialSelection.requestedVariantId : null,
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    if (initialSelection.status === 'selected') {
      return getSelectedOptionsForVariant(product, initialSelection.variant, false);
    }
    if (initialSelection.status === 'invalid') {
      return {};
    }
    if (initialSelection.status === 'unselected') {
      return getSelectedOptionsForVariant(product, initialSelection.defaultVariant, true);
    }
    return {};
  });
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const favorites = useFavorites(product.storeId);
  const inWishlist = favorites.includes(product.id);

  const activeVariant = useMemo(() => {
    if (invalidVariantId) return undefined;
    if (!variants.length) return undefined;
    if (options.length > 0) return findVariantByOptions(product, selectedOptions);
    if (initialSelection.status === 'selected') return initialSelection.variant;
    if (initialSelection.status === 'unselected') return initialSelection.defaultVariant;
    return undefined;
  }, [invalidVariantId, variants.length, options.length, product, selectedOptions, initialSelection]);

  const syncVariantUrl = (variantId?: string | null) => {
    if (typeof window === 'undefined') return;
    const target = variantId
      ? href(basePath, `/products/${product.slug}?variant=${encodeURIComponent(variantId)}`)
      : href(basePath, `/products/${product.slug}`);
    window.history.replaceState(null, '', target);
  };

  const isInvalidSelection = Boolean(invalidVariantId);
  const displayPrice = activeVariant ? getVariantEffectivePriceMinor(activeVariant) : product.priceMinor;
  const compareAt = activeVariant?.compareAtPriceMinor ?? product.presentation?.compareAtPriceMinor;
  const discount = discountPercent(displayPrice, compareAt);
  const inStock =
    !isInvalidSelection &&
    (!variants.length || Boolean(activeVariant)) &&
    isProductVariantOrderable(product, activeVariant);
  const soldOut=!inStock;
  const alternativeVariants = useMemo(
    () => (soldOut ? getAlternativeInStockVariants(product, activeVariant?.id) : []),
    [soldOut, product, activeVariant?.id],
  );

  const optionsLabel = useMemo(
    () => buildVariantOptionsLabel(options, selectedOptions, activeVariant),
    [options, selectedOptions, activeVariant],
  );

  const whatsappUrl = useMemo(() => {
    if (!soldOut || !merchant.phone) return null;
    return buildSellerWhatsAppProductUrl(merchant, product, {
      variant: activeVariant,
      variantLabel: activeVariant ? optionsLabel : undefined,
      reason: isInvalidSelection ? 'invalid_variant' : 'sold_out',
    });
  }, [soldOut, merchant, product, activeVariant, optionsLabel, isInvalidSelection]);

  function handleOptionChange(optName: string, value: string) {
    setInvalidVariantId(null);
    const next = { ...selectedOptions, [optName]: value };
    setSelectedOptions(next);
    const matched = findVariantByOptions(product, next);
    if (matched) syncVariantUrl(matched.id);
  }

  function handleSelectAlternative(variant: ProductVariant) {
    setInvalidVariantId(null);
    const nextOptions = getSelectedOptionsForVariant(product, variant, false);
    setSelectedOptions(nextOptions);
    syncVariantUrl(variant.id);
  }

  function handleAdd(buyNow = false) {
    if (soldOut) return;
    if (variants.length > 0 && !activeVariant) return;
    addCartLine(
      product.storeId,
      product.id,
      {
        variantId: activeVariant?.id,
        optionsLabel,
      },
      qty,
    );
    if (buyNow) {
      router.push(href(basePath, '/checkout'));
      return;
    }
    window.dispatchEvent(new CustomEvent('rooqx:open-bag', { detail: product.storeId }));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div data-testid="product-detail" data-product-id={product.id} data-variant-id={activeVariant?.id || ''} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <p className="gs-label-caps">{collection?.name || product.productType || merchant.name}</p>
          {discount !== null && <span className="gs-card-badge gs-badge-success" style={{ position: 'static' }}>-{discount}%</span>}
        </div>
        <h1 style={{ marginTop: 8, fontSize: 'clamp(1.875rem, 3vw, 2.25rem)', fontWeight: 600, color: 'var(--gs-ink)' }}>
          {product.name}
        </h1>
        {(product.presentation?.subtitle || product.description) && (
          <p style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, color: 'var(--gs-ink-muted)' }}>
            {product.presentation?.subtitle || product.description}
          </p>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 }}>
          <span data-testid="selected-variant-price" data-price-minor={displayPrice} className="gs-tabular" style={{ fontSize: 30, fontWeight: 600, color: 'var(--gs-ink)' }}>
            {formatMinorAmount(displayPrice, product.currency || merchant.currency)}
          </span>
          {compareAt && compareAt > displayPrice && (
            <span className="gs-tabular" style={{ fontSize: 16, color: 'var(--gs-ink-muted)', textDecoration: 'line-through' }}>
              {formatMinorAmount(compareAt, product.currency || merchant.currency)}
            </span>
          )}
        </div>
        {typeof product.presentation?.rating === 'number' && (
          <RatingStars value={product.presentation.rating} count={product.presentation.reviewCount} />
        )}
      </div>

      <p
        role={isInvalidSelection ? 'alert' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 14,
          fontWeight: 500,
          color: soldOut ? 'var(--gs-danger)' : 'var(--gs-success)',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            background: 'currentColor',
            opacity: soldOut ? 0.6 : 1,
          }}
        />
        {isInvalidSelection
          ? 'The selected option is no longer available. Please choose an available option below.'
          : variantAvailabilityLabel(activeVariant,!soldOut)}
      </p>

      {soldOut && alternativeVariants.length > 0 && (
        <div>
          <p className="gs-label-caps" style={{ marginBottom: 10 }}>Available options</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {alternativeVariants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => handleSelectAlternative(variant)}
                className="gs-option-pill"
              >
                {formatVariantShortLabel(variant)} · {formatMinorAmount(getVariantEffectivePriceMinor(variant), product.currency || merchant.currency)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ height: 1, width: '100%', background: 'var(--gs-line)' }} />

      {options.map((opt) => {
        const hasSwatches = opt.values.some((v) => Boolean(v.swatchHex));
        const currentVal = selectedOptions[opt.name] || '';
        return (
          <fieldset key={opt.id} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span className="gs-label-caps">{opt.name}</span>
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--gs-ink)' }}>{currentVal}</span>
            </legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: hasSwatches ? 12 : 8 }}>
              {opt.values.map((val) => {
                const selected = currentVal === val.value;
                if (hasSwatches && val.swatchHex) {
                  return (
                    <button
                      key={val.id}
                      type="button"
                      onClick={() => handleOptionChange(opt.name, val.value)}
                      aria-label={`${opt.name}: ${val.value}`}
                      aria-pressed={selected}
                      title={val.value}
                      className={`gs-swatch-btn ${selected ? 'is-selected' : ''}`}
                      style={{ backgroundColor: val.swatchHex }}
                    />
                  );
                }
                return (
                  <button
                    key={val.id}
                    type="button"
                    onClick={() => handleOptionChange(opt.name, val.value)}
                    aria-pressed={selected}
                    className={`gs-option-pill ${selected ? 'is-selected' : ''}`}
                  >
                    {val.value}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <div className="gs-qty-box">
            <button
              type="button"
              className="gs-qty-btn"
              aria-label="Decrease quantity"
              disabled={soldOut || qty <= 1}
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              <Minus size={15} />
            </button>
            <span className="gs-tabular" style={{ fontSize: 14, fontWeight: 600 }}>
              {qty}
            </span>
            <button
              type="button"
              className="gs-qty-btn"
              aria-label="Increase quantity"
              disabled={soldOut}
              onClick={() => setQty((q) => Math.min(99, q + 1))}
            >
              <Plus size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleAdd(false)}
            disabled={soldOut}
            className="gs-btn gs-btn-primary gs-btn-lg"
            style={{ flex: 1, minWidth: 150 }}
          >
            {isInvalidSelection ? 'Choose an option' : soldOut ? 'Sold out' : added ? 'Added to cart' : 'Add to cart'}
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(product.storeId, product.id)}
            aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={inWishlist}
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--gs-radius-btn)',
              border: `1px solid ${inWishlist ? 'color-mix(in srgb, var(--gs-danger) 30%, transparent)' : 'var(--gs-line)'}`,
              background: inWishlist ? 'color-mix(in srgb, var(--gs-danger) 10%, transparent)' : 'transparent',
              color: inWishlist ? 'var(--gs-danger)' : 'var(--gs-ink-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Heart size={19} fill={inWishlist ? 'currentColor' : 'none'} />
          </button>
        </div>

        {!soldOut && (
          <button
            type="button"
            onClick={() => handleAdd(true)}
            className="gs-btn gs-btn-outline gs-btn-lg"
            style={{ width: '100%' }}
          >
            <Zap size={16} />
            Buy now
          </button>
        )}

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gs-btn gs-btn-outline gs-btn-lg"
            style={{ width: '100%', textDecoration: 'none' }}
          >
            Contact seller on WhatsApp <ArrowRight size={16} />
          </a>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--gs-line)', paddingTop: 20, fontSize: 14 }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--gs-ink-soft)' }}>
          <Truck size={16} style={{ color: 'var(--gs-accent)', flexShrink: 0 }} />
          Fast insured shipping available at checkout
        </p>
        <p style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--gs-ink-soft)' }}>
          <RefreshCw size={16} style={{ color: 'var(--gs-accent)', flexShrink: 0 }} />
          Easy returns &amp; order tracking
        </p>
        <p style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--gs-ink-soft)' }}>
          <ShieldCheck size={16} style={{ color: 'var(--gs-accent)', flexShrink: 0 }} />
          Backed by {merchant.name} Care
        </p>
      </div>
    </div>
  );
}

export function GadjetProductTabs({ product }: { product: Product }) {
  const highlights = product.details?.highlights?.length
    ? product.details.highlights
    : product.presentation?.features || [];
  const attributes = product.details?.attributes || [];
  const sections = product.details?.sections || [];
  const faqs = product.details?.faqs || [];
  const reviews = product.presentation?.reviews || [];

  const hasOverview = Boolean(product.description || highlights.length || sections.length || attributes.length);
  const hasSpecs = attributes.length > 0 || sections.some((s) => Boolean(s.table));
  const hasReviews = reviews.length > 0;
  const hasFaq = faqs.length > 0;

  const tabs = [
    hasOverview && { id: 'overview', label: 'Overview' },
    hasSpecs && { id: 'specs', label: 'Specifications' },
    hasReviews && { id: 'reviews', label: `Reviews (${reviews.length})` },
    hasFaq && { id: 'faq', label: 'FAQ' },
  ].filter(Boolean) as { id: 'overview' | 'specs' | 'reviews' | 'faq'; label: string }[];

  const [activeTab, setActiveTab] = useState<'overview' | 'specs' | 'reviews' | 'faq'>(tabs[0]?.id || 'overview');
  const [expandedFaq, setExpandedFaq] = useState<Record<number, boolean>>({});

  if (!tabs.length) return null;

  return (
    <div style={{ marginTop: 64 }}>
      <div className="gs-tabs-list" role="tablist" aria-label="Product details">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`gs-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && hasOverview && (
        <div style={{ paddingTop: 32, display: 'grid', gap: 40, gridTemplateColumns: attributes.length ? 'minmax(0, 1fr) min(320px, 100%)' : '1fr' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
            {product.description && (
              <section>
                <h2 className="gs-label-caps" style={{ marginBottom: 14 }}>Story</h2>
                <p style={{ maxWidth: '42rem', fontSize: 15, lineHeight: 1.75, color: 'var(--gs-ink-soft)' }}>
                  {product.description}
                </p>
              </section>
            )}

            {highlights.length > 0 && (
              <section>
                <h2 className="gs-label-caps" style={{ marginBottom: 14 }}>Key highlights</h2>
                <ul style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', listStyle: 'none', padding: 0, margin: 0 }}>
                  {highlights.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14, color: 'var(--gs-ink-soft)' }}>
                      <Check size={16} style={{ color: 'var(--gs-accent)', flexShrink: 0, marginTop: 2 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {sections.map((sec, idx) => (
              <section key={`${sec.title}-${idx}`}>
                <h2 className="gs-label-caps" style={{ marginBottom: 12 }}>{sec.title}</h2>
                {sec.body && (
                  <p style={{ maxWidth: '42rem', fontSize: 15, lineHeight: 1.7, color: 'var(--gs-ink-soft)' }}>
                    {sec.body}
                  </p>
                )}
                {sec.items && sec.items.length > 0 && (
                  <ul style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
                    {sec.items.map((item) => (
                      <li key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--gs-ink-soft)' }}>
                        <span style={{ width: 4, height: 4, borderRadius: 9999, background: 'var(--gs-ink-muted)', flexShrink: 0 }} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {attributes.length > 0 && (
            <aside style={{ borderLeft: '1px solid var(--gs-line)', paddingLeft: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="gs-label-caps">Quick specs</p>
              {attributes.slice(0, 6).map((attr) => (
                <div key={attr.key} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, fontSize: 14 }}>
                  <span style={{ color: 'var(--gs-ink-muted)' }}>{attr.label}</span>
                  <span style={{ textAlign: 'right', fontWeight: 500, color: 'var(--gs-ink)' }}>{attr.value}</span>
                </div>
              ))}
            </aside>
          )}
        </div>
      )}

      {activeTab === 'specs' && hasSpecs && (
        <div style={{ paddingTop: 32, maxWidth: 768, display: 'flex', flexDirection: 'column', gap: 24 }}>
          {attributes.length > 0 && (
            <div style={{ overflow: 'hidden', borderRadius: 'var(--gs-radius-panel)', border: '1px solid var(--gs-line)' }}>
              {attributes.map((attr, i) => (
                <div
                  key={attr.key}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(130px, 200px) 1fr',
                    gap: 16,
                    padding: '14px 20px',
                    fontSize: 14,
                    background: i % 2 === 0 ? 'var(--gs-surface)' : 'var(--gs-surface-2)',
                  }}
                >
                  <span style={{ fontWeight: 500, color: 'var(--gs-ink)' }}>{attr.label}</span>
                  <span style={{ color: 'var(--gs-ink-soft)' }}>{attr.value}</span>
                </div>
              ))}
            </div>
          )}

          {sections
            .filter((s) => s.table)
            .map((s, idx) => (
              <div key={`${s.title}-tbl-${idx}`}>
                <h3 className="gs-label-caps" style={{ marginBottom: 12 }}>{s.title}</h3>
                <div style={{ overflowX: 'auto', borderRadius: 'var(--gs-radius-panel)', border: '1px solid var(--gs-line)' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                      <tr style={{ background: 'var(--gs-surface-2)' }}>
                        {s.table!.head.map((h) => (
                          <th key={h} style={{ textAlign: 'left', padding: '12px 16px', fontWeight: 600, color: 'var(--gs-ink)' }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.table!.rows.map((row, rIdx) => (
                        <tr key={rIdx} style={{ borderTop: '1px solid var(--gs-line)', background: 'var(--gs-surface)' }}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} style={{ padding: '12px 16px', color: 'var(--gs-ink-soft)' }}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
        </div>
      )}

      {activeTab === 'reviews' && hasReviews && (
        <div id="reviews" style={{ paddingTop: 32 }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, maxWidth: 768 }}>
            {reviews.map((r) => (
              <li key={r.id} style={{ paddingBlock: 24, borderBottom: '1px solid var(--gs-line)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 9999,
                        background: 'var(--gs-surface-2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 14,
                        fontWeight: 600,
                      }}
                    >
                      {r.author.charAt(0)}
                    </span>
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 600 }}>{r.author}</p>
                      <p style={{ fontSize: 12, color: 'var(--gs-ink-muted)' }}>{r.date}</p>
                    </div>
                  </div>
                  <RatingStars value={r.rating} />
                </div>
                {r.verified && (
                  <p style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--gs-success)' }}>
                    <Check size={14} /> Verified purchase
                  </p>
                )}
                <h3 style={{ marginTop: 8, fontSize: 15, fontWeight: 600 }}>{r.title}</h3>
                <p style={{ marginTop: 6, fontSize: 14, lineHeight: 1.65, color: 'var(--gs-ink-soft)' }}>{r.comment}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === 'faq' && hasFaq && (
        <div style={{ paddingTop: 32, maxWidth: 768 }}>
          <div style={{ borderRadius: 'var(--gs-radius-panel)', border: '1px solid var(--gs-line)', background: 'var(--gs-surface)', overflow: 'hidden' }}>
            {faqs.map((f, i) => {
              const open = Boolean(expandedFaq[i]);
              return (
                <div key={i} style={{ borderTop: i > 0 ? '1px solid var(--gs-line)' : undefined }}>
                  <button
                    type="button"
                    onClick={() => setExpandedFaq((prev) => ({ ...prev, [i]: !prev[i] }))}
                    aria-expanded={open}
                    style={{
                      display: 'flex',
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                      padding: '16px 20px',
                      border: 0,
                      background: 'transparent',
                      color: 'var(--gs-ink)',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{f.q}</span>
                    <Plus
                      size={16}
                      style={{
                        flexShrink: 0,
                        color: 'var(--gs-ink-muted)',
                        transform: open ? 'rotate(45deg)' : 'none',
                        transition: 'transform 200ms var(--gs-ease-out)',
                      }}
                    />
                  </button>
                  <div className="gs-accordion-panel" data-open={open} aria-hidden={!open}>
                    <div className="gs-accordion-inner">
                      <p style={{ padding: '0 20px 20px', fontSize: 14, lineHeight: 1.65, color: 'var(--gs-ink-soft)' }}>
                        {f.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const PAGE_SIZE = 12;

export function GadjetCatalog({
  products,
  collections,
  storeId,
  currency,
  basePath,
  demo = true,
  backendUrl = '',
  initialCategory = '',
  initialSort = 'featured',
  initialQuery = '',
  serverPageSize,
}: {
  products: Product[];
  collections: Collection[];
  storeId?: string;
  currency: string;
  basePath: string;
  demo?: boolean;
  backendUrl?: string;
  initialCategory?: string;
  initialSort?: string;
  initialQuery?: string;
  serverPageSize?: number;
}) {
  const effectiveStoreId = storeId || products[0]?.storeId || '';
  const canUseServer = Boolean(!demo && backendUrl && effectiveStoreId);

  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState(initialSort);
  const [query, setQuery] = useState(initialQuery);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string[]>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setSort(initialSort);
  }, [initialSort]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const demoPriceRange = useMemo(() => {
    if (!products.length) return { minCatalogPrice: 0, maxCatalogPrice: 0 };
    const prices = products.map((p) => p.priceMinor);
    return {
      minCatalogPrice: Math.min(...prices),
      maxCatalogPrice: Math.max(...prices),
    };
  }, [products]);

  const [maxPriceMinor, setMaxPriceMinor] = useState<number>(demoPriceRange.maxCatalogPrice);
  const [priceFilterActive, setPriceFilterActive] = useState(false);

  useEffect(() => {
    if (!priceFilterActive) {
      setMaxPriceMinor(demoPriceRange.maxCatalogPrice);
    }
  }, [demoPriceRange.maxCatalogPrice, priceFilterActive]);

  const filteredDemo = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      const col = collections.find((c) => c.id === p.collectionId);
      if (category && col?.slug !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${col?.name || ''} ${p.productType || ''}`.toLowerCase();
        if (!q.split(/\s+/).every((word) => hay.includes(word))) return false;
      }
      if (priceFilterActive && demoPriceRange.maxCatalogPrice > 0 && p.priceMinor > maxPriceMinor) return false;
      if (inStockOnly && (!p.available || (p.variants?.length ? !p.variants.some(isVariantLocallyAvailable) : false))) return false;
      if (
        onSaleOnly &&
        !Boolean(p.presentation?.compareAtPriceMinor && p.presentation.compareAtPriceMinor > p.priceMinor) &&
        !Boolean(p.variants?.some((v) => v.compareAtPriceMinor && v.compareAtPriceMinor > v.sellingPriceMinor))
      ) {
        return false;
      }
      for (const [facetKey, facetVals] of Object.entries(selectedAttrs)) {
        if (!facetVals.length) continue;
        if (facetKey.startsWith('attr:')) {
          const attrKey = facetKey.slice(5);
          if (!p.details?.attributes?.some((a) => a.key === attrKey && facetVals.includes(a.value))) return false;
        } else {
          if (!p.options?.some((o) => o.name === facetKey && o.values.some((v) => facetVals.includes(v.value)))) return false;
        }
      }
      return true;
    });

    return sortCatalogItemsStable(list, sort);
  }, [products, collections, category, query, priceFilterActive, maxPriceMinor, demoPriceRange.maxCatalogPrice, inStockOnly, onSaleOnly, selectedAttrs, sort]);

  const queryState = useMemo(
    () => ({
      storeId: effectiveStoreId,
      category,
      sort,
      search: query,
      priceMax: priceFilterActive ? maxPriceMinor : undefined,
      inStockOnly,
      onSaleOnly,
      selectedOpts: selectedAttrs,
    }),
    [effectiveStoreId, category, sort, query, priceFilterActive, maxPriceMinor, inStockOnly, onSaleOnly, selectedAttrs],
  );

  const loader = useCatalogLoader({
    queryState,
    demo: !canUseServer,
    backendUrl,
    demoFilteredItems: filteredDemo,
    demoPageSize: PAGE_SIZE,
    serverPageSize,
  });

  const { minCatalogPrice, maxCatalogPrice } = useMemo(() => {
    const serverRange = loader.facets?.priceRange;
    if (loader.isApiMode && serverRange && typeof serverRange.minMinor === 'number' && typeof serverRange.maxMinor === 'number') {
      return {
        minCatalogPrice: serverRange.minMinor,
        maxCatalogPrice: serverRange.maxMinor,
      };
    }
    return demoPriceRange;
  }, [loader.isApiMode, loader.facets?.priceRange, demoPriceRange]);

  // Extract top dynamic facets from server facets in API mode or snapshot products in demo mode
  const dynamicFacets = useMemo(() => {
    if (loader.isApiMode && loader.facets) {
      const serverOptions = (loader.facets.options || []).slice(0, 3).map((opt) => ({
        key: opt.key,
        name: opt.label || opt.key,
        values: (opt.values || []).slice(0, 10).map((v) => (typeof v === 'string' ? v : v.value)),
      }));
      const serverAttrs = (loader.facets.attributes || []).slice(0, 3).map((attr) => ({
        key: `attr:${attr.key}`,
        name: attr.label || attr.key,
        values: (attr.values || []).slice(0, 10).map((v) => (typeof v === 'string' ? v : v.value)),
      }));
      return [...serverOptions, ...serverAttrs].filter((f) => f.values.length > 0);
    }

    const optMap = new Map<string, Set<string>>();
    const attrMap = new Map<string, { label: string; values: Set<string> }>();
    for (const p of products) {
      for (const opt of p.options || []) {
        if (!optMap.has(opt.name)) optMap.set(opt.name, new Set());
        for (const v of opt.values) optMap.get(opt.name)!.add(v.value);
      }
      for (const attr of p.details?.attributes || []) {
        if (!attr.filterable) continue;
        if (!attrMap.has(attr.key)) attrMap.set(attr.key, { label: attr.label, values: new Set() });
        attrMap.get(attr.key)!.values.add(attr.value);
      }
    }
    const opts = [...optMap.entries()]
      .filter(([, vals]) => vals.size >= 2 && vals.size <= 10)
      .slice(0, 3)
      .map(([name, vals]) => ({ key: name, name, values: [...vals] }));
    const attrs = [...attrMap.entries()]
      .filter(([, d]) => d.values.size >= 2 && d.values.size <= 10)
      .slice(0, 3)
      .map(([key, d]) => ({ key: `attr:${key}`, name: d.label, values: [...d.values] }));
    return [...opts, ...attrs];
  }, [loader.isApiMode, loader.facets, products]);

  const visibleItems = loader.items;
  const hasMore = loader.hasMore;

  const activeFilterCount =
    (category ? 1 : 0) +
    (query ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (onSaleOnly ? 1 : 0) +
    (priceFilterActive && maxCatalogPrice > 0 && maxPriceMinor < maxCatalogPrice ? 1 : 0) +
    Object.values(selectedAttrs).filter((v) => v.length > 0).length;

  function clearAll() {
    setCategory('');
    setQuery('');
    setInStockOnly(false);
    setOnSaleOnly(false);
    setPriceFilterActive(false);
    setMaxPriceMinor(maxCatalogPrice);
    setSelectedAttrs({});
  }

  const filterPanel = (
    <div>
      {activeFilterCount > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span className="gs-label-caps">Filters ({activeFilterCount})</span>
          <button
            type="button"
            onClick={clearAll}
            style={{ border: 0, background: 'transparent', fontSize: 12, fontWeight: 500, color: 'var(--gs-accent)', cursor: 'pointer' }}
          >
            Clear all
          </button>
        </div>
      )}

      <div className="gs-filter-group">
        <p className="gs-label-caps" style={{ marginBottom: 12 }}>Category</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            type="button"
            onClick={() => {
              setCategory('');
            }}
            style={{
              textAlign: 'left',
              border: 0,
              background: 'transparent',
              padding: '4px 0',
              fontSize: 14,
              fontWeight: !category ? 600 : 400,
              color: !category ? 'var(--gs-ink)' : 'var(--gs-ink-soft)',
              cursor: 'pointer',
            }}
          >
            All products
          </button>
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.slug);
              }}
              style={{
                textAlign: 'left',
                border: 0,
                background: 'transparent',
                padding: '4px 0',
                fontSize: 14,
                fontWeight: category === c.slug ? 600 : 400,
                color: category === c.slug ? 'var(--gs-ink)' : 'var(--gs-ink-soft)',
                cursor: 'pointer',
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {maxCatalogPrice > minCatalogPrice && (
        <div className="gs-filter-group">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <p className="gs-label-caps">Max price</p>
            <span className="gs-tabular" style={{ fontSize: 13, fontWeight: 500 }}>
              {formatMinorAmount(maxPriceMinor, currency)}
            </span>
          </div>
          <input
            type="range"
            aria-label="Maximum price"
            min={minCatalogPrice}
            max={maxCatalogPrice}
            value={Math.min(maxCatalogPrice, Math.max(minCatalogPrice, maxPriceMinor))}
            onChange={(e) => {
              setPriceFilterActive(true);
              setMaxPriceMinor(Number(e.target.value));
            }}
            style={{ width: '100%', accentColor: 'var(--gs-accent)' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--gs-ink-muted)', marginTop: 4 }}>
            <span>{formatMinorAmount(minCatalogPrice, currency)}</span>
            <span>{formatMinorAmount(maxCatalogPrice, currency)}</span>
          </div>
        </div>
      )}

      <div className="gs-filter-group">
        <p className="gs-label-caps" style={{ marginBottom: 12 }}>Availability</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--gs-ink-soft)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
              }}
              style={{ accentColor: 'var(--gs-accent)' }}
            />
            In stock only
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--gs-ink-soft)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={onSaleOnly}
              onChange={(e) => {
                setOnSaleOnly(e.target.checked);
              }}
              style={{ accentColor: 'var(--gs-accent)' }}
            />
            On sale
          </label>
        </div>
      </div>

      {dynamicFacets.map((facet) => (
        <div key={facet.key} className="gs-filter-group">
          <p className="gs-label-caps" style={{ marginBottom: 12 }}>{facet.name}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {facet.values.map((val) => {
              const active = (selectedAttrs[facet.key] || []).includes(val);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setSelectedAttrs((prev) => {
                      const cur = prev[facet.key] || [];
                      const next = cur.includes(val) ? cur.filter((item) => item !== val) : [...cur, val];
                      return { ...prev, [facet.key]: next };
                    });
                  }}
                  className={`gs-option-pill ${active ? 'is-selected' : ''}`}
                  style={{ padding: '6px 10px', fontSize: 12 }}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      <div className="gs-shop-toolbar">
        <div className="gs-shop-search-wrap">
          <Search
            size={16}
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gs-ink-muted)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            placeholder="Search products…"
            aria-label="Search products"
            className="gs-input"
            style={{ paddingLeft: 40, paddingRight: query ? 36 : 14 }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                border: 0,
                background: 'transparent',
                color: 'var(--gs-ink-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="gs-btn gs-btn-outline gs-mobile-only"
            style={{ height: 44, paddingInline: 16, fontSize: 14 }}
          >
            <SlidersHorizontal size={16} />
            Filters
            {activeFilterCount > 0 && (
              <span
                style={{
                  minWidth: 20,
                  height: 20,
                  borderRadius: 9999,
                  background: 'var(--gs-accent)',
                  color: 'var(--gs-accent-ink)',
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingInline: 5,
                }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="gs-input"
            style={{ width: 196 }}
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            {!loader.isApiMode && <option value="rating">Top Rated</option>}
            {!loader.isApiMode && <option value="name">Name: A–Z</option>}
          </select>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              borderRadius: 'var(--gs-radius-btn)',
              border: '1px solid var(--gs-line)',
              background: 'var(--gs-surface)',
              padding: 4,
            }}
          >
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label="Grid view"
              style={{
                width: 36,
                height: 32,
                border: 0,
                borderRadius: 6,
                background: view === 'grid' ? 'var(--gs-surface-2)' : 'transparent',
                color: view === 'grid' ? 'var(--gs-ink)' : 'var(--gs-ink-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-label="List view"
              style={{
                width: 36,
                height: 32,
                border: 0,
                borderRadius: 6,
                background: view === 'list' ? 'var(--gs-surface-2)' : 'transparent',
                color: view === 'list' ? 'var(--gs-ink)' : 'var(--gs-ink-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="gs-shop-layout">
        <aside className="gs-shop-sidebar">{filterPanel}</aside>

        <div style={{ minWidth: 0, flex: 1 }}>
          <p
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              padding: 0,
              margin: -1,
              overflow: 'hidden',
              clip: 'rect(0,0,0,0)',
              whiteSpace: 'nowrap',
              border: 0,
            }}
          >
            {loader.announcement}
          </p>
          <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <p style={{ fontSize: 14, color: 'var(--gs-ink-muted)' }}>
              <span className="gs-tabular" style={{ fontWeight: 600, color: 'var(--gs-ink)' }}>
                {loader.isApiMode ? visibleItems.length : filteredDemo.length}
              </span>{' '}
              product{(loader.isApiMode ? visibleItems.length : filteredDemo.length) === 1 ? '' : 's'}
            </p>
          </div>

          {loader.loading ? (
            <div
              style={{
                borderRadius: 'var(--gs-radius-panel)',
                border: '1px solid var(--gs-line)',
                background: 'var(--gs-surface)',
                padding: '64px 24px',
                textAlign: 'center',
              }}
            >
              <p style={{ fontSize: 14, color: 'var(--gs-ink-muted)' }}>Loading products...</p>
            </div>
          ) : visibleItems.length === 0 ? (
            loader.error ? (
              <div
                role="alert"
                style={{
                  borderRadius: 'var(--gs-radius-panel)',
                  border: '1px solid var(--gs-line)',
                  background: 'var(--gs-surface)',
                  padding: '64px 24px',
                  textAlign: 'center',
                }}
              >
                <h2 style={{ fontSize: 20, fontWeight: 600 }}>Unable to load products</h2>
                <p style={{ marginTop: 8, fontSize: 14, color: 'var(--gs-ink-muted)' }}>{loader.error}</p>
                <button type="button" onClick={loader.retry} className="gs-btn gs-btn-primary gs-btn-md" style={{ marginTop: 20 }}>
                  Retry
                </button>
              </div>
            ) : (
              <div
                style={{
                  borderRadius: 'var(--gs-radius-panel)',
                  border: '1px solid var(--gs-line)',
                  background: 'var(--gs-surface)',
                  padding: '64px 24px',
                  textAlign: 'center',
                }}
              >
                <Search size={28} style={{ color: 'var(--gs-ink-muted)', marginInline: 'auto', marginBottom: 12 }} />
                <h2 style={{ fontSize: 20, fontWeight: 600 }}>No products match your filters</h2>
                <p style={{ marginTop: 8, fontSize: 14, color: 'var(--gs-ink-muted)' }}>
                  Try removing a filter or two to see the full collection.
                </p>
                <button type="button" onClick={clearAll} className="gs-btn gs-btn-primary gs-btn-md" style={{ marginTop: 20 }}>
                  Clear all filters
                </button>
              </div>
            )
          ) : view === 'list' ? (
            <div data-testid="catalog-products">
              {visibleItems.map((p) => {
                const col = collections.find((c) => c.id === p.collectionId);
                return (
                  <article key={p.id} className="gs-list-row" data-product-id={p.id}>
                    <Link
                      href={href(basePath, `/products/${p.slug}`)}
                      onClick={loader.recordProductNavigation}
                      style={{
                        position: 'relative',
                        display: 'block',
                        overflow: 'hidden',
                        borderRadius: 'var(--gs-radius-card)',
                        background: 'var(--gs-surface-2)',
                        aspectRatio: '5 / 4',
                      }}
                    >
                      <StoreImage src={p.image} alt={p.name} fill sizes="200px" style={{ objectFit: 'cover' }} />
                    </Link>
                    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <p className="gs-label-caps">{col?.name || p.productType || 'Collection'}</p>
                      <h3 style={{ marginTop: 4, fontSize: 20, fontWeight: 600 }}>
                        <Link
                          href={href(basePath, `/products/${p.slug}`)}
                          onClick={loader.recordProductNavigation}
                          style={{ textDecoration: 'none', color: 'var(--gs-ink)' }}
                        >
                          {p.name}
                        </Link>
                      </h3>
                      <p style={{ marginTop: 6, fontSize: 14, lineHeight: 1.6, color: 'var(--gs-ink-muted)' }}>
                        {p.presentation?.subtitle || p.description}
                      </p>
                      <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span className="gs-tabular" style={{ fontWeight: 600 }}>
                          {formatMinorAmount(p.priceMinor, p.currency || currency)}
                        </span>
                        {typeof p.presentation?.rating === 'number' && (
                          <RatingStars value={p.presentation.rating} count={p.presentation.reviewCount} />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="gs-grid" data-testid="catalog-products">
              {visibleItems.map((p, i) => (
                <GadjetProductCard
                  key={p.id}
                  product={p}
                  collection={collections.find((c) => c.id === p.collectionId)}
                  basePath={basePath}
                  eager={i < 4}
                  onNavigate={loader.recordProductNavigation}
                />
              ))}
            </div>
          )}

          {loader.error && visibleItems.length > 0 && (
            <div role="alert" style={{ marginTop: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <p style={{ fontSize: 14, color: 'var(--gs-danger)' }}>{loader.error}</p>
              <button type="button" onClick={loader.retry} className="gs-btn gs-btn-outline gs-btn-md">
                Retry
              </button>
            </div>
          )}

          {hasMore && !loader.error && (
            <div ref={loader.sentinelRef} style={{ marginTop: 40, display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={loader.loadMore}
                disabled={loader.loadingMore}
                className="gs-btn gs-btn-outline gs-btn-md"
              >
                {loader.loadingMore
                  ? 'Loading...'
                  : loader.isApiMode
                    ? 'Load more'
                    : `Load more (${filteredDemo.length - visibleItems.length} remaining)`}
              </button>
            </div>
          )}
        </div>
      </div>

      {drawerOpen && (
        <div className="gs-mobile-drawer-backdrop">
          <button
            type="button"
            className="gs-mobile-drawer-overlay"
            aria-label="Close filters"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="gs-mobile-drawer-panel" role="dialog" aria-modal="true" aria-label="Product filters">
            <div className="gs-mobile-drawer-head">
              <span className="gs-brand-text" style={{ fontSize: 16 }}>Filters</span>
              <button type="button" className="gs-icon-btn" aria-label="Close filters" onClick={() => setDrawerOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="gs-mobile-drawer-body">{filterPanel}</div>
          </aside>
        </div>
      )}
    </div>
  );
}

export function GadjetFavoritesPage({
  storeId,
  products,
  currency,
  basePath,
}: {
  storeId: string;
  products: Product[];
  currency: string;
  basePath: string;
}) {
  const ids = useFavorites(storeId);
  const saved = ids
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <main className="gs-container" style={{ paddingBlock: 56 }}>
      <div style={{ marginBottom: 32 }}>
        <p className="gs-label-caps">Saved items</p>
        <h1 style={{ marginTop: 8, fontSize: 'clamp(2rem, 3.5vw, 2.75rem)', fontWeight: 600 }}>
          Wishlist ({saved.length})
        </h1>
      </div>

      {saved.length ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <Link href={href(basePath, '/shop')} className="gs-section-link">
              Continue shopping <ArrowRight size={15} />
            </Link>
            <button
              type="button"
              onClick={() => clearFavorites(storeId)}
              style={{ border: 0, background: 'transparent', fontSize: 13, color: 'var(--gs-ink-muted)', cursor: 'pointer' }}
            >
              Clear all
            </button>
          </div>
          <div className="sf-saved-grid">
            {saved.map((product) => (
              <WishlistLine
                key={product.id}
                product={product}
                basePath={basePath}
                currency={currency}
                onRemove={() => toggleFavorite(storeId, product.id)}
                onMove={() => {
                  const v = resolveDefaultVariant(product);
                  addCartLine(storeId, product.id, {
                    variantId: v?.id,
                    optionsLabel: formatVariantLabel(v),
                  });
                  toggleFavorite(storeId, product.id);
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <div
          style={{
            borderRadius: 'var(--gs-radius-panel)',
            border: '1px solid var(--gs-line)',
            background: 'var(--gs-surface)',
            padding: '64px 24px',
            textAlign: 'center',
          }}
        >
          <Heart size={32} style={{ color: 'var(--gs-ink-muted)', marginInline: 'auto', marginBottom: 14 }} />
          <h2 style={{ fontSize: 22, fontWeight: 600 }}>Your wishlist is empty</h2>
          <p style={{ marginTop: 8, fontSize: 14, color: 'var(--gs-ink-muted)' }}>
            Save products you love to revisit them anytime.
          </p>
          <Link href={href(basePath, '/shop')} className="gs-btn gs-btn-primary gs-btn-md" style={{ marginTop: 24 }}>
            Explore collection <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </main>
  );
}

export function GadjetNewsletterForm() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail('');
  }

  if (submitted) {
    return (
      <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--gs-success)' }}>
        You are on the list. Watch your inbox for early access.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxWidth: 420 }}>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your email"
        aria-label="Email address"
        className="gs-input"
        style={{ flex: 1, minWidth: 200 }}
      />
      <button type="submit" className="gs-btn gs-btn-primary gs-btn-md" style={{ height: 44 }}>
        Subscribe
      </button>
    </form>
  );
}

export function GadjetContactForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div
        style={{
          marginTop: 32,
          borderRadius: 'var(--gs-radius-panel)',
          border: '1px solid color-mix(in srgb, var(--gs-success) 30%, transparent)',
          background: 'color-mix(in srgb, var(--gs-success) 10%, transparent)',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <p style={{ fontFamily: 'var(--gs-font-display)', fontSize: 18, fontWeight: 600, color: 'var(--gs-success)' }}>
          Message sent
        </p>
        <p style={{ marginTop: 4, fontSize: 14, color: 'var(--gs-ink-soft)' }}>
          Thanks for reaching out — we will be in touch within one business day.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
      style={{ marginTop: 32, display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
    >
      <label style={{ display: 'block' }}>
        <span style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 500, color: 'var(--gs-ink-soft)' }}>
          Full name
        </span>
        <input required placeholder="Jane Doe" className="gs-input" />
      </label>
      <label style={{ display: 'block' }}>
        <span style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 500, color: 'var(--gs-ink-soft)' }}>
          Email address
        </span>
        <input required type="email" placeholder="you@example.com" className="gs-input" />
      </label>
      <label style={{ display: 'block', gridColumn: '1 / -1' }}>
        <span style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 500, color: 'var(--gs-ink-soft)' }}>
          Subject
        </span>
        <select className="gs-input">
          <option>Order inquiry</option>
          <option>Product question</option>
          <option>Returns &amp; warranty</option>
          <option>Something else</option>
        </select>
      </label>
      <label style={{ display: 'block', gridColumn: '1 / -1' }}>
        <span style={{ display: 'block', marginBottom: 6, fontSize: 12, fontWeight: 500, color: 'var(--gs-ink-soft)' }}>
          Message
        </span>
        <textarea
          required
          rows={5}
          placeholder="Tell us how we can help…"
          className="gs-input"
          style={{ height: 'auto', paddingBlock: 12, resize: 'vertical' }}
        />
      </label>
      <div style={{ gridColumn: '1 / -1' }}>
        <button type="submit" className="gs-btn gs-btn-primary gs-btn-lg">
          Send message
        </button>
      </div>
    </form>
  );
}
