import { formatMinorAmount } from './money';
import type { Merchant, Product, ProductOption, ProductVariant } from './types';

export type VariantSelectionState =
  | { status: 'no_variants' }
  | { status: 'unselected'; defaultVariant?: ProductVariant }
  | { status: 'selected'; variant: ProductVariant }
  | { status: 'invalid'; requestedVariantId: string };

export function extractVariantParam(query = ''): string | undefined {
  if (!query) return undefined;
  const raw = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query).get('variant');
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

export function resolveDefaultVariant(product: Product): ProductVariant | undefined {
  const variants = product.variants;
  if (!variants?.length) return undefined;
  if (product.defaultVariantId) {
    const match = variants.find((v) => v.id === product.defaultVariantId);
    if (match) return match;
  }
  return variants.find(isVariantLocallyAvailable) ?? variants.find(isVariantOrderable) ?? variants[0];
}

/**
 * Resolves a product's requested `?variant=` selection WITHOUT silently replacing
 * an invalid, removed, or unavailable variant with the first variant.
 */
export function resolveRequestedVariant(
  product: Product,
  requestedVariantId?: string | null,
): VariantSelectionState {
  const cleanId = requestedVariantId?.trim() || undefined;
  const variants = product.variants ?? [];

  if (variants.length === 0) {
    if (cleanId) {
      return { status: 'invalid', requestedVariantId: cleanId };
    }
    return { status: 'no_variants' };
  }

  if (cleanId) {
    const exact = variants.find((v) => v.id === cleanId);
    if (!exact) {
      return { status: 'invalid', requestedVariantId: cleanId };
    }
    return { status: 'selected', variant: exact };
  }

  return { status: 'unselected', defaultVariant: resolveDefaultVariant(product) };
}

export function getSelectedOptionsForVariant(
  product: Product,
  variant?: ProductVariant,
  allowOptionFallback = true,
): Record<string, string> {
  const options = product.options || [];
  if (!options.length) return {};
  const result: Record<string, string> = {};
  for (const option of options) {
    const fromVariant = variant?.optionValues?.[option.name] ?? variant?.optionValues?.[option.id];
    const matched = option.values.find((v) => v.value === fromVariant || v.id === fromVariant);
    if (matched) {
      result[option.name] = matched.value;
    } else if (fromVariant) {
      result[option.name] = fromVariant;
    } else if (allowOptionFallback) {
      result[option.name] = option.values[0]?.value ?? '';
    }
  }
  return result;
}

export function findVariantByOptions(
  product: Product,
  selectedOptions: Record<string, string>,
): ProductVariant | undefined {
  const variants = product.variants;
  const options = product.options;
  if (!variants?.length) return undefined;
  if (!options?.length) return undefined;
  return variants.find((variant) =>
    options.every((option) => {
      const selectedVal = selectedOptions[option.name];
      if (!selectedVal) return false;
      const variantVal = variant.optionValues?.[option.name] ?? variant.optionValues?.[option.id];
      const valueObj = option.values.find((v) => v.value === selectedVal);
      return variantVal === selectedVal || (valueObj ? variantVal === valueObj.id : false);
    }),
  );
}

export function buildVariantOptionsLabel(
  options: ProductOption[] | undefined,
  selectedOptions: Record<string, string>,
  variant?: ProductVariant,
): string | undefined {
  if (options?.length) {
    const parts = options
      .map((option) => (selectedOptions[option.name] ? `${option.name}: ${selectedOptions[option.name]}` : ''))
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
  }
  if (!variant) return undefined;
  const vals = Object.entries(variant.optionValues || {})
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}: ${v}`);
  return vals.length > 0 ? vals.join(' · ') : variant.sku;
}

export function formatVariantShortLabel(variant: ProductVariant): string {
  const vals = Object.values(variant.optionValues || {}).filter(Boolean);
  return vals.length > 0 ? vals.join(' · ') : variant.sku || variant.id;
}

export function getVariantEffectivePriceMinor(
  variant: Pick<ProductVariant, 'sellingPriceMinor' | 'effectivePriceMinor'>,
): number {
  return variant.effectivePriceMinor ?? variant.sellingPriceMinor;
}

/** An undisclosed count is not zero. State supplied by API is authoritative. */
export function isVariantLocallyAvailable(variant:ProductVariant):boolean {
  return variant.availability?variant.availability==='in_stock':typeof variant.stockQuantity==='number'&&variant.stockQuantity>0;
}
export function isVariantOrderable(variant:ProductVariant):boolean {
  return isVariantLocallyAvailable(variant)||(variant.availability==='available_to_order'&&variant.canBackorder===true&&!!variant.estimatedDeliveryDays);
}
export function isProductVariantInStock(product:Product,variant?:ProductVariant):boolean {
  if(!product.available)return false;
  if(variant)return isVariantLocallyAvailable(variant);
  return product.variants?.length?product.variants.some(isVariantLocallyAvailable):product.availability!=='sold_out'&&product.availability!=='available_to_order';
}
export function isProductVariantOrderable(product:Product,variant?:ProductVariant):boolean {
  if(!product.available)return false;
  if(variant)return isVariantOrderable(variant);
  return product.variants?.length?product.variants.some(isVariantOrderable):product.availability!=='sold_out';
}
export function variantAvailabilityLabel(variant:ProductVariant|undefined,available:boolean):string {
  if(!available)return 'Sold out';
  if(variant?.availability==='available_to_order'&&variant.estimatedDeliveryDays){
    return `Available to order · estimated delivery ${variant.estimatedDeliveryDays.min}–${variant.estimatedDeliveryDays.max} days`;
  }
  if(variant?.stockQuantity!==undefined&&isVariantLocallyAvailable(variant))return `In stock · ${variant.stockQuantity} available`;
  return 'In stock';
}
export function getAlternativeInStockVariants(product:Product,excludeVariantId?:string):ProductVariant[]{
  if(!product.available)return [];
  return (product.variants??[]).filter(v=>isVariantOrderable(v)&&v.id!==excludeVariantId);
}

export function buildProductHref(basePath: string, slug: string, variantId?: string | null): string {
  const prefix = `${basePath}/products/${encodeURIComponent(slug)}`;
  if (!variantId) return prefix;
  return `${prefix}?variant=${encodeURIComponent(variantId)}`;
}

export function buildSellerWhatsAppProductUrl(
  merchant: Pick<Merchant, 'name' | 'phone' | 'currency'>,
  product: Product,
  options?: { variant?: ProductVariant; variantLabel?: string; reason?: 'sold_out' | 'invalid_variant' },
): string | null {
  if (!merchant.phone) return null;
  const digits = merchant.phone.replace(/[^0-9]/g, '');
  if (!digits) return null;

  const unitMinor = options?.variant ? getVariantEffectivePriceMinor(options.variant) : product.priceMinor;
  const priceText = formatMinorAmount(unitMinor, product.currency || merchant.currency);
  const label = options?.variantLabel || (options?.variant ? formatVariantShortLabel(options.variant) : '');

  const lines = [
    `Hi ${merchant.name}, I'm interested in "${product.name}"${label ? ` (${label})` : ''} listed at ${priceText}.`,
  ];
  if (options?.reason === 'sold_out') {
    lines.push('It currently shows as sold out. Could you let me know when it will be available again?');
  } else if (options?.reason === 'invalid_variant') {
    lines.push('The shared option is no longer available. Could you help me choose an available option?');
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join(' '))}`;
}
