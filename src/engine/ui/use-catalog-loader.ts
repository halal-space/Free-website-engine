'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../types';
import {
  buildCatalogQueryKey,
  DEFAULT_CATALOG_PAGE_SIZE,
  fetchCatalogPage,
  mergeCatalogPages,
  type CatalogFacets,
  type CatalogQueryState,
} from '../catalog-loader';

const SCROLL_STORAGE_PREFIX = 'rooqx:catalog-scroll:';

type StoredScrollState = {
  queryKey: string;
  scrollY: number;
  visibleCount: number;
};

function scrollStorageKey(storeId: string): string {
  if (typeof window === 'undefined') return `${SCROLL_STORAGE_PREFIX}${storeId}`;
  return `${SCROLL_STORAGE_PREFIX}${storeId}:${window.location.pathname}${window.location.search}`;
}

export function saveCatalogScrollPosition(storeId: string, queryKey: string, visibleCount: number): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredScrollState = {
      queryKey,
      scrollY: window.scrollY,
      visibleCount,
    };
    sessionStorage.setItem(scrollStorageKey(storeId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function readAndClearCatalogScrollPosition(storeId: string, expectedQueryKey: string): StoredScrollState | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = scrollStorageKey(storeId);
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredScrollState;
    if (!parsed || parsed.queryKey !== expectedQueryKey) return null;
    sessionStorage.removeItem(key);
    return parsed;
  } catch {
    return null;
  }
}

export interface UseCatalogLoaderInput {
  queryState: CatalogQueryState;
  demo: boolean;
  backendUrl: string;
  demoFilteredItems: Product[];
  demoPageSize?: number;
  serverPageSize?: number;
  /**
   * Only pass if the server explicitly returned a matching continuation cursor
   * and query context for the initial snapshot batch.
   */
  initialSnapshotItems?: Product[];
  initialSnapshotCursor?: string | null;
  initialSnapshotHasMore?: boolean;
  initialSnapshotQueryKey?: string;
}

export interface UseCatalogLoaderResult {
  isApiMode: boolean;
  queryKey: string;
  items: Product[];
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  facets: CatalogFacets | undefined;
  announcement: string;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  loadMore: () => void;
  retry: () => void;
  recordProductNavigation: () => void;
}

export function useCatalogLoader({
  queryState,
  demo,
  backendUrl,
  demoFilteredItems,
  demoPageSize = 12,
  serverPageSize = DEFAULT_CATALOG_PAGE_SIZE,
  initialSnapshotItems,
  initialSnapshotCursor,
  initialSnapshotHasMore,
  initialSnapshotQueryKey,
}: UseCatalogLoaderInput): UseCatalogLoaderResult {
  const isApiMode = Boolean(!demo && backendUrl && queryState.storeId);
  const queryStateWithLimit = useMemo<CatalogQueryState>(
    () => ({ ...queryState, limit: serverPageSize }),
    [queryState, serverPageSize],
  );
  const queryKey = useMemo(() => buildCatalogQueryKey(queryStateWithLimit), [queryStateWithLimit]);

  const canReuseSnapshot = Boolean(
    isApiMode &&
      initialSnapshotItems &&
      initialSnapshotQueryKey === queryKey &&
      initialSnapshotCursor !== undefined &&
      typeof initialSnapshotHasMore === 'boolean',
  );

  // Server state
  const [serverItems, setServerItems] = useState<Product[]>(() =>
    canReuseSnapshot ? initialSnapshotItems! : [],
  );
  const [serverCursor, setServerCursor] = useState<string | null>(() =>
    canReuseSnapshot ? initialSnapshotCursor ?? null : null,
  );
  const [serverHasMore, setServerHasMore] = useState<boolean>(() =>
    canReuseSnapshot ? Boolean(initialSnapshotHasMore) : false,
  );
  const [facets, setFacets] = useState<CatalogFacets | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(isApiMode && !canReuseSnapshot);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  // Demo slice state
  const [demoLimit, setDemoLimit] = useState(demoPageSize);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const generationRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);
  const seenCursorsRef = useRef<Set<string>>(new Set());
  const serverItemsRef = useRef<Product[]>(serverItems);
  const serverCursorRef = useRef<string | null>(serverCursor);
  const pendingRestoreScrollRef = useRef<number | null>(null);
  const activeQueryKeyRef = useRef(queryKey);

  serverItemsRef.current = serverItems;
  serverCursorRef.current = serverCursor;
  activeQueryKeyRef.current = queryKey;

  // Check for saved scroll position on mount / query change
  useEffect(() => {
    const saved = readAndClearCatalogScrollPosition(queryState.storeId, queryKey);
    if (saved) {
      pendingRestoreScrollRef.current = saved.scrollY;
      if (!isApiMode && saved.visibleCount > demoPageSize) {
        setDemoLimit(saved.visibleCount);
      }
    } else {
      pendingRestoreScrollRef.current = null;
    }
  }, [queryState.storeId, queryKey, isApiMode, demoPageSize]);

  // Reset demo limit when filters change
  useEffect(() => {
    if (!isApiMode) {
      setDemoLimit(demoPageSize);
    }
  }, [queryKey, isApiMode, demoPageSize]);

  const runInitialFetch = useCallback(() => {
    if (!isApiMode) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const gen = generationRef.current + 1;
    generationRef.current = gen;
    const requestKey = `${queryKey}::initial`;
    inFlightKeyRef.current = requestKey;
    seenCursorsRef.current = new Set();

    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setServerItems([]);
    setServerCursor(null);
    setServerHasMore(false);
    setAnnouncement('Loading products...');

    fetchCatalogPage(backendUrl, queryStateWithLimit, {
      cursor: null,
      previousIds: new Set(),
      seenCursors: seenCursorsRef.current,
      signal: controller.signal,
    })
      .then((result) => {
        if (gen !== generationRef.current) return;
        if (!result.ok) {
          setError(result.error);
          setServerHasMore(false);
          setAnnouncement(result.error);
          return;
        }
        const { merged } = mergeCatalogPages([], result.items);
        setServerItems(merged);
        setServerCursor(result.nextCursor);
        setServerHasMore(result.hasMore);
        if (result.facets) setFacets(result.facets);
        setError(null);
        setAnnouncement(
          result.hasMore
            ? `Loaded ${merged.length} products. More products available.`
            : merged.length === 0
              ? 'No products match these filters.'
              : `Loaded all ${merged.length} products.`,
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (gen !== generationRef.current) return;
        setError('Unable to load products right now. Please retry.');
        setAnnouncement('Unable to load products right now. Please retry.');
      })
      .finally(() => {
        if (gen !== generationRef.current) return;
        inFlightKeyRef.current = null;
        setLoading(false);
      });
  }, [isApiMode, backendUrl, queryKey, queryStateWithLimit]);

  // Reset & fetch authoritative page 1 whenever query/store/sort/filter changes
  useEffect(() => {
    if (!isApiMode) {
      abortRef.current?.abort();
      generationRef.current += 1;
      inFlightKeyRef.current = null;
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    if (canReuseSnapshot && initialSnapshotItems) {
      seenCursorsRef.current = new Set();
      setServerItems(initialSnapshotItems);
      setServerCursor(initialSnapshotCursor ?? null);
      setServerHasMore(Boolean(initialSnapshotHasMore));
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      return;
    }

    runInitialFetch();

    return () => {
      abortRef.current?.abort();
      generationRef.current += 1;
      inFlightKeyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApiMode, queryKey, canReuseSnapshot]);

  // Restore scroll position after items render
  useEffect(() => {
    const targetY = pendingRestoreScrollRef.current;
    if (targetY === null || loading) return;
    if (typeof window === 'undefined') return;
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'auto' });
      pendingRestoreScrollRef.current = null;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [loading, serverItems.length, demoLimit]);

  const fetchNextPage = useCallback(() => {
    if (!isApiMode) {
      setDemoLimit((prev) => {
        const next = Math.min(demoFilteredItems.length, prev + demoPageSize);
        setAnnouncement(
          next >= demoFilteredItems.length
            ? `Showing all ${demoFilteredItems.length} products.`
            : `Showing ${next} of ${demoFilteredItems.length} products.`,
        );
        return next;
      });
      return;
    }

    const cursor = serverCursorRef.current;
    if (!serverHasMore || !cursor) return;

    const requestKey = `${queryKey}::${cursor}`;
    if (inFlightKeyRef.current === requestKey || loading || loadingMore) return;

    const gen = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightKeyRef.current = requestKey;
    setLoadingMore(true);
    setError(null);
    setAnnouncement('Loading more products...');

    const previousItems = serverItemsRef.current;
    const previousIds = new Set(previousItems.map((p) => p.id));

    fetchCatalogPage(backendUrl, queryStateWithLimit, {
      cursor,
      previousIds,
      seenCursors: seenCursorsRef.current,
      signal: controller.signal,
    })
      .then((result) => {
        if (gen !== generationRef.current) return;
        if (!result.ok) {
          // Preserve prior results and keep the exact same cursor for Retry
          setError(result.error);
          setAnnouncement(`${result.error} Previous products are still shown.`);
          return;
        }
        seenCursorsRef.current.add(cursor);
        const { merged } = mergeCatalogPages(previousItems, result.items);
        setServerItems(merged);
        setServerCursor(result.nextCursor);
        setServerHasMore(result.hasMore);
        if (result.facets) setFacets(result.facets);
        setError(null);
        setAnnouncement(
          result.hasMore
            ? `Loaded ${merged.length} products. More products available.`
            : `Loaded all ${merged.length} products.`,
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (gen !== generationRef.current) return;
        setError('Unable to load more products. Please retry.');
        setAnnouncement('Unable to load more products. Previous products are still shown.');
      })
      .finally(() => {
        if (gen !== generationRef.current) return;
        inFlightKeyRef.current = null;
        setLoadingMore(false);
      });
  }, [isApiMode, serverHasMore, queryKey, loading, loadingMore, backendUrl, queryStateWithLimit, demoFilteredItems.length, demoPageSize]);

  const loadMore = useCallback(() => {
    if (error && isApiMode) return;
    fetchNextPage();
  }, [error, isApiMode, fetchNextPage]);

  const retry = useCallback(() => {
    if (!isApiMode) return;
    if (serverItemsRef.current.length === 0) {
      runInitialFetch();
      return;
    }
    fetchNextPage();
  }, [isApiMode, runInitialFetch, fetchNextPage]);

  const visibleItems = isApiMode ? serverItems : demoFilteredItems.slice(0, demoLimit);
  const hasMore = isApiMode ? serverHasMore : demoLimit < demoFilteredItems.length;

  // Automatic IntersectionObserver loading with 200px rootMargin (paused while error is active)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loading || loadingMore || error || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, error, loadMore]);

  const recordProductNavigation = useCallback(() => {
    const count = isApiMode ? serverItemsRef.current.length : demoLimit;
    saveCatalogScrollPosition(queryState.storeId, activeQueryKeyRef.current, count);
  }, [isApiMode, queryState.storeId, demoLimit]);

  return {
    isApiMode,
    queryKey,
    items: visibleItems,
    hasMore,
    loading,
    loadingMore,
    error,
    facets,
    announcement,
    sentinelRef,
    loadMore,
    retry,
    recordProductNavigation,
  };
}
