import type { DesignTokens, ThemeId } from './types';

export interface ThemeManifest {
  id: ThemeId;
  name: string;
  description: string;
  detail: string;
  preview: string;
  defaults: {
    light: DesignTokens;
    dark: DesignTokens;
  };
}

export const THEMES: readonly ThemeManifest[] = [
  {
    id: 'modern-care',
    name: 'Modern-care',
    description: 'Warm editorial storefront with serif headings and calm, generous spacing.',
    detail: 'WARM EDITORIAL · CLASSIC',
    preview: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=700&q=80',
    defaults: {
      light: {
        primary: '#1C1917', secondary: '#F5F2EB', accent: '#B88B4A', hover: '#9E7438',
        background: '#FAF8F5', surface: '#FFFFFF', text: '#1C1917', muted: '#575149', border: '#E8E2D7',
        displayFont: 'serif', bodyFont: 'sans', headingScale: 'standard', headingWeight: 'regular',
        bodyLineHeight: 'relaxed', letterSpacing: 'normal', density: 'comfortable', containerWidth: 'standard',
        gridGap: 'standard', radius: 'soft', buttonShape: 'pill', borderWidth: 'thin', shadow: 'soft', motion: 'subtle',
      },
      dark: {
        primary: '#FAF8F5', secondary: '#26221E', accent: '#D4A86A', hover: '#E2B97E',
        background: '#141210', surface: '#1E1B18', text: '#F5F2EB', muted: '#B8B0A4', border: '#332E29',
        displayFont: 'serif', bodyFont: 'sans', headingScale: 'standard', headingWeight: 'regular',
        bodyLineHeight: 'relaxed', letterSpacing: 'normal', density: 'comfortable', containerWidth: 'standard',
        gridGap: 'standard', radius: 'soft', buttonShape: 'pill', borderWidth: 'thin', shadow: 'soft', motion: 'subtle',
      },
    },
  },
  {
    id: 'gadjet-store',
    name: 'Gadjet Store',
    description: 'Precision hardware & modern commerce layout with crisp grids and dual-mode contrast.',
    detail: 'PRECISION HARDWARE · MODERN',
    preview: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80',
    defaults: {
      light: {
        primary: '#121214', secondary: '#EFEDE8', accent: '#274BFF', hover: '#1B38D9',
        background: '#F7F6F3', surface: '#FFFFFF', text: '#121214', muted: '#64646D', border: '#E4E2DC',
        displayFont: 'sans', bodyFont: 'sans', headingScale: 'large', headingWeight: 'bold',
        bodyLineHeight: 'standard', letterSpacing: 'tight', density: 'comfortable', containerWidth: 'wide',
        gridGap: 'standard', radius: 'soft', buttonShape: 'rounded', borderWidth: 'thin', shadow: 'soft', motion: 'subtle',
      },
      dark: {
        primary: '#F4F4F2', secondary: '#191920', accent: '#5478FF', hover: '#6B89FF',
        background: '#0A0A0C', surface: '#131316', text: '#F4F4F2', muted: '#8A8A94', border: '#232329',
        displayFont: 'sans', bodyFont: 'sans', headingScale: 'large', headingWeight: 'bold',
        bodyLineHeight: 'standard', letterSpacing: 'tight', density: 'comfortable', containerWidth: 'wide',
        gridGap: 'standard', radius: 'soft', buttonShape: 'rounded', borderWidth: 'thin', shadow: 'soft', motion: 'subtle',
      },
    },
  },
];

export const THEME_DEFAULTS = Object.fromEntries(
  THEMES.map(theme => [theme.id, theme.defaults.light]),
) as Record<ThemeId, DesignTokens>;

export const THEME_DARK_DEFAULTS = Object.fromEntries(
  THEMES.map(theme => [theme.id, theme.defaults.dark]),
) as Record<ThemeId, DesignTokens>;

export const THEME_IDS: ReadonlySet<string> = new Set(THEMES.map(theme => theme.id));
