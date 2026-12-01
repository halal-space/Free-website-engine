export type ThemeId = 'modern-care';

export type PageKind =
  | 'home' | 'shop' | 'collection' | 'product' | 'about' | 'contact'
  | 'search' | 'favorites' | 'cart' | 'checkout' | 'confirmation' | 'tracking' | 'policy';

export type SectionKind = 'hero' | 'featured' | 'collections' | 'story' | 'editorial' | 'benefits' | 'reviews' | 'newsletter' | 'announcement';

export interface DesignTokens {
  primary: string;
  secondary: string;
  accent: string;
  hover: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  displayFont: 'sans' | 'serif' | 'rounded';
  bodyFont: 'sans' | 'serif';
  headingScale: 'standard' | 'large';
  headingWeight: 'regular' | 'bold' | 'heavy';
  bodyLineHeight: 'standard' | 'relaxed';
  letterSpacing: 'tight' | 'normal';
  density: 'comfortable' | 'compact';
  containerWidth: 'standard' | 'wide';
  gridGap: 'compact' | 'standard';
  radius: 'soft' | 'sharp';
  buttonShape: 'rounded' | 'pill' | 'square';
  borderWidth: 'thin' | 'strong';
  shadow: 'none' | 'soft';
  motion: 'full' | 'subtle' | 'none';
}

export interface SectionConfig {
  id: string;
  kind: SectionKind;
  enabled: boolean;
  title?: string;
  text?: string;
  image?: string;
  collectionId?: string;
}

export interface StorefrontConfig {
  schemaVersion: 1;
  storeId: string;
  publishedVersion: number;
  themeId: ThemeId;
  tokens: DesignTokens;
  homepage: SectionConfig[];
  navigation: { label: string; href: string }[];
  seo: { description: string };
  editorialCollections?: { collectionId: string; title: string; description: string; image: string; tag: string; itemCount?: number }[];
  benefits?: { title: string; description: string }[];
  announcements?: string[];
  copy?: {
    heroKicker?: string;
    heroTrust?: string[];
    storyPoints?: { title: string; text: string }[];
    catalogDescription?: string;
    filterNote?: { title: string; text: string };
    about?: { heading: string; image: string; pillars: { title: string; text: string }[]; packaging?: { title: string; text: string } };
    footerDescription?: string;
    footerLocations?: string;
  };
}

export interface Product {
  id: string;
  storeId: string;
  slug: string;
  name: string;
  description: string;
  priceMinor: number;
  currency: string;
  image: string;
  images: string[];
  collectionId: string;
  variantLabel?: string;
  defaultVariantId?: string | null;
  available: boolean;
  featured?: boolean;
  presentation?: {
    subtitle?: string;
    compareAtPriceMinor?: number;
    rating?: number;
    reviewCount?: number;
    colors?: { name: string; hex: string }[];
    sizes?: string[];
    ageRange?: string;
    organic?: boolean;
    newArrival?: boolean;
    features?: string[];
    materials?: string;
    careInstructions?: string;
    dimensions?: string;
    certifications?: string[];
    editorialQuote?: string;
    reviews?: { id: string; author: string; location: string; rating: number; date: string; title: string; comment: string; verified: boolean }[];
  };
}

export interface Collection {
  id: string;
  storeId: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  itemCount?: number;
}

export interface Merchant {
  id: string;
  name: string;
  tagline: string;
  logoText: string;
  email: string;
  phone?: string;
  location?: string;
  about: string;
  currency: string;
  domains: string[];
  social?: { label: string; href: string }[];
  policies: Partial<Record<'privacy' | 'terms' | 'shipping' | 'returns', string>>;
  testimonials?: { id: string; author: string; role: string; location: string; rating: number; productSlug?: string; productName?: string; quote: string; verified: boolean; avatar?: string }[];
}

export interface StorefrontSnapshot {
  merchant: Merchant;
  config: StorefrontConfig;
  products: Product[];
  collections: Collection[];
  runtime?: {
    aiConciergeEnabled?: boolean;
    whatsappCheckoutEnabled?: boolean;
    payOnlineEnabled?: boolean;
  };
}

export interface PageRoute {
  kind: PageKind;
  slug?: string;
  query?: string;
}

export interface PagePlan {
  route: PageRoute;
  storeId: string;
  themeId: ThemeId;
  title: string;
  description: string;
  sections: SectionConfig[];
  products: Product[];
  collections: Collection[];
  product?: Product;
  collection?: Collection;
  policy?: string;
}
