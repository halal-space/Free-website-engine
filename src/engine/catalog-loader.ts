import type { Product } from './types';

export const DEFAULT_CATALOG_PAGE_SIZE = 24;
/** Explicit bounded batch sizes for comparable catalog measurements; default stays 24. */
export function catalogPageSizeFromQuery(query: string): number {
  const values = new URLSearchParams(query).getAll('limit');
  if (values.length !== 1) return DEFAULT_CATALOG_PAGE_SIZE;
  return values[0] === '12' || values[0] === '24' || values[0] === '36'
    ? Number(values[0])
    : DEFAULT_CATALOG_PAGE_SIZE;
}


export interface CatalogQueryState {
  storeId: string;
  category: string;
  sort: string;
  search: string;
  priceMin?: number;
  priceMax?: number;
  inStockOnly: boolean;
  onSaleOnly: boolean;
  selectedOpts: Record<string, string[]>;
  limit?: number;
}

export interface CatalogFacetOption {
  value: string;
  count?: number;
}

export interface CatalogFacets {
  priceRange?: { minMinor: number; maxMinor: number };
  options?: { key: string; label?: string; values: (string | CatalogFacetOption)[] }[];
  attributes?: { key: string; label?: string; values: (string | CatalogFacetOption)[] }[];
  [key: string]: unknown;
}

export type CatalogPageParseResult =
  | {
      ok: true;
      items: Product[];
      addedCount: number;
      nextCursor: string | null;
      hasMore: boolean;
      count: number;
      facets?: CatalogFacets;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Maps UI sort identifiers to backend API sort parameters.
 * Backend supports: featured, price_asc, price_desc, newest.
 */
export function normalizeCatalogSort(sort: string): string {
  switch (sort) {
    case 'price-asc':
    case 'price_asc':
      return 'price_asc';
    case 'price-desc':
    case 'price_desc':
      return 'price_desc';
    case 'newest':
      return 'newest';
    case 'featured':
    default:
      return 'featured';
  }
}

export function isSupportedLiveSort(sort: string): boolean {
  return ['featured', 'newest', 'price-asc', 'price-desc', 'price_asc', 'price_desc'].includes(sort);
}

export function buildCatalogQueryParams(
  state: CatalogQueryState,
  cursor?: string | null,
): URLSearchParams {
  const params = new URLSearchParams();
  const limit = state.limit ?? DEFAULT_CATALOG_PAGE_SIZE;
  params.set('limit', String(limit));

  if (cursor) params.set('cursor', cursor);
  const trimmedSearch = state.search.trim();
  if (trimmedSearch) params.set('q', trimmedSearch);
  if (state.category) params.set('category', state.category);

  const normalizedSort = normalizeCatalogSort(state.sort);
  if (normalizedSort && normalizedSort !== 'featured') {
    params.set('sort', normalizedSort);
  }

  if (typeof state.priceMin === 'number' && Number.isFinite(state.priceMin) && state.priceMin >= 0) {
    params.set('price_min', String(Math.floor(state.priceMin)));
  }
  if (typeof state.priceMax === 'number' && Number.isFinite(state.priceMax) && state.priceMax >= 0) {
    params.set('price_max', String(Math.floor(state.priceMax)));
  }
  if (state.inStockOnly) params.set('in_stock', 'true');
  if (state.onSaleOnly) params.set('on_sale', 'true');

  const optKeys = Object.keys(state.selectedOpts).sort();
  for (const k of optKeys) {
    const vals = state.selectedOpts[k]?.filter(Boolean) ?? [];
    if (vals.length) {
      params.set(`opt[${k}]`, [...vals].sort().join(','));
    }
  }

  return params;
}

export function buildCatalogQueryKey(state: CatalogQueryState): string {
  return `${state.storeId}|${buildCatalogQueryParams(state, null).toString()}`;
}

/**
 * Deduplicates incoming items against existing products by `product.id`,
 * preserving server ordering.
 */
export function mergeCatalogPages(existing: Product[], incoming: Product[]): {
  merged: Product[];
  addedCount: number;
} {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  let addedCount = 0;

  for (const item of incoming) {
    if (!item || typeof item.id !== 'string' || !item.id) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
    addedCount += 1;
  }

  return { merged, addedCount };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates and normalizes a paginated catalog response.
 * Rejects missing or repeated cursors when `hasMore` is true so infinite loops cannot occur.
 */
export function parseCatalogPageResponse(
  payload: unknown,
  options: {
    requestedCursor: string | null;
    previousIds: Set<string>;
    seenCursors: Set<string>;
  },
): CatalogPageParseResult {
  if (!isRecord(payload)) {
    return { ok: false, error: 'Catalog response was invalid.' };
  }

  const rawItems = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.products)
      ? payload.products
      : Array.isArray(payload.data)
        ? payload.data
        : null;

  if (!rawItems) {
    return { ok: false, error: 'Catalog response is missing product items.' };
  }

  const rawNext = payload.nextCursor ?? payload.next_cursor ?? null;
  const nextCursor = typeof rawNext === 'string' && rawNext.trim().length > 0 ? rawNext.trim() : null;
  const hasMore =
    typeof payload.hasMore === 'boolean'
      ? payload.hasMore
      : Boolean(nextCursor);

  if (hasMore) {
    if (!nextCursor) {
      return { ok: false, error: 'Catalog returned more pages without a continuation cursor.' };
    }
    if (nextCursor === options.requestedCursor || options.seenCursors.has(nextCursor)) {
      return { ok: false, error: 'Catalog returned a repeated continuation cursor.' };
    }
  }

  const dedupedBatch: Product[] = [];
  const batchSeen = new Set<string>();
  let addedCount = 0;

  for (const entry of rawItems) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id) continue;
    if (batchSeen.has(entry.id)) continue;
    batchSeen.add(entry.id);
    dedupedBatch.push(entry as unknown as Product);
    if (!options.previousIds.has(entry.id)) {
      addedCount += 1;
    }
  }

  if (hasMore && options.requestedCursor !== null && addedCount === 0) {
    return { ok: false, error: 'Catalog continuation returned no new products.' };
  }

  const count = typeof payload.count === 'number' && Number.isInteger(payload.count) && payload.count >= 0
    ? payload.count
    : rawItems.length;

  const facets = isRecord(payload.facets) ? (payload.facets as CatalogFacets) : undefined;

  return {
    ok: true,
    items: dedupedBatch,
    addedCount,
    nextCursor: hasMore ? nextCursor : null,
    hasMore,
    count,
    facets,
  };
}

/**
 * Stable comparator with deterministic secondary sort by `id` for tied primary values.
 */
export function sortCatalogItemsStable(items: Product[], sort: string): Product[] {
  const normalized = normalizeCatalogSort(sort);
  return [...items].sort((a, b) => {
    let diff = 0;
    if (normalized === 'price_asc') {
      diff = a.priceMinor - b.priceMinor;
    } else if (normalized === 'price_desc') {
      diff = b.priceMinor - a.priceMinor;
    } else if (sort === 'rating') {
      diff = (b.presentation?.rating || 0) - (a.presentation?.rating || 0);
    } else if (normalized === 'newest') {
      diff = Number(Boolean(b.presentation?.newArrival)) - Number(Boolean(a.presentation?.newArrival));
    } else if (sort === 'name') {
      diff = a.name.localeCompare(b.name);
    } else {
      diff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    }
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export async function fetchCatalogPage(
  backendUrl: string,
  state: CatalogQueryState,
  options: {
    cursor: string | null;
    previousIds: Set<string>;
    seenCursors: Set<string>;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
  },
): Promise<CatalogPageParseResult> {
  const fetchFn = options.fetchImpl ?? fetch;
  const params = buildCatalogQueryParams(state, options.cursor);
  const url = `${backendUrl.replace(/\/$/, '')}/api/v1/public/storefronts/${encodeURIComponent(state.storeId)}/products?${params.toString()}`;

  try {
    const res = await fetchFn(url, {
      signal: options.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      return { ok: false, error: `Could not load products (${res.status}).` };
    }
    const payload: unknown = await res.json();
    return parseCatalogPageResponse(payload, {
      requestedCursor: options.cursor,
      previousIds: options.previousIds,
      seenCursors: options.seenCursors,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    return {
      ok: false,
      error: 'Unable to load products right now. Please retry.',
    };
  }
}
