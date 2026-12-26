'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types';
import type { CartLine } from './cart-state';

/**
 * Resolves any cart product IDs that are missing from the initial snapshot
 * (e.g. a buyer directly opened product #25 or #53, added it to cart, and
 * navigated to /cart or /checkout) using the authoritative public product API.
 * Unavailable/404 products stay unresolved so checkout remains safely blocked.
 */
export function useResolvedProducts({
  storeId,
  snapshotProducts,
  lines,
  demo,
  backendUrl = '',
}: {
  storeId: string;
  snapshotProducts: Product[];
  lines: CartLine[];
  demo: boolean;
  backendUrl?: string;
}): Product[] {
  const [extraById, setExtraById] = useState<Record<string, Product>>({});
  const attemptedRef = useRef<Set<string>>(new Set());
  const canFetch = Boolean(!demo && backendUrl && storeId);

  const missingIds = useMemo(() => {
    if (!canFetch || !lines.length) return [];
    const present = new Set(snapshotProducts.map((p) => p.id));
    for (const id of Object.keys(extraById)) present.add(id);
    const needed: string[] = [];
    for (const line of lines) {
      if (!line.productId || present.has(line.productId)) continue;
      if (attemptedRef.current.has(line.productId)) continue;
      present.add(line.productId);
      needed.push(line.productId);
    }
    return needed;
  }, [canFetch, lines, snapshotProducts, extraById]);

  useEffect(() => {
    if (!canFetch || missingIds.length === 0) return;
    const controller = new AbortController();
    for (const id of missingIds) {
      attemptedRef.current.add(id);
      const url = `${backendUrl.replace(/\/$/, '')}/api/v1/public/storefronts/${encodeURIComponent(storeId)}/products/${encodeURIComponent(id)}`;
      fetch(url, { signal: controller.signal, cache: 'no-store' })
        .then((res) => (res.ok ? (res.json() as Promise<unknown>) : null))
        .then((raw) => {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
          const product = raw as Partial<Product>;
          if (
            product.id === id &&
            product.storeId === storeId &&
            typeof product.slug === 'string' &&
            typeof product.name === 'string' &&
            typeof product.priceMinor === 'number' &&
            Number.isInteger(product.priceMinor) &&
            typeof product.available === 'boolean'
          ) {
            setExtraById((prev) => (prev[id] ? prev : { ...prev, [id]: product as Product }));
          }
        })
        .catch(() => {
          // Leave unresolved on network/abort errors so checkout fails closed
        });
    }
    return () => {
      controller.abort();
    };
  }, [canFetch, backendUrl, storeId, missingIds]);

  return useMemo(() => {
    const extras = Object.values(extraById);
    if (!extras.length) return snapshotProducts;
    return [...snapshotProducts, ...extras];
  }, [snapshotProducts, extraById]);
}
