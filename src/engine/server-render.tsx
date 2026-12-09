import { notFound } from 'next/navigation';
import { cache } from 'react';
import { assemblePage, parseStorefrontRoute } from './assemble';
import { getDemoSource, isValidStoreId, normalizeHost } from './data-source';
import { Storefront } from './ui/Storefront';
import type { PageRoute, StorefrontSnapshot, PagePlan } from './types';

const resolvePublishedHost = cache((host: string) => getDemoSource().resolveHost(host));
const getPublishedSnapshot = cache((storeId: string, previewToken?: string) =>
  getDemoSource().getPublishedSnapshot(storeId, previewToken),
);

export async function loadStorefront(
  storeId: string,
  segments: string[],
  query = '',
  previewToken?: string,
) {
  if (!isValidStoreId(storeId)) notFound();
  const route = parseStorefrontRoute(segments, query);
  if (!route) notFound();
  const snapshot = await getPublishedSnapshot(storeId, previewToken);
  if (!snapshot) notFound();
  const plan = assemblePage(snapshot, route);
  if (!plan) notFound();
  return { snapshot, plan };
}

export async function loadStorefrontByHost(rawHost: string, segments: string[], query = '') {
  const host = normalizeHost(rawHost);
  if (!host) notFound();
  const storeId = await resolvePublishedHost(host);
  if (!storeId) notFound();
  const loaded = await loadStorefront(storeId, segments, query);
  if (!loaded.snapshot.merchant.domains.includes(host)) notFound();
  return loaded;
}

export function renderStorefront(loaded: Awaited<ReturnType<typeof loadStorefront>>, basePath: string) {
  return <Storefront {...loaded} basePath={basePath} demo={process.env.STOREFRONT_MODE !== 'api'} />;
}

function routePath(route: PageRoute): string {
  switch (route.kind) {
    case 'home': return '/';
    case 'collection': return `/collections/${route.slug}`;
    case 'product': return `/products/${route.slug}`;
    case 'confirmation': return '/order/confirmation';
    case 'tracking': return '/track-order';
    case 'policy': return `/policies/${route.slug}`;
    default: return `/${route.kind}`;
  }
}

export function buildProductJsonLd(snapshot: StorefrontSnapshot, plan: PagePlan): Record<string, unknown> | null {
  if (plan.route.kind !== 'product' || !plan.product) return null;
  const { product } = plan;
  const { merchant } = snapshot;
  const primaryDomain = merchant.domains[0];
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency: product.currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const price = (product.priceMinor / 10 ** digits).toFixed(digits);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.length ? product.images : [product.image],
    sku: product.variants?.[0]?.sku || product.id,
    brand: { '@type': 'Brand', name: merchant.name },
    offers: {
      '@type': 'Offer',
      priceCurrency: product.currency,
      price,
      availability: product.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: primaryDomain ? `https://${primaryDomain}/products/${product.slug}` : undefined,
    },
  };
}

export function storefrontMetadata(loaded: Awaited<ReturnType<typeof loadStorefront>>, preview = false) {
  const { snapshot, plan } = loaded;
  const live = !preview && process.env.STOREFRONT_MODE === 'api';
  const indexable = ['home', 'shop', 'collection', 'product', 'about', 'contact', 'policy'].includes(plan.route.kind);
  const primaryDomain = snapshot.merchant.domains[0];
  const canonical = live && indexable && primaryDomain ? `https://${primaryDomain}${routePath(plan.route)}` : undefined;
  const title = plan.route.kind === 'home' ? snapshot.merchant.name : `${plan.title} | ${snapshot.merchant.name}`;
  const ogImage = plan.product?.image || plan.collection?.image || snapshot.config.homepage.find(s => s.kind === 'hero')?.image;
  return {
    title,
    description: plan.description,
    robots: live && indexable ? undefined : { index: false, follow: false },
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title,
      description: plan.description,
      url: canonical,
      type: plan.route.kind === 'product' ? 'website' : 'website',
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
  };
}
