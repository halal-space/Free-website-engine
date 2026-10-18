import type { DesignTokens, ThemeId } from './types';

export interface ThemeManifest {
  id: ThemeId;
  name: string;
  description: string;
  detail: string;
  preview: string;
  defaults: DesignTokens;
}

// One template is installed today. The registry remains extensible for later additions.
export const THEMES: readonly ThemeManifest[] = [{
  id: 'modern-care',
  name: 'Modern-care',
  description: 'A considered boutique for baby and children’s essentials.',
  detail: 'WARM EDITORIAL · CHILDHOOD',
  preview: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=700&q=80',
  defaults: {
    primary: '#1C1917', secondary: '#F5F2EB', accent: '#B88B4A', hover: '#9E7438',
    background: '#FAF8F5', surface: '#FFFFFF', text: '#1C1917', muted: '#575149', border: '#E8E2D7',
    displayFont: 'serif', bodyFont: 'sans', headingScale: 'standard', headingWeight: 'regular',
    bodyLineHeight: 'relaxed', letterSpacing: 'normal', density: 'comfortable', containerWidth: 'standard',
    gridGap: 'standard', radius: 'soft', buttonShape: 'pill', borderWidth: 'thin', shadow: 'soft', motion: 'subtle',
  },
}];

export const THEME_DEFAULTS = Object.fromEntries(THEMES.map(theme => [theme.id, theme.defaults])) as Record<ThemeId, DesignTokens>;
export const THEME_IDS: ReadonlySet<string> = new Set(THEMES.map(theme => theme.id));
