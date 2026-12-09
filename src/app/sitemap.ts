import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getDemoSource, normalizeHost } from '@/engine/data-source';
import { MOCK_STORES } from '@/engine/mock-data';
import type { StorefrontSnapshot } from '@/engine/types';

function snapshotToEntries(snapshot: StorefrontSnapshot): MetadataRoute.Sitemap {
  const domain = snapshot.merchant.domains[0];
  if (!domain) return [];
  const base = `https://${domain}`;
  const entries: MetadataRoute.Sitemap = [];
  for (const path of ['', '/shop', '/about', '/contact']) {
    entries.push({ url: `${base}${path}` });
  }
  for (const collection of snapshot.collections) {
    entries.push({ url: `${base}/collections/${collection.slug}` });
  }
  for (const product of snapshot.products) {
    entries.push({ url: `${base}/products/${product.slug}` });
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.STOREFRONT_MODE === 'mock') {
    return Object.values(MOCK_STORES).flatMap(snapshotToEntries);
  }
  try {
    const reqHeaders = await headers();
    const rawHost = reqHeaders.get('x-forwarded-host') || reqHeaders.get('host') || '';
    const host = normalizeHost(rawHost);
    if (!host) return [];
    const source = getDemoSource();
    const storeId = await source.resolveHost(host);
    if (!storeId) return [];
    const snapshot = await source.getPublishedSnapshot(storeId);
    return snapshot ? snapshotToEntries(snapshot) : [];
  } catch {
    return [];
  }
}
