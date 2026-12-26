export type ThemeId = 'modern-care' | 'gadjet-store';

export type PageKind =
  | 'home' | 'shop' | 'collection' | 'product' | 'about' | 'contact'
  | 'search' | 'favorites' | 'cart' | 'checkout' | 'confirmation' | 'tracking' | 'policy';

export type SectionKind =
  | 'hero'
  | 'collections'
  | 'featured'
  | 'new_arrivals'
  | 'showcase'
  | 'editorial'
  | 'benefits'
  | 'story'
  | 'promo'
  | 'reviews'
  | 'newsletter'
  | 'announcement';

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
  videoUrl?: string;
  productId?: string;
  collectionId?: string;
}

export interface StorefrontCopy {
  heroKicker?: string;
  heroTrust?: string[];
  heroPrimaryCta?: string;
  heroSecondaryCta?: string;
  collectionsEyebrow?: string;
  featuredEyebrow?: string;
  newArrivalsEyebrow?: string;
  showcaseEyebrow?: string;
  editorialEyebrow?: string;
  benefitsEyebrow?: string;
  storyEyebrow?: string;
  promoEyebrow?: string;
  newsletterEyebrow?: string;
  storyPoints?: { title: string; text: string }[];
  catalogDescription?: string;
  shopKicker?: string;
  shopHeading?: string;
  filterNote?: { title: string; text: string };
  about?: {
    heading: string;
    image: string;
    pillars: { title: string; text: string }[];
    packaging?: { title: string; text: string };
  };
  contactHeading?: string;
  contactSubtitle?: string;
  emptyBagTitle?: string;
  emptyBagText?: string;
  emptyWishlistTitle?: string;
  emptyWishlistText?: string;
  searchPlaceholder?: string;
  footerDescription?: string;
  footerLocations?: string;
  footerCopyrightNote?: string;
}

export interface StorefrontConfig {
  schemaVersion: 2;
  storeId: string;
  publishedVersion: number;
  themeId: ThemeId;
  tokens: DesignTokens;
  tokensByTheme?: Partial<Record<ThemeId, DesignTokens>>;
  homepage: SectionConfig[];
  navigation: { label: string; href: string }[];
  seo: { description: string };
  editorialCollections?: { collectionId: string; title: string; description: string; image: string; tag: string; itemCount?: number }[];
  benefits?: { title: string; description: string }[];
  announcements?: string[];
  copy?: StorefrontCopy;
}

export interface ProductOptionValue {
  id: string;
  value: string;
  swatchHex?: string;
}

export interface ProductOption {
  id: string;
  name: string;
  values: ProductOptionValue[];
}

export interface ProductVariant {
  id: string;
  sku?: string;
  sellingPriceMinor: number;
  effectivePriceMinor?: number;
  compareAtPriceMinor?: number;
  discountPercentage?: number;
  stockQuantity?: number;
  availability?: "in_stock"|"sold_out"|"available_to_order";
  canBackorder?: boolean;
  estimatedDeliveryDays?: {min:number;max:number};
  /** Legacy demo only; public API never sends internal threshold. */
  lowStockThreshold?: number;
  imageUrl?: string;
  optionValues: Record<string, string>;
}

export interface ProductDetailsAttribute {
  key: string;
  label: string;
  value: string;
  group?: string;
  filterable?: boolean;
}

export interface ProductDetailsSection {
  title: string;
  body?: string;
  items?: string[];
  table?: { head: string[]; rows: string[][] };
}

export interface ProductDetailsFaq {
  q: string;
  a: string;
}

export interface ProductDetails {
  highlights?: string[];
  attributes?: ProductDetailsAttribute[];
  sections?: ProductDetailsSection[];
  faqs?: ProductDetailsFaq[];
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
  videoUrl?: string;
  productType?: string;
  collectionId: string;
  variantLabel?: string;
  defaultVariantId?: string | null;
  available: boolean;
  availability?: "in_stock"|"sold_out"|"available_to_order";
  featured?: boolean;
  options?: ProductOption[];
  variants?: ProductVariant[];
  details?: ProductDetails;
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
  logoUrl?: string;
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
    payOnDeliveryEnabled?: boolean;
    paymentMethods?: {
      gateway?: boolean;
      pod?: boolean;
      whatsapp?: boolean;
      bank_transfer?:boolean;
    };
    allowPickup?: boolean;
    deliveryMode?: 'free' | 'flat' | 'zones' | 'custom';
    deliveryZones?: { id: string; area: string; feeMinor: number }[];
    flatFeeMinor?: number | null;
    fallbackFeeMinor?: number | null;
    freeShippingThresholdMinor?: number | null;
    taxMode?: 'disabled' | 'exclusive' | 'inclusive';
    taxRateBps?: number;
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
