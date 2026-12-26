import type { DesignTokens, Product, StorefrontConfig, StorefrontSnapshot, ThemeId } from './types';
import { THEME_IDS, THEMES } from './theme-registry';

const STORE_ID = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY = /^[A-Z]{3}$/;
const HOST = /^(?=.{1,253}$)[a-z0-9.-]+$/;
const HEX_COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SECTIONS = new Set([
  'hero', 'collections', 'featured', 'new_arrivals', 'showcase',
  'editorial', 'benefits', 'story', 'promo', 'reviews', 'newsletter', 'announcement',
]);

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function safeMediaUrl(value: unknown): boolean {
  if (!nonEmpty(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function contrastRatio(a: string, b: string): number {
  function normalizeHex(hex: string): string {
    const clean = hex.trim().replace('#', '');
    return clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  }
  function luminance(hex: string) {
    const expanded = normalizeHex(hex);
    const values = [0, 2, 4].map((index) => parseInt(expanded.slice(index, index + 2), 16) / 255);
    const linear = values.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function readableInk(background: string): string {
  const dark = '#15181E';
  const light = '#FFFFFF';
  const darkContrast = contrastRatio(dark, background);
  const lightContrast = contrastRatio(light, background);
  if (darkContrast >= 4.5 && darkContrast >= lightContrast) return dark;
  if (lightContrast >= 4.5) return light;
  return '#000000';
}

export function normalizeHost(raw: string): string | null {
  const host = raw.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return HOST.test(host) && !host.includes('..') && !host.startsWith('.') && !host.endsWith('.') ? host : null;
}

export function isValidStoreId(value: string): boolean { return STORE_ID.test(value); }

export function validateDesignTokens(t: unknown, label = 'Design tokens'): asserts t is DesignTokens {
  if (!record(t)) throw new Error(`${label} must be an object`);
  if (!(['primary', 'secondary', 'accent', 'hover', 'background', 'surface', 'text', 'muted', 'border'] as const).every(key => typeof t[key] === 'string' && HEX_COLOR.test(t[key]))
    || !['sans', 'serif', 'rounded'].includes(String(t.displayFont))
    || !['sans', 'serif'].includes(String(t.bodyFont))
    || !['standard', 'large'].includes(String(t.headingScale))
    || !['regular', 'bold', 'heavy'].includes(String(t.headingWeight))
    || !['standard', 'relaxed'].includes(String(t.bodyLineHeight))
    || !['tight', 'normal'].includes(String(t.letterSpacing))
    || !['comfortable', 'compact'].includes(String(t.density))
    || !['standard', 'wide'].includes(String(t.containerWidth))
    || !['compact', 'standard'].includes(String(t.gridGap))
    || !['soft', 'sharp'].includes(String(t.radius))
    || !['rounded', 'pill', 'square'].includes(String(t.buttonShape))
    || !['thin', 'strong'].includes(String(t.borderWidth))
    || !['none', 'soft'].includes(String(t.shadow))
    || !['full', 'subtle', 'none'].includes(String(t.motion))) {
    throw new Error(`Invalid ${label.toLowerCase()}`);
  }
  if (contrastRatio(t.text as string, t.background as string) < 4.5
    || contrastRatio(t.text as string, t.surface as string) < 4.5
    || contrastRatio(t.muted as string, t.background as string) < 3.0) {
    throw new Error(`${label} have insufficient text contrast`);
  }
}

export function migrateConfigV1ToV2(raw: unknown): StorefrontConfig {
  if (!record(raw)) throw new Error('Unsupported storefront configuration');
  const version = raw.schemaVersion;
  if (version === 2) return raw as unknown as StorefrontConfig;
  if (version !== 1) throw new Error('Unsupported storefront configuration');
  const themeId = raw.themeId as ThemeId;
  const tokens = raw.tokens as DesignTokens;
  const existingByTheme = record(raw.tokensByTheme) ? raw.tokensByTheme : {};
  return {
    ...(raw as unknown as Omit<StorefrontConfig, 'schemaVersion'>),
    schemaVersion: 2,
    tokensByTheme: {
      ...existingByTheme,
      ...(THEME_IDS.has(String(themeId)) && tokens ? { [themeId]: tokens } : {}),
    },
  };
}

export function assertSnapshot(value: unknown, expectedStoreId: string): asserts value is StorefrontSnapshot {
  if (!record(value)) throw new Error('Invalid storefront response');
  const { merchant, products, collections } = value;
  const rawConfig = value.config;
  if (!record(merchant) || !record(rawConfig) || !Array.isArray(products) || !Array.isArray(collections)) {
    throw new Error('Incomplete storefront response');
  }
  const config = migrateConfigV1ToV2(rawConfig);
  value.config = config;

  if (merchant.id !== expectedStoreId || config.storeId !== expectedStoreId || !THEME_IDS.has(String(config.themeId))) {
    throw new Error('Storefront identity or theme mismatch');
  }
  if (!nonEmpty(merchant.name) || !nonEmpty(merchant.email) || !nonEmpty(merchant.about)
    || !nonEmpty(merchant.logoText) || !nonEmpty(merchant.tagline) || !CURRENCY.test(String(merchant.currency))
    || !Array.isArray(merchant.domains) || merchant.domains.length === 0
    || merchant.domains.some(d => typeof d !== 'string' || normalizeHost(d) !== d)
    || !record(merchant.policies)
    || Object.values(merchant.policies).some(policy => typeof policy !== 'string')) {
    throw new Error('Invalid merchant data');
  }
  if (config.schemaVersion !== 2 || typeof config.publishedVersion !== 'number' || !Number.isInteger(config.publishedVersion) || config.publishedVersion < 0 || !Array.isArray(config.homepage)
    || !record(config.seo) || !nonEmpty(config.seo.description) || !record(config.tokens)) {
    throw new Error('Unsupported storefront configuration');
  }

  validateDesignTokens(config.tokens, 'Design tokens');
  const themeManifest = THEMES.find(theme => theme.id === config.themeId);
  if (themeManifest) {
    validateDesignTokens(themeManifest.defaults.light, `${themeManifest.id} light theme defaults`);
    validateDesignTokens(themeManifest.defaults.dark, `${themeManifest.id} dark theme defaults`);
  }
  if (config.tokensByTheme !== undefined) {
    if (!record(config.tokensByTheme)) throw new Error('Invalid tokensByTheme');
    for (const [key, themeTokens] of Object.entries(config.tokensByTheme)) {
      if (!THEME_IDS.has(key)) throw new Error(`Unknown theme in tokensByTheme: ${key}`);
      if (themeTokens !== undefined) validateDesignTokens(themeTokens, `Design tokens for ${key}`);
    }
  }

  if (config.homepage.length > 12 || new Set(config.homepage.map(s => record(s) ? s.id : undefined)).size !== config.homepage.length
    || config.homepage.some(s => !record(s) || !nonEmpty(s.id) || !SECTIONS.has(String(s.kind))
    || typeof s.enabled !== 'boolean' || (s.title != null && typeof s.title !== 'string')
    || (s.text != null && typeof s.text !== 'string') || (s.image != null && !safeMediaUrl(s.image))
    || (s.videoUrl != null && !safeMediaUrl(s.videoUrl))
    || (s.productId != null && !nonEmpty(s.productId))
    || (s.kind === 'hero' && s.enabled && (!nonEmpty(s.title) || !safeMediaUrl(s.image))))
    || !Array.isArray(config.navigation)
    || config.navigation.some(link => !record(link) || !nonEmpty(link.label)
      || typeof link.href !== 'string' || !link.href.startsWith('/') || link.href.startsWith('//')
      || /[\\\x00-\x1f]/.test(link.href))) {
    throw new Error('Invalid storefront sections or navigation');
  }
  if (config.editorialCollections !== undefined && (!Array.isArray(config.editorialCollections)
    || config.editorialCollections.length > 8 || config.editorialCollections.some(item => !record(item) || !nonEmpty(item.collectionId)
      || !nonEmpty(item.title) || !nonEmpty(item.description) || !safeMediaUrl(item.image) || !nonEmpty(item.tag)))) {
    throw new Error('Invalid editorial collections');
  }
  if (config.benefits !== undefined && (!Array.isArray(config.benefits) || config.benefits.length > 8
    || config.benefits.some(item => !record(item) || !nonEmpty(item.title) || !nonEmpty(item.description)))) {
    throw new Error('Invalid template benefits');
  }
  if (config.announcements !== undefined && (!Array.isArray(config.announcements) || config.announcements.length > 8 || config.announcements.some(message => !nonEmpty(message)))) {
    throw new Error('Invalid announcements');
  }
  if (config.copy !== undefined && (!record(config.copy)
    || (config.copy.heroKicker !== undefined && typeof config.copy.heroKicker !== 'string')
    || (config.copy.heroTrust !== undefined && (!Array.isArray(config.copy.heroTrust) || config.copy.heroTrust.length > 4 || config.copy.heroTrust.some(point => !nonEmpty(point))))
    || (config.copy.storyPoints !== undefined && (!Array.isArray(config.copy.storyPoints) || config.copy.storyPoints.length > 4 || config.copy.storyPoints.some(point => !record(point) || !nonEmpty(point.title) || !nonEmpty(point.text))))
    || (config.copy.catalogDescription !== undefined && typeof config.copy.catalogDescription !== 'string')
    || (config.copy.filterNote !== undefined && (!record(config.copy.filterNote) || !nonEmpty(config.copy.filterNote.title) || !nonEmpty(config.copy.filterNote.text)))
    || (config.copy.footerDescription !== undefined && typeof config.copy.footerDescription !== 'string')
    || (config.copy.footerLocations !== undefined && typeof config.copy.footerLocations !== 'string')
    || (config.copy.about !== undefined && (!record(config.copy.about) || !nonEmpty(config.copy.about.heading) || !safeMediaUrl(config.copy.about.image)
      || !Array.isArray(config.copy.about.pillars) || config.copy.about.pillars.length > 6
      || config.copy.about.pillars.some(pillar => !record(pillar) || !nonEmpty(pillar.title) || !nonEmpty(pillar.text))
      || (config.copy.about.packaging !== undefined && (!record(config.copy.about.packaging) || !nonEmpty(config.copy.about.packaging.title) || !nonEmpty(config.copy.about.packaging.text))))))) {
    throw new Error('Invalid template copy');
  }
  if (products.some(p => !record(p) || p.storeId !== expectedStoreId || !nonEmpty(p.id) || !SLUG.test(String(p.slug))
    || !nonEmpty(p.name) || !CURRENCY.test(String(p.currency)) || p.currency !== merchant.currency || !safeMediaUrl(p.image)
    || !Number.isInteger(p.priceMinor) || Number(p.priceMinor) < 0 || !Array.isArray(p.images)
    || p.images.some((image: unknown) => !safeMediaUrl(image))
    || (p.videoUrl != null && !safeMediaUrl(p.videoUrl))
    || typeof p.available !== 'boolean'
    || !nonEmpty(p.collectionId))
    || collections.some(c => !record(c) || c.storeId !== expectedStoreId || !nonEmpty(c.id)
      || !SLUG.test(String(c.slug)) || !nonEmpty(c.name) || !safeMediaUrl(c.image))
    || new Set(products.map(p => record(p) ? p.id : undefined)).size !== products.length
    || new Set(products.map(p => record(p) ? p.slug : undefined)).size !== products.length
    || new Set(collections.map(c => record(c) ? c.id : undefined)).size !== collections.length
    || new Set(collections.map(c => record(c) ? c.slug : undefined)).size !== collections.length
    || products.some(p => record(p) && !collections.some(c => record(c) && c.id === p.collectionId))) {
    throw new Error('Invalid or cross-tenant catalog data');
  }
  if (config.editorialCollections?.some(item => !collections.some(c => record(c) && c.id === item.collectionId))) {
    throw new Error('Editorial collection references an unknown collection');
  }
  if (merchant.testimonials != null && (!Array.isArray(merchant.testimonials) || merchant.testimonials.length > 20
    || merchant.testimonials.some(item => !record(item) || !nonEmpty(item.id) || !nonEmpty(item.author)
      || !nonEmpty(item.quote) || !Number.isInteger(item.rating) || Number(item.rating) < 1 || Number(item.rating) > 5
      || (item.avatar != null && !safeMediaUrl(item.avatar))
      || (item.productSlug != null && (!SLUG.test(String(item.productSlug)) || !products.some(product => record(product) && product.slug === item.productSlug)))))) {
    throw new Error('Invalid testimonials');
  }
  if (products.some(product => record(product) && product.presentation != null && (!record(product.presentation)
    || (product.presentation.compareAtPriceMinor != null && (!Number.isInteger(product.presentation.compareAtPriceMinor) || Number(product.presentation.compareAtPriceMinor) < Number(product.priceMinor)))
    || (product.presentation.colors != null && (!Array.isArray(product.presentation.colors)
      || product.presentation.colors.some(color => !record(color) || !nonEmpty(color.name) || typeof color.hex !== 'string' || !HEX_COLOR.test(color.hex))))))) {
    throw new Error('Invalid product presentation');
  }
  if (products.some(product => record(product) && product.details != null && (!record(product.details)
    || (product.details.highlights != null && (!Array.isArray(product.details.highlights) || product.details.highlights.length > 8))
    || (product.details.attributes != null && (!Array.isArray(product.details.attributes) || product.details.attributes.length > 60))
    || (product.details.sections != null && (!Array.isArray(product.details.sections) || product.details.sections.length > 10))
    || (product.details.faqs != null && (!Array.isArray(product.details.faqs) || product.details.faqs.length > 12))))) {
    throw new Error('Invalid product details');
  }
}

export function assertPublicProduct(
  value: unknown,
  expectedStoreId: string,
  expectedCurrency?: string,
): asserts value is Product {
  if (!record(value)) throw new Error('Invalid public product response');
  if (
    value.storeId !== expectedStoreId ||
    !nonEmpty(value.id) ||
    !SLUG.test(String(value.slug)) ||
    !nonEmpty(value.name) ||
    !CURRENCY.test(String(value.currency)) ||
    (expectedCurrency && value.currency !== expectedCurrency) ||
    !safeMediaUrl(value.image) ||
    !Number.isInteger(value.priceMinor) ||
    Number(value.priceMinor) < 0 ||
    !Array.isArray(value.images) ||
    value.images.some((image: unknown) => !safeMediaUrl(image)) ||
    (value.videoUrl != null && !safeMediaUrl(value.videoUrl)) ||
    typeof value.available !== 'boolean' ||
    !nonEmpty(value.collectionId)
  ) {
    throw new Error('Invalid or cross-tenant public product data');
  }
  if (value.variants !== undefined) {
    if (!Array.isArray(value.variants)) throw new Error('Invalid product variants');
    for (const v of value.variants) {
      if (
        !record(v) ||
        !nonEmpty(v.id) ||
        !Number.isInteger(v.sellingPriceMinor) ||
        Number(v.sellingPriceMinor) < 0 ||
        (v.effectivePriceMinor != null &&
          (!Number.isInteger(v.effectivePriceMinor) || Number(v.effectivePriceMinor) < 0)) ||
        (v.stockQuantity!==undefined&&(!Number.isInteger(v.stockQuantity)||Number(v.stockQuantity)<0)) ||
        (v.availability!==undefined&&!['in_stock','sold_out','available_to_order'].includes(String(v.availability))) ||
        (v.stockQuantity===undefined&&v.availability===undefined) ||
        (v.canBackorder!==undefined&&typeof v.canBackorder!=='boolean') ||
        (v.availability==='available_to_order'&&(!record(v.estimatedDeliveryDays)||v.canBackorder!==true)) ||
        (v.estimatedDeliveryDays!==undefined&&(!record(v.estimatedDeliveryDays)||!Number.isInteger(v.estimatedDeliveryDays.min)||!Number.isInteger(v.estimatedDeliveryDays.max)||Number(v.estimatedDeliveryDays.min)<1||Number(v.estimatedDeliveryDays.max)<Number(v.estimatedDeliveryDays.min))) ||
        (v.imageUrl != null && !safeMediaUrl(v.imageUrl)) ||
        !record(v.optionValues)
      ) {
        throw new Error('Invalid product variant data');
      }
    }
  }
}
