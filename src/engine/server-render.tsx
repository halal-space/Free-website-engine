import {isProductVariantOrderable,isVariantLocallyAvailable} from './product-variants';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { assemblePage, parseStorefrontRoute } from './assemble';
import { getDemoSource, isValidStoreId, normalizeHost } from './data-source';
import {
  extractVariantParam,
  formatVariantShortLabel,
  getVariantEffectivePriceMinor,
  resolveRequestedVariant,
} from './product-variants';
import { Storefront } from './ui/Storefront';
import type { PageRoute, StorefrontSnapshot, PagePlan } from './types';

const resolvePublishedHost = cache((host: string) => getDemoSource().resolveHost(host));
const getPublishedSnapshot = cache((storeId: string, previewToken?: string) =>
  getDemoSource().getPublishedSnapshot(storeId, previewToken),
);
const getPublicProduct = cache((storeId: string, slugOrId: string, previewToken?: string) => {
  const source = getDemoSource();
  return source.getPublicProduct
    ? source.getPublicProduct(storeId, slugOrId, previewToken)
    : Promise.resolve(undefined);
});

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

  let directProduct: PagePlan['product'] | undefined;
  if (route.kind === 'product' && route.slug) {
    // In API mode, resolve product authoritatively so direct links beyond the 24-item snapshot
    // succeed and newly drafted/archived/deleted items fail closed immediately.
    const fetched = await getPublicProduct(storeId, route.slug, previewToken);
    if (fetched === null) {
      notFound();
    }
    if (fetched) {
      if (fetched.storeId !== storeId) notFound();
      directProduct = fetched;
    }
  }

  const plan = assemblePage(snapshot, route, directProduct ? { product: directProduct } : undefined);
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

function routePath(route: PageRoute, productSlugOverride?: string): string {
  switch (route.kind) {
    case 'home': return '/';
    case 'collection': return `/collections/${route.slug}`;
    case 'product': return `/products/${productSlugOverride || route.slug}`;
    case 'confirmation': return '/order/confirmation';
    case 'tracking': return '/track-order';
    case 'policy': return `/policies/${route.slug}`;
    default: return `/${route.kind}`;
  }
}

function resolveProductShareContext(plan: PagePlan) {
  if (plan.route.kind !== 'product' || !plan.product) return null;
  const { product } = plan;
  const requestedVariantId = extractVariantParam(plan.route.query || '');
  const selection = resolveRequestedVariant(product, requestedVariantId);
  const selectedVariant = selection.status === 'selected' ? selection.variant : undefined;
  const priceMinor = selectedVariant ? getVariantEffectivePriceMinor(selectedVariant) : product.priceMinor;
  const currency = product.currency;
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  const price = (priceMinor / 10 ** digits).toFixed(digits);
  const image = selectedVariant?.imageUrl || product.image;
  const available=selection.status!=='invalid'&&isProductVariantOrderable(product,selectedVariant);
  const backordered=available&&(selectedVariant?selectedVariant.availability==='available_to_order':product.availability==='available_to_order'||
    Boolean(product.variants?.length&&!product.variants.some(isVariantLocallyAvailable)));
  const variantLabel = selectedVariant ? formatVariantShortLabel(selectedVariant) : undefined;
  const canonicalPath = selectedVariant
    ? `/products/${product.slug}?variant=${encodeURIComponent(selectedVariant.id)}`
    : `/products/${product.slug}`;
  return {
    product,
    selectedVariant,
    variantLabel,
    priceMinor,
    price,
    currency,
    image,
    available,
    backordered,
    canonicalPath,
  };
}

export function buildProductJsonLd(snapshot: StorefrontSnapshot, plan: PagePlan): Record<string, unknown> | null {
  const ctx = resolveProductShareContext(plan);
  if (!ctx) return null;
  const { product, selectedVariant, price, currency, image, available,backordered, canonicalPath } = ctx;
  const { merchant } = snapshot;
  const primaryDomain = merchant.domains[0];
  const images = image
    ? [image, ...product.images.filter(url => url !== image)]
    : product.images.length
      ? product.images
      : [product.image];
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: images,
    sku: selectedVariant?.sku || selectedVariant?.id || product.variants?.[0]?.sku || product.id,
    brand: { '@type': 'Brand', name: merchant.name },
    offers: {
      '@type': 'Offer',
      priceCurrency: currency,
      price,
      availability: available ? backordered?'https://schema.org/BackOrder':'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: primaryDomain ? `https://${primaryDomain}${canonicalPath}` : undefined,
    },
  };
}

export function storefrontMetadata(loaded: Awaited<ReturnType<typeof loadStorefront>>, preview = false) {
  const { snapshot, plan } = loaded;
  const live = !preview && process.env.STOREFRONT_MODE === 'api';
  const indexable = ['home', 'shop', 'collection', 'product', 'about', 'contact', 'policy'].includes(plan.route.kind);
  const primaryDomain = snapshot.merchant.domains[0];
  const productCtx = resolveProductShareContext(plan);
  const canonicalPath = productCtx ? productCtx.canonicalPath : routePath(plan.route);
  const canonical = live && indexable && primaryDomain ? `https://${primaryDomain}${canonicalPath}` : undefined;
  const baseTitle = productCtx?.variantLabel
    ? `${productCtx.product.name} (${productCtx.variantLabel})`
    : plan.title;
  const title = plan.route.kind === 'home' ? snapshot.merchant.name : `${baseTitle} | ${snapshot.merchant.name}`;
  const ogImage =
    productCtx?.image || plan.collection?.image || snapshot.config.homepage.find(s => s.kind === 'hero')?.image;
  return {
    title,
    description: plan.description,
    robots: live && indexable ? undefined : { index: false, follow: false },
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title,
      description: plan.description,
      url: canonical,
      type: 'website',
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title,
      description: plan.description,
      images: ogImage ? [ogImage] : undefined,
    },
    ...(productCtx
      ? {
          other: {
            'product:price:amount': productCtx.price,
            'product:price:currency': productCtx.currency,
            'product:availability': productCtx.available ? 'in stock' : 'out of stock',
          },
        }
      : {}),
  };
}
