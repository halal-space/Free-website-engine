import { describe, expect, it } from 'vitest';
import { MOCK_STORES } from '../mock-data';
import { THEME_DEFAULTS, THEMES } from '../theme-registry';
import { assertSnapshot, migrateConfigV1ToV2, validateDesignTokens } from '../validation';
import { shouldAutoplayVideo } from '../ui/shared/StoreMedia';
import { addCartLine, cartKey, readCart, writeCart } from '../ui/cart-state';
import type { StorefrontConfig, ThemeId } from '../types';

describe('Multi-template v2 architecture contracts', () => {
  it('migrates v1 config to schemaVersion 2 without losing homepage or copy', () => {
    const base = structuredClone(MOCK_STORES['maison-petit']);
    const v1Config = { ...base.config, schemaVersion: 1, tokensByTheme: undefined };
    const upgraded = migrateConfigV1ToV2(v1Config);
    expect(upgraded.schemaVersion).toBe(2);
    expect(upgraded.homepage).toEqual(base.config.homepage);
    expect(upgraded.copy).toEqual(base.config.copy);
    expect(upgraded.tokensByTheme?.['modern-care']).toEqual(base.config.tokens);
  });

  it('preserves tokensByTheme, homepage, and copy across A -> B -> A template switches', () => {
    const base = structuredClone(MOCK_STORES['maison-petit'].config);
    const customModernTokens = { ...base.tokens, accent: '#7A5424' };
    let draft: StorefrontConfig = {
      ...base,
      tokens: customModernTokens,
      tokensByTheme: { 'modern-care': customModernTokens },
    };

    const switchTheme = (current: StorefrontConfig, nextTheme: ThemeId): StorefrontConfig => {
      const nextByTheme = { ...(current.tokensByTheme ?? {}), [current.themeId]: current.tokens };
      return {
        ...current,
        themeId: nextTheme,
        tokens: nextByTheme[nextTheme] ?? THEME_DEFAULTS[nextTheme],
        tokensByTheme: nextByTheme,
      };
    };

    draft = switchTheme(draft, 'gadjet-store');
    expect(draft.themeId).toBe('gadjet-store');
    expect(draft.tokens.accent).toBe(THEME_DEFAULTS['gadjet-store'].accent);
    expect(draft.homepage).toEqual(base.homepage);
    expect(draft.copy).toEqual(base.copy);

    draft = switchTheme(draft, 'modern-care');
    expect(draft.themeId).toBe('modern-care');
    expect(draft.tokens.accent).toBe('#7A5424');
  });

  it('enforces WCAG 4.5:1 contrast on both light and dark palettes for every theme', () => {
    for (const theme of THEMES) {
      expect(() => validateDesignTokens(theme.defaults.light, `${theme.id} light`)).not.toThrow();
      expect(() => validateDesignTokens(theme.defaults.dark, `${theme.id} dark`)).not.toThrow();
    }

    const badSnapshot = structuredClone(MOCK_STORES['maison-petit']);
    badSnapshot.config.tokensByTheme = {
      'gadjet-store': { ...THEME_DEFAULTS['gadjet-store'], text: '#F7F6F3', background: '#FFFFFF' },
    };
    expect(() => assertSnapshot(badSnapshot, 'maison-petit')).toThrow(/contrast/i);
  });

  it('stores variantId and optionsLabel in CartLine and deduplicates by variantId', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevStorage = (globalThis as Record<string, unknown>).localStorage;

    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    };
    (globalThis as Record<string, unknown>).window = {
      dispatchEvent: () => true,
    };

    try {
      writeCart('test-store', []);
      addCartLine('test-store', 'prod-1', { variantId: 'var-256', optionsLabel: '256GB · Obsidian' }, 1);
      addCartLine('test-store', 'prod-1', { variantId: 'var-256', optionsLabel: '256GB · Obsidian' }, 2);
      addCartLine('test-store', 'prod-1', { variantId: 'var-512', optionsLabel: '512GB · Obsidian' }, 1);

      const lines = readCart('test-store');
      expect(lines).toHaveLength(2);
      expect(lines[0]).toMatchObject({ productId: 'prod-1', variantId: 'var-256', quantity: 3, optionsLabel: '256GB · Obsidian' });
      expect(lines[1]).toMatchObject({ productId: 'prod-1', variantId: 'var-512', quantity: 1 });
      expect(store.has(cartKey('test-store'))).toBe(true);
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).localStorage = prevStorage;
    }
  });

  it('gates StoreMedia video autoplay on motion, reduced-motion, and saveData', () => {
    expect(shouldAutoplayVideo({ videoUrl: 'https://cdn.example.com/hero.mp4', motion: 'subtle', prefersNoReducedMotion: true, saveData: false })).toBe(true);
    expect(shouldAutoplayVideo({ videoUrl: 'https://cdn.example.com/hero.mp4', motion: 'none', prefersNoReducedMotion: true, saveData: false })).toBe(false);
    expect(shouldAutoplayVideo({ videoUrl: 'https://cdn.example.com/hero.mp4', motion: 'full', prefersNoReducedMotion: false, saveData: false })).toBe(false);
    expect(shouldAutoplayVideo({ videoUrl: 'https://cdn.example.com/hero.mp4', motion: 'full', prefersNoReducedMotion: true, saveData: true })).toBe(false);
    expect(shouldAutoplayVideo({ videoUrl: undefined, motion: 'full', prefersNoReducedMotion: true, saveData: false })).toBe(false);
  });
});
