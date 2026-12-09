'use client';

import Link from 'next/link';
import { Grid, Home, Search, ShoppingBag, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Collection, PageKind, Product } from '../../types';
import { readCart } from '../cart-state';

const href = (base: string, path: string) => `${base}${path === '/' ? '' : path}` || '/';

export function MobileBottomNav({
  storeId,
  basePath,
  routeKind,
  collections,
  products,
}: {
  storeId: string;
  basePath: string;
  routeKind: PageKind;
  collections: Collection[];
  products: Product[];
}) {
  const [cartCount, setCartCount] = useState(0);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const updateCount = () => {
      const lines = readCart(storeId);
      const count = lines.reduce(
        (sum, line) => sum + (products.some((p) => p.id === line.productId) ? line.quantity : 0),
        0,
      );
      setCartCount(count);
    };
    updateCount();
    const onCartUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storeId) updateCount();
    };
    window.addEventListener('rooqx:cart-updated', onCartUpdate);
    window.addEventListener('storage', updateCount);
    return () => {
      window.removeEventListener('rooqx:cart-updated', onCartUpdate);
      window.removeEventListener('storage', updateCount);
    };
  }, [storeId, products]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const activeTag = document.activeElement?.tagName;
      const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      const heightRatio = vv.height / window.innerHeight;
      setKeyboardOpen(isInputFocused && heightRatio < 0.78);
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  if (routeKind === 'checkout' || keyboardOpen) return null;

  return (
    <>
      <nav className="sf-bottom-nav" aria-label="Mobile navigation">
        <Link
          href={href(basePath, '/')}
          className={`sf-bottom-nav-item ${routeKind === 'home' ? 'is-active' : ''}`}
        >
          <Home size={20} />
          <span>Home</span>
        </Link>

        <button
          type="button"
          className={`sf-bottom-nav-item ${categoriesOpen || routeKind === 'collection' ? 'is-active' : ''}`}
          onClick={() => setCategoriesOpen(true)}
        >
          <Grid size={20} />
          <span>Categories</span>
        </button>

        <button
          type="button"
          className={`sf-bottom-nav-item ${routeKind === 'search' ? 'is-active' : ''}`}
          onClick={() => window.dispatchEvent(new CustomEvent('rooqx:open-search', { detail: storeId }))}
        >
          <Search size={20} />
          <span>Search</span>
        </button>

        <button
          type="button"
          className={`sf-bottom-nav-item ${routeKind === 'cart' ? 'is-active' : ''}`}
          onClick={() => window.dispatchEvent(new CustomEvent('rooqx:open-bag', { detail: storeId }))}
        >
          <span className="sf-bottom-nav-icon-wrap">
            <ShoppingBag size={20} />
            {cartCount > 0 && (
              <span className="sf-bottom-nav-badge" aria-label={`${cartCount} items in cart`}>
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </span>
          <span>Cart</span>
        </button>

        <button
          type="button"
          className="sf-bottom-nav-item"
          onClick={() => window.dispatchEvent(new CustomEvent('rooqx:open-account', { detail: storeId }))}
        >
          <User size={20} />
          <span>Account</span>
        </button>
      </nav>

      {categoriesOpen && (
        <div className="sf-modal-layer">
          <button
            type="button"
            className="sf-overlay"
            aria-label="Close categories"
            onClick={() => setCategoriesOpen(false)}
          />
          <aside className="sf-cat-sheet" role="dialog" aria-modal="true" aria-label="Categories">
            <div className="sf-drawer-head">
              <span className="sf-drawer-brand">Categories</span>
              <button
                type="button"
                className="sf-icon-btn"
                aria-label="Close categories"
                onClick={() => setCategoriesOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="sf-cat-sheet-list">
              <Link
                href={href(basePath, '/shop')}
                onClick={() => setCategoriesOpen(false)}
              >
                All Products
              </Link>
              {collections.map((collection) => (
                <Link
                  key={collection.id}
                  href={href(basePath, `/shop?category=${collection.slug}`)}
                  onClick={() => setCategoriesOpen(false)}
                >
                  <span>{collection.name}</span>
                  {typeof collection.itemCount === 'number' && (
                    <small>{collection.itemCount}</small>
                  )}
                </Link>
              ))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
