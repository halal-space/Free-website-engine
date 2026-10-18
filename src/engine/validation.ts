import type { StorefrontSnapshot } from './types';
import { THEME_IDS } from './theme-registry';

const STORE_ID = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY = /^[A-Z]{3}$/;
const HOST = /^(?=.{1,253}$)[a-z0-9.-]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const SECTIONS = new Set(['hero', 'featured', 'collections', 'story', 'editorial', 'benefits', 'reviews', 'newsletter', 'announcement']);

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function safeImage(value: unknown): boolean {
  if (!nonEmpty(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  }
  catch { return false; }
}

export function contrastRatio(a: string, b: string): number {
  function luminance(hex: string) {
    const values = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
    const linear = values.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  }
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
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

export function assertSnapshot(value: unknown, expectedStoreId: string): asserts value is StorefrontSnapshot {
  if (!record(value)) throw new Error('Invalid storefront response');
  const { merchant, config, products, collections } = value;
  if (!record(merchant) || !record(config) || !Array.isArray(products) || !Array.isArray(collections)) {
    throw new Error('Incomplete storefront response');
  }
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
  if (config.schemaVersion !== 1 || typeof config.publishedVersion !== 'number' || !Number.isInteger(config.publishedVersion) || config.publishedVersion < 1 || !Array.isArray(config.homepage)
    || !record(config.seo) || !nonEmpty(config.seo.description) || !record(config.tokens)) {
    throw new Error('Unsupported storefront configuration');
  }
  const t = config.tokens;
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
    throw new Error('Invalid design tokens');
  }
  if (contrastRatio(t.text as string, t.background as string) < 4.5
    || contrastRatio(t.text as string, t.surface as string) < 4.5
    || contrastRatio(t.muted as string, t.background as string) < 4.5) {
    throw new Error('Design tokens have insufficient text contrast');
  }
  if (config.homepage.length > 12 || new Set(config.homepage.map(s => record(s) ? s.id : undefined)).size !== config.homepage.length
    || config.homepage.some(s => !record(s) || !nonEmpty(s.id) || !SECTIONS.has(String(s.kind))
    || typeof s.enabled !== 'boolean' || (s.title !== undefined && typeof s.title !== 'string')
    || (s.text !== undefined && typeof s.text !== 'string') || (s.image !== undefined && !safeImage(s.image))
    || (s.kind === 'hero' && s.enabled && (!nonEmpty(s.title) || !safeImage(s.image))))
    || !Array.isArray(config.navigation)
    || config.navigation.some(link => !record(link) || !nonEmpty(link.label)
      || typeof link.href !== 'string' || !link.href.startsWith('/') || link.href.startsWith('//')
      || /[\\\x00-\x1f]/.test(link.href))) {
    throw new Error('Invalid storefront sections or navigation');
  }
  if (config.editorialCollections !== undefined && (!Array.isArray(config.editorialCollections)
    || config.editorialCollections.length > 8 || config.editorialCollections.some(item => !record(item) || !nonEmpty(item.collectionId)
      || !nonEmpty(item.title) || !nonEmpty(item.description) || !safeImage(item.image) || !nonEmpty(item.tag)))) {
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
    || (config.copy.about !== undefined && (!record(config.copy.about) || !nonEmpty(config.copy.about.heading) || !safeImage(config.copy.about.image)
      || !Array.isArray(config.copy.about.pillars) || config.copy.about.pillars.length > 6
      || config.copy.about.pillars.some(pillar => !record(pillar) || !nonEmpty(pillar.title) || !nonEmpty(pillar.text))
      || (config.copy.about.packaging !== undefined && (!record(config.copy.about.packaging) || !nonEmpty(config.copy.about.packaging.title) || !nonEmpty(config.copy.about.packaging.text))))))) {
    throw new Error('Invalid template copy');
  }
  if (products.some(p => !record(p) || p.storeId !== expectedStoreId || !nonEmpty(p.id) || !SLUG.test(String(p.slug))
    || !nonEmpty(p.name) || !CURRENCY.test(String(p.currency)) || p.currency !== merchant.currency || !safeImage(p.image)
    || !Number.isInteger(p.priceMinor) || Number(p.priceMinor) < 0 || !Array.isArray(p.images)
    || p.images.some((image: unknown) => !safeImage(image)) || typeof p.available !== 'boolean'
    || !nonEmpty(p.collectionId))
    || collections.some(c => !record(c) || c.storeId !== expectedStoreId || !nonEmpty(c.id)
      || !SLUG.test(String(c.slug)) || !nonEmpty(c.name) || !safeImage(c.image))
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
  if (merchant.testimonials !== undefined && (!Array.isArray(merchant.testimonials) || merchant.testimonials.length > 20
    || merchant.testimonials.some(item => !record(item) || !nonEmpty(item.id) || !nonEmpty(item.author)
      || !nonEmpty(item.quote) || !Number.isInteger(item.rating) || Number(item.rating) < 1 || Number(item.rating) > 5
      || (item.avatar !== undefined && !safeImage(item.avatar))
      || (item.productSlug !== undefined && (!SLUG.test(String(item.productSlug)) || !products.some(product => record(product) && product.slug === item.productSlug)))))) {
    throw new Error('Invalid testimonials');
  }
  if (products.some(product => record(product) && product.presentation !== undefined && (!record(product.presentation)
    || (product.presentation.compareAtPriceMinor !== undefined && (!Number.isInteger(product.presentation.compareAtPriceMinor) || Number(product.presentation.compareAtPriceMinor) < Number(product.priceMinor)))
    || (product.presentation.colors !== undefined && (!Array.isArray(product.presentation.colors)
      || product.presentation.colors.some(color => !record(color) || !nonEmpty(color.name) || typeof color.hex !== 'string' || !HEX_COLOR.test(color.hex))))))) {
    throw new Error('Invalid product presentation');
  }
}
