'use client';

import { useEffect, useState } from 'react';
import { assemblePage } from '../assemble';
import { THEME_IDS } from '../theme-registry';
import { assertSnapshot, migrateConfigV1ToV2 } from '../validation';
import type {
  DesignTokens,
  Merchant,
  PagePlan,
  SectionConfig,
  StorefrontConfig,
  StorefrontSnapshot,
  ThemeId,
} from '../types';
import { Storefront } from './Storefront';

const HEX_COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const COLOR_KEYS = [
  'primary',
  'secondary',
  'accent',
  'hover',
  'background',
  'surface',
  'text',
  'muted',
  'border',
] as const;

function getAllowedHubOrigins(hubOrigin?: string): string[] {
  const origins = [
    window.location.origin,
    'https://hub.onrooqx.com',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ];
  if (hubOrigin) {
    for (const item of hubOrigin.split(',')) {
      const trimmed = item.trim();
      if (trimmed && !origins.includes(trimmed)) origins.push(trimmed);
    }
  }
  return origins;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function sanitizeTokens(raw: unknown, fallback: DesignTokens): DesignTokens {
  if (!isPlainRecord(raw)) return fallback;
  const next: DesignTokens = { ...fallback };
  for (const key of COLOR_KEYS) {
    const val = raw[key];
    if (typeof val === 'string' && HEX_COLOR.test(val.trim())) {
      next[key] = val.trim();
    }
  }
  if (raw.displayFont === 'sans' || raw.displayFont === 'serif' || raw.displayFont === 'rounded') {
    next.displayFont = raw.displayFont;
  }
  if (raw.bodyFont === 'sans' || raw.bodyFont === 'serif') {
    next.bodyFont = raw.bodyFont;
  }
  if (raw.headingScale === 'standard' || raw.headingScale === 'large') {
    next.headingScale = raw.headingScale;
  }
  if (raw.headingWeight === 'regular' || raw.headingWeight === 'bold' || raw.headingWeight === 'heavy') {
    next.headingWeight = raw.headingWeight;
  }
  if (raw.bodyLineHeight === 'standard' || raw.bodyLineHeight === 'relaxed') {
    next.bodyLineHeight = raw.bodyLineHeight;
  }
  if (raw.letterSpacing === 'tight' || raw.letterSpacing === 'normal') {
    next.letterSpacing = raw.letterSpacing;
  }
  if (raw.density === 'comfortable' || raw.density === 'compact') {
    next.density = raw.density;
  }
  if (raw.containerWidth === 'standard' || raw.containerWidth === 'wide') {
    next.containerWidth = raw.containerWidth;
  }
  if (raw.gridGap === 'compact' || raw.gridGap === 'standard') {
    next.gridGap = raw.gridGap;
  }
  if (raw.radius === 'soft' || raw.radius === 'sharp') {
    next.radius = raw.radius;
  }
  if (raw.buttonShape === 'rounded' || raw.buttonShape === 'pill' || raw.buttonShape === 'square') {
    next.buttonShape = raw.buttonShape;
  }
  if (raw.borderWidth === 'thin' || raw.borderWidth === 'strong') {
    next.borderWidth = raw.borderWidth;
  }
  if (raw.shadow === 'none' || raw.shadow === 'soft') {
    next.shadow = raw.shadow;
  }
  if (raw.motion === 'full' || raw.motion === 'subtle' || raw.motion === 'none') {
    next.motion = raw.motion;
  }
  return next;
}

function sanitizePreviewConfig(
  rawConfig: unknown,
  fallbackSnapshot: StorefrontSnapshot,
): StorefrontConfig | null {
  if (!isPlainRecord(rawConfig)) return null;

  let migrated: StorefrontConfig;
  try {
    migrated = migrateConfigV1ToV2(rawConfig);
  } catch {
    return null;
  }

  if (migrated.storeId !== fallbackSnapshot.merchant.id) return null;

  const fallbackConfig = fallbackSnapshot.config;
  const themeId: ThemeId = THEME_IDS.has(String(migrated.themeId))
    ? migrated.themeId
    : fallbackConfig.themeId;

  const tokens = sanitizeTokens(migrated.tokens, fallbackConfig.tokens);

  const nextTokensByTheme: Partial<Record<ThemeId, DesignTokens>> = {};
  if (isPlainRecord(migrated.tokensByTheme)) {
    for (const [key, val] of Object.entries(migrated.tokensByTheme)) {
      if (THEME_IDS.has(key) && val !== undefined) {
        nextTokensByTheme[key as ThemeId] = sanitizeTokens(val, tokens);
      }
    }
  }
  nextTokensByTheme[themeId] = tokens;

  const fallbackSectionsByKind = new Map(
    fallbackConfig.homepage.map((sec) => [sec.kind, sec]),
  );

  const rawHomepage = Array.isArray(migrated.homepage)
    ? migrated.homepage
    : fallbackConfig.homepage;

  const seenIds = new Set<string>();
  const homepage: SectionConfig[] = [];
  for (const sec of rawHomepage.slice(0, 12)) {
    if (!isPlainRecord(sec) || !isNonEmptyString(sec.id) || seenIds.has(sec.id)) {
      continue;
    }
    seenIds.add(sec.id);
    const kind = sec.kind as SectionConfig['kind'];
    const fallbackSec = fallbackSectionsByKind.get(kind);
    const cleanImage = isSafeHttpsUrl(sec.image)
      ? sec.image
      : kind === 'hero' || kind === 'story'
        ? fallbackSec?.image
        : undefined;
    const cleanVideo = isSafeHttpsUrl(sec.videoUrl) ? sec.videoUrl : undefined;
    const rawTitle = typeof sec.title === 'string' ? sec.title : undefined;
    const title =
      kind === 'hero' && sec.enabled !== false && !isNonEmptyString(rawTitle)
        ? fallbackSec?.title || fallbackSnapshot.merchant.name
        : rawTitle;

    homepage.push({
      ...sec,
      id: sec.id,
      kind,
      enabled: typeof sec.enabled === 'boolean' ? sec.enabled : true,
      title,
      text: typeof sec.text === 'string' ? sec.text : fallbackSec?.text,
      image: cleanImage,
      videoUrl: cleanVideo,
      productId: isNonEmptyString(sec.productId) ? sec.productId : undefined,
      collectionId: isNonEmptyString(sec.collectionId) ? sec.collectionId : undefined,
    });
  }

  const rawNav = Array.isArray(migrated.navigation) ? migrated.navigation : [];
  const navigation = rawNav.filter(
    (link): link is { label: string; href: string } =>
      isPlainRecord(link) &&
      isNonEmptyString(link.label) &&
      typeof link.href === 'string' &&
      link.href.startsWith('/') &&
      !link.href.startsWith('//') &&
      !/[\\\x00-\x1f]/.test(link.href),
  );

  const announcements = Array.isArray(migrated.announcements)
    ? migrated.announcements.filter((msg): msg is string => isNonEmptyString(msg)).slice(0, 8)
    : fallbackConfig.announcements;

  const seoDescription =
    isPlainRecord(migrated.seo) && isNonEmptyString(migrated.seo.description)
      ? migrated.seo.description
      : fallbackConfig.seo.description;

  return {
    ...migrated,
    schemaVersion: 2,
    storeId: fallbackSnapshot.merchant.id,
    themeId,
    tokens,
    tokensByTheme: nextTokensByTheme,
    homepage: homepage.length > 0 ? homepage : fallbackConfig.homepage,
    navigation: navigation.length > 0 ? navigation : fallbackConfig.navigation,
    seo: { description: seoDescription },
    announcements,
  };
}

function mergePreviewMerchant(
  baseMerchant: Merchant,
  rawMerchant: unknown,
  rawBrandKit: unknown,
): Merchant {
  const m = isPlainRecord(rawMerchant) ? rawMerchant : null;
  const bk = isPlainRecord(rawBrandKit) ? rawBrandKit : null;

  const nextName = isNonEmptyString(m?.name)
    ? m.name.trim()
    : isNonEmptyString(bk?.brandName)
      ? bk.brandName.trim()
      : baseMerchant.name;

  const nextTagline = isNonEmptyString(m?.tagline)
    ? m.tagline.trim()
    : isNonEmptyString(bk?.tagline)
      ? bk.tagline.trim()
      : baseMerchant.tagline;

  const nextLogoText = isNonEmptyString(m?.logoText)
    ? m.logoText.trim()
    : nextName;

  let nextLogoUrl = baseMerchant.logoUrl;
  const candidateLogo = m && 'logoUrl' in m ? m.logoUrl : bk && 'logoUrl' in bk ? bk.logoUrl : undefined;
  if (candidateLogo === null || candidateLogo === '') {
    nextLogoUrl = undefined;
  } else if (isSafeHttpsUrl(candidateLogo)) {
    nextLogoUrl = candidateLogo;
  }

  return {
    ...baseMerchant,
    name: nextName,
    logoText: nextLogoText,
    tagline: nextTagline,
    logoUrl: nextLogoUrl,
  };
}

export function PreviewBridge({
  snapshot,
  plan,
  basePath,
  hubOrigin,
}: {
  snapshot: StorefrontSnapshot;
  plan: PagePlan;
  basePath: string;
  hubOrigin?: string;
}) {
  const [livePreview, setLivePreview] = useState<{
    config: StorefrontConfig;
    merchant: Merchant;
  } | null>(null);

  useEffect(() => {
    const allowedOrigins = getAllowedHubOrigins(hubOrigin);
    const receive = (event: MessageEvent) => {
      if (!allowedOrigins.includes(event.origin) || event.source !== window.parent) return;
      const message = event.data as {
        type?: unknown;
        storeId?: unknown;
        config?: unknown;
        merchant?: unknown;
        brandKit?: unknown;
      } | null;
      if (message?.type !== 'rooqx-preview' || message.storeId !== snapshot.merchant.id) return;

      const sanitizedConfig = sanitizePreviewConfig(message.config, snapshot);
      if (!sanitizedConfig) return;
      const mergedMerchant = mergePreviewMerchant(
        snapshot.merchant,
        message.merchant,
        message.brandKit,
      );

      const candidate: StorefrontSnapshot = {
        ...snapshot,
        merchant: mergedMerchant,
        config: sanitizedConfig,
      };
      try {
        assertSnapshot(candidate, snapshot.merchant.id);
        setLivePreview({ config: candidate.config, merchant: candidate.merchant });
      } catch (err) {
        console.warn('[PreviewBridge] strict snapshot validation bypassed for live draft:', err);
        setLivePreview({ config: sanitizedConfig, merchant: mergedMerchant });
      }
    };

    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'rooqx-preview-ready', storeId: snapshot.merchant.id }, '*');
    return () => window.removeEventListener('message', receive);
  }, [snapshot, hubOrigin]);

  const nextSnapshot = livePreview
    ? { ...snapshot, config: livePreview.config, merchant: livePreview.merchant }
    : snapshot;
  const nextPlan = livePreview ? assemblePage(nextSnapshot, plan.route) : plan;
  return nextPlan ? <Storefront snapshot={nextSnapshot} plan={nextPlan} basePath={basePath} demo /> : null;
}
