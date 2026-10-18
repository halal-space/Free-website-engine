const key = (storeId: string) => `rooqx:favorites:${storeId}:v1`;

export function readFavorites(storeId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(storeId)) || '[]');
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : [];
  } catch { return []; }
}

export function toggleFavorite(storeId: string, productId: string): boolean {
  const current = readFavorites(storeId);
  const added = !current.includes(productId);
  const next = added ? [...current, productId] : current.filter(id => id !== productId);
  localStorage.setItem(key(storeId), JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('rooqx:favorites-updated', { detail: storeId }));
  return added;
}

export function clearFavorites(storeId: string): void {
  localStorage.setItem(key(storeId), '[]');
  window.dispatchEvent(new CustomEvent('rooqx:favorites-updated', { detail: storeId }));
}
