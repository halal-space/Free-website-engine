import './gadjet-store.css';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import {
  ArrowRight,
  Cpu,
  Gem,
  Leaf,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import type {
  Collection,
  DesignTokens,
  Merchant,
  PagePlan,
  Product,
  SectionConfig,
  StorefrontConfig,
  StorefrontSnapshot,
} from '../../types';
import { formatMinorAmount } from '../../money';
import { extractVariantParam } from '../../product-variants';
import { catalogPageSizeFromQuery } from '../../catalog-loader';
import { readableInk } from '../../validation';
import { searchProducts } from '../../search-products';
import { CartPage, CheckoutPage, ConfirmationPage, TrackingPage } from '../../ui/commerce';
import { StoreImage } from '../../ui/StoreImage';
import { StoreMedia } from '../../ui/shared/StoreMedia';
import {
  GadjetBuyBox,
  GadjetCatalog,
  GadjetContactForm,
  GadjetFavoritesPage,
  GadjetHeader,
  GadjetHorizontalRail,
  GadjetNewsletterForm,
  GadjetProductCard,
  GadjetProductGallery,
  GadjetProductTabs,
} from './GadjetClient';

const path = (base: string, part: string) => `${base}${part === '/' ? '' : part}` || '/';

function gsStyle(tokens: DesignTokens): CSSProperties {
  const displayFont =
    tokens.displayFont === 'serif'
      ? '"Playfair Display", "Cormorant Garamond", Georgia, serif'
      : tokens.displayFont === 'rounded'
        ? '"Trebuchet MS", sans-serif'
        : '"Manrope Variable", "Manrope", "Plus Jakarta Sans", Arial, sans-serif';
  const bodyFont =
    tokens.bodyFont === 'serif'
      ? 'Georgia, serif'
      : '"Inter Variable", "Inter", "Plus Jakarta Sans", Arial, sans-serif';

  return {
    '--gs-bg': tokens.background,
    '--gs-surface': tokens.surface,
    '--gs-surface-2': tokens.secondary,
    '--gs-ink': tokens.text,
    '--gs-ink-muted': tokens.muted,
    '--gs-line': tokens.border,
    '--gs-accent': tokens.accent,
    '--gs-accent-strong': tokens.hover,
    '--gs-accent-ink': readableInk(tokens.accent),
    '--gs-font-display': displayFont,
    '--gs-font-sans': bodyFont,
    '--gs-radius-card': tokens.radius === 'soft' ? '1rem' : '0.375rem',
    '--gs-radius-panel': tokens.radius === 'soft' ? '1.25rem' : '0.5rem',
    '--gs-radius-btn':
      tokens.buttonShape === 'square'
        ? '0.25rem'
        : tokens.buttonShape === 'pill'
          ? '9999px'
          : '0.625rem',
  } as CSSProperties;
}

export function GadjetStorefront({
  snapshot,
  plan,
  basePath,
  demo,
  backendUrl,
}: {
  snapshot: StorefrontSnapshot;
  plan: PagePlan;
  basePath: string;
  demo: boolean;
  backendUrl: string;
}) {
  const { merchant, config } = snapshot;

  return (
    <div className="tpl-gadjet-store" style={gsStyle(config.tokens)}>
      <GadjetHeader
        merchant={merchant}
        collections={snapshot.collections}
        products={snapshot.products}
        navigation={config.navigation}
        copy={config.copy}
        basePath={basePath}
        demo={demo}
        backendUrl={backendUrl}
      />

      {plan.route.kind === 'home' && <Home snapshot={snapshot} plan={plan} basePath={basePath} />}

      {(plan.route.kind === 'shop' || plan.route.kind === 'collection') && (
        <Shop plan={plan} snapshot={snapshot} basePath={basePath} demo={demo} backendUrl={backendUrl} />
      )}

      {plan.route.kind === 'product' && plan.product && (
        <ProductPage
          product={plan.product}
          merchant={merchant}
          products={snapshot.products}
          collections={snapshot.collections}
          motion={config.tokens.motion}
          basePath={basePath}
          initialVariantId={extractVariantParam(plan.route.query || '')}
        />
      )}

      {plan.route.kind === 'about' && <About merchant={merchant} config={config} basePath={basePath} />}

      {plan.route.kind === 'contact' && <Contact merchant={merchant} config={config} basePath={basePath} />}

      {plan.route.kind === 'search' && <SearchPage plan={plan} snapshot={snapshot} basePath={basePath} />}

      {plan.route.kind === 'favorites' && (
        <GadjetFavoritesPage
          storeId={merchant.id}
          products={snapshot.products}
          currency={merchant.currency}
          basePath={basePath}
        />
      )}

      {plan.route.kind === 'cart' && (
        <CartPage
          storeId={merchant.id}
          products={snapshot.products}
          basePath={basePath}
          currency={merchant.currency}
          copy={config.copy}
          merchantPhone={merchant.phone}
          whatsappCheckoutEnabled={snapshot.runtime?.paymentMethods?.whatsapp ?? snapshot.runtime?.whatsappCheckoutEnabled}
          payOnlineEnabled={snapshot.runtime?.paymentMethods?.gateway ?? snapshot.runtime?.payOnlineEnabled}
          demo={demo}
          backendUrl={backendUrl}
        />
      )}

      {plan.route.kind === 'checkout' && (
        <CheckoutPage
          storeId={merchant.id}
          products={snapshot.products}
          basePath={basePath}
          demo={demo}
          currency={merchant.currency}
          copy={config.copy}
          merchantPhone={merchant.phone}
          whatsappCheckoutEnabled={snapshot.runtime?.paymentMethods?.whatsapp ?? snapshot.runtime?.whatsappCheckoutEnabled}
          payOnlineEnabled={snapshot.runtime?.paymentMethods?.gateway ?? snapshot.runtime?.payOnlineEnabled}
          payOnDeliveryEnabled={snapshot.runtime?.paymentMethods?.pod ?? snapshot.runtime?.payOnDeliveryEnabled}
          bankTransferEnabled={snapshot.runtime?.paymentMethods?.bank_transfer??false}
          allowPickup={snapshot.runtime?.allowPickup}
          deliveryMode={snapshot.runtime?.deliveryMode}
          deliveryZones={snapshot.runtime?.deliveryZones}
          backendUrl={backendUrl}
        />
      )}

      {plan.route.kind === 'confirmation' && <ConfirmationPage storeId={merchant.id} basePath={basePath} demo={demo} />}

      {plan.route.kind === 'tracking' && (
        <TrackingPage
          storeId={merchant.id}
          demo={demo}
          backendUrl={backendUrl}
          initialReference={new URLSearchParams(plan.route.query || '').get('reference') || ''}
        />
      )}

      {plan.route.kind === 'policy' && (
        <main className="gs-container" style={{ paddingBlock: 64, maxWidth: 820 }}>
          <p className="gs-label-caps">Client Care</p>
          <h1 style={{ marginTop: 10, fontSize: 'clamp(2rem, 3.5vw, 2.75rem)', fontWeight: 600 }}>{plan.title}</h1>
          <p style={{ marginTop: 20, fontSize: 15, lineHeight: 1.75, color: 'var(--gs-ink-soft)', whiteSpace: 'pre-line' }}>
            {plan.policy}
          </p>
        </main>
      )}

      <GadjetFooter merchant={merchant} collections={snapshot.collections} config={config} basePath={basePath} />
    </div>
  );
}

function SectionHeader({
  label,
  title,
  description,
  href,
  linkLabel = 'View all',
  align = 'left',
}: {
  label?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  align?: 'left' | 'center';
}) {
  return (
    <div className={`gs-section-header ${align === 'center' ? 'gs-section-header-center' : ''}`}>
      <div>
        {label && (
          <p className="gs-label-caps" style={{ marginBottom: 8 }}>
            {label}
          </p>
        )}
        <h2 className="gs-section-title">{title}</h2>
        {description && <p className="gs-section-desc">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="gs-section-link">
          {linkLabel}
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}

function Home({
  snapshot,
  plan,
  basePath,
}: {
  snapshot: StorefrontSnapshot;
  plan: PagePlan;
  basePath: string;
}) {
  const { merchant, config, products, collections } = snapshot;
  const sections = plan.sections.filter((s) => s.enabled);

  return (
    <main>
      {sections.map((section) => {
        switch (section.kind) {
          case 'announcement':
            return (
              <div key={section.id} className="gs-announcement">
                {section.text || config.announcements?.[0] || merchant.tagline}
              </div>
            );
          case 'hero':
            return (
              <HeroSection
                key={section.id}
                section={section}
                merchant={merchant}
                config={config}
                products={products}
                basePath={basePath}
              />
            );
          case 'collections':
            return (
              <CollectionsSection
                key={section.id}
                section={section}
                collections={collections}
                products={products}
                config={config}
                basePath={basePath}
              />
            );
          case 'featured':
            return (
              <FeaturedSection
                key={section.id}
                section={section}
                products={products}
                collections={collections}
                config={config}
                basePath={basePath}
              />
            );
          case 'showcase':
            return (
              <ShowcaseSection
                key={section.id}
                section={section}
                products={products}
                config={config}
                basePath={basePath}
              />
            );
          case 'new_arrivals':
            return (
              <NewArrivalsSection
                key={section.id}
                section={section}
                products={products}
                collections={collections}
                config={config}
                basePath={basePath}
              />
            );
          case 'editorial':
            return (
              <EditorialSection
                key={section.id}
                section={section}
                config={config}
                basePath={basePath}
              />
            );
          case 'benefits':
            return (
              <BenefitsSection
                key={section.id}
                section={section}
                merchant={merchant}
                config={config}
              />
            );
          case 'story':
            return (
              <StorySection
                key={section.id}
                section={section}
                merchant={merchant}
                config={config}
                basePath={basePath}
              />
            );
          case 'promo':
            return (
              <PromoSection
                key={section.id}
                section={section}
                products={products}
                basePath={basePath}
              />
            );
          case 'reviews':
            return (
              <ReviewsSection
                key={section.id}
                section={section}
                merchant={merchant}
              />
            );
          case 'newsletter':
            return (
              <NewsletterSection
                key={section.id}
                section={section}
                config={config}
              />
            );
          default:
            return null;
        }
      })}
    </main>
  );
}

function HeroSection({
  section,
  merchant,
  config,
  products,
  basePath,
}: {
  section: SectionConfig;
  merchant: Merchant;
  config: StorefrontConfig;
  products: Product[];
  basePath: string;
}) {
  const heroProduct = section.productId
    ? products.find((p) => p.id === section.productId)
    : products.find((p) => p.featured) || products[0];
  const stageImage = section.image || heroProduct?.image || '';
  const stageVideo = section.videoUrl || heroProduct?.videoUrl;
  const trustLine = config.copy?.heroTrust?.join(' · ') || merchant.tagline;

  return (
    <section className="gs-hero">
      {stageImage && (
        <div className="gs-hero-bg">
          <StoreImage
            src={stageImage}
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="100vw"
            className="gs-hero-bg-media"
          />
          <div className="gs-hero-grad-1" />
          <div className="gs-hero-grad-2" />
        </div>
      )}

      <div className="gs-container gs-hero-grid">
        <div>
          {config.copy?.heroKicker && (
            <p className="gs-label-caps" style={{ color: 'rgba(255,255,255,0.65)', marginBottom: 16 }}>
              {config.copy.heroKicker}
            </p>
          )}
          <h1 className="gs-hero-title">{section.title || merchant.tagline}</h1>
          <p className="gs-hero-desc">{section.text || config.seo.description}</p>
          <div className="gs-hero-ctas">
            <Link href={path(basePath, '/shop')} className="gs-btn gs-btn-primary gs-btn-xl">
              {config.copy?.heroPrimaryCta || 'Explore Collection'}
              <ArrowRight size={16} />
            </Link>
            <Link href={path(basePath, '/about')} className="gs-hero-secondary-cta">
              {config.copy?.heroSecondaryCta || 'Discover the Brand'}
            </Link>
          </div>
          {trustLine && <p className="gs-hero-trust">{trustLine}</p>}
        </div>

        {stageImage && (
          <div className="gs-hero-stage">
            <StoreMedia
              image={stageImage}
              videoUrl={stageVideo}
              alt={section.title || merchant.name}
              motion={config.tokens.motion}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 45vw"
              style={{ objectFit: 'cover' }}
            />
          </div>
        )}
      </div>
    </section>
  );
}

function CollectionsSection({
  section,
  collections,
  products,
  config,
  basePath,
}: {
  section: SectionConfig;
  collections: Collection[];
  products: Product[];
  config: StorefrontConfig;
  basePath: string;
}) {
  if (!collections.length) return null;

  return (
    <section id="categories" className="gs-container gs-section">
      <SectionHeader
        label={config.copy?.collectionsEyebrow || 'Explore'}
        title={section.title || 'Shop by category'}
        description={section.text}
        href={path(basePath, '/shop')}
        linkLabel="All products"
      />
      <div className="gs-bento">
        {collections.slice(0, 7).map((c, i) => {
          const count = c.itemCount ?? products.filter((p) => p.collectionId === c.id).length;
          return (
            <div key={c.id} className={`gs-bento-item-${i}`}>
              <Link href={path(basePath, `/shop?category=${c.slug}`)} className="gs-cat-card">
                <StoreImage
                  src={c.image}
                  alt={c.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="gs-cat-card-img"
                />
                <div className="gs-cat-card-grad" />
                <div className="gs-cat-card-body">
                  <div>
                    <p className="gs-cat-card-count">{count} products</p>
                    <h3 className="gs-cat-card-name">{c.name}</h3>
                  </div>
                  <span className="gs-cat-card-arrow">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FeaturedSection({
  section,
  products,
  collections,
  config,
  basePath,
}: {
  section: SectionConfig;
  products: Product[];
  collections: Collection[];
  config: StorefrontConfig;
  basePath: string;
}) {
  const featured = products.filter((p) => p.featured).slice(0, 8);
  const items = featured.length ? featured : products.slice(0, 8);
  if (!items.length) return null;

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container">
        <SectionHeader
          label={config.copy?.featuredEyebrow || 'The Collection'}
          title={section.title || 'Featured products'}
          description={section.text}
          href={path(basePath, '/shop')}
          linkLabel="Shop all"
        />
        <div className="gs-grid">
          {items.map((p, i) => (
            <GadjetProductCard
              key={p.id}
              product={p}
              collection={collections.find((c) => c.id === p.collectionId)}
              basePath={basePath}
              eager={i < 4}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function ShowcaseSection({
  section,
  products,
  config,
  basePath,
}: {
  section: SectionConfig;
  products: Product[];
  config: StorefrontConfig;
  basePath: string;
}) {
  const product =
    (section.productId && products.find((p) => p.id === section.productId)) ||
    products.find((p) => p.featured) ||
    products[0];
  if (!product) return null;

  const specs = (product.details?.attributes || []).slice(0, 4);
  const image = section.image || product.image;
  const videoUrl = section.videoUrl || product.videoUrl;

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container gs-showcase-grid">
        <div className="gs-showcase-visual">
          <StoreMedia
            image={image}
            videoUrl={videoUrl}
            alt={product.name}
            motion={config.tokens.motion}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            style={{ objectFit: 'cover' }}
          />
        </div>

        <div>
          <p className="gs-label-caps" style={{ color: 'var(--gs-accent)', marginBottom: 12 }}>
            {config.copy?.showcaseEyebrow || 'Flagship'}
          </p>
          <h2 style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', fontWeight: 700, lineHeight: 1.05 }}>
            {section.title || product.name}
          </h2>
          {product.presentation?.subtitle && (
            <p style={{ marginTop: 12, fontFamily: 'var(--gs-font-display)', fontSize: 20, fontWeight: 500, color: 'var(--gs-accent)' }}>
              {product.presentation.subtitle}
            </p>
          )}
          <p style={{ marginTop: 20, maxWidth: '32rem', fontSize: 15, lineHeight: 1.65, color: 'var(--gs-ink-muted)' }}>
            {section.text || product.description}
          </p>

          {specs.length > 0 && (
            <dl className="gs-showcase-specs">
              {specs.map((s) => (
                <div key={s.key}>
                  <dt className="gs-label-caps" style={{ fontSize: 11 }}>{s.label}</dt>
                  <dd style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 600, color: 'var(--gs-ink)' }}>{s.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
            <span className="gs-tabular" style={{ fontFamily: 'var(--gs-font-display)', fontSize: 30, fontWeight: 700 }}>
              {formatMinorAmount(product.priceMinor, product.currency)}
            </span>
            <Link href={path(basePath, `/products/${product.slug}`)} className="gs-btn gs-btn-primary gs-btn-lg">
              Explore Product <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function NewArrivalsSection({
  section,
  products,
  collections,
  config,
  basePath,
}: {
  section: SectionConfig;
  products: Product[];
  collections: Collection[];
  config: StorefrontConfig;
  basePath: string;
}) {
  const newOnes = products.filter((p) => p.presentation?.newArrival);
  const items = newOnes.length ? newOnes : products.slice(0, 8);
  if (!items.length) return null;

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container">
        <SectionHeader
          label={config.copy?.newArrivalsEyebrow || 'Just landed'}
          title={section.title || 'New arrivals'}
          description={section.text}
          href={path(basePath, '/shop?sort=newest')}
          linkLabel="View all"
        />
      </div>
      <GadjetHorizontalRail products={items} collections={collections} basePath={basePath} />
    </section>
  );
}

function EditorialSection({
  section,
  config,
  basePath,
}: {
  section: SectionConfig;
  config: StorefrontConfig;
  basePath: string;
}) {
  const edits = config.editorialCollections || [];
  if (!edits.length) return null;

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container">
        <SectionHeader
          label={config.copy?.editorialEyebrow || 'Curated Edits'}
          title={section.title || 'Curated collections'}
          description={section.text}
          href={path(basePath, '/shop')}
        />
        <div className="gs-bento">
          {edits.slice(0, 4).map((edit, i) => (
            <div key={edit.collectionId} className={`gs-bento-item-${i}`}>
              <Link href={path(basePath, `/shop?category=${edit.collectionId}`)} className="gs-cat-card">
                <StoreImage src={edit.image} alt={edit.title} fill sizes="(max-width: 1024px) 100vw, 50vw" className="gs-cat-card-img" />
                <div className="gs-cat-card-grad" />
                <div className="gs-cat-card-body">
                  <div>
                    <p className="gs-cat-card-count">{edit.tag}</p>
                    <h3 className="gs-cat-card-name">{edit.title}</h3>
                  </div>
                  <span className="gs-cat-card-arrow">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BenefitsSection({
  section,
  merchant,
  config,
}: {
  section: SectionConfig;
  merchant: Merchant;
  config: StorefrontConfig;
}) {
  const benefits = config.benefits || [];
  if (!benefits.length) return null;
  const icons = [Cpu, Sparkles, Gem, Leaf];

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container">
        <SectionHeader
          label={config.copy?.benefitsEyebrow || `Why ${merchant.name}`}
          title={section.title || 'Engineered differently. Deliberately.'}
          description={section.text}
        />
        <div className="gs-pillars">
          {benefits.slice(0, 4).map((b, i) => {
            const Icon = icons[i % icons.length];
            return (
              <div key={b.title} className="gs-pillar-card">
                <Icon size={20} style={{ color: 'var(--gs-accent)' }} />
                <h3 style={{ marginTop: 20, fontSize: 18, fontWeight: 600 }}>{b.title}</h3>
                <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6, color: 'var(--gs-ink-muted)' }}>
                  {b.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StorySection({
  section,
  merchant,
  config,
  basePath,
}: {
  section: SectionConfig;
  merchant: Merchant;
  config: StorefrontConfig;
  basePath: string;
}) {
  const image = section.image || config.copy?.about?.image;
  const points = config.copy?.storyPoints || [];

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container gs-story-grid">
        {image && (
          <div className="gs-story-media">
            <StoreMedia
              image={image}
              videoUrl={section.videoUrl}
              alt={section.title || merchant.name}
              motion={config.tokens.motion}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              style={{ objectFit: 'cover' }}
            />
          </div>
        )}
        <div>
          {config.copy?.storyEyebrow && (
            <p className="gs-label-caps" style={{ marginBottom: 10 }}>{config.copy.storyEyebrow}</p>
          )}
          <h2 className="gs-section-title">{section.title || `About ${merchant.name}`}</h2>
          <p style={{ marginTop: 20, fontSize: 15, lineHeight: 1.7, color: 'var(--gs-ink-muted)' }}>
            {section.text || merchant.about}
          </p>
          {points.length > 0 && (
            <div className="gs-story-metrics">
              {points.slice(0, 3).map((pt) => (
                <div key={pt.title}>
                  <p className="gs-tabular" style={{ fontFamily: 'var(--gs-font-display)', fontSize: 26, fontWeight: 700 }}>
                    {pt.title}
                  </p>
                  <p style={{ marginTop: 4, fontSize: 12, color: 'var(--gs-ink-muted)' }}>{pt.text}</p>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 32 }}>
            <Link href={path(basePath, '/about')} className="gs-btn gs-btn-secondary gs-btn-lg">
              Discover the Brand
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function PromoSection({
  section,
  products,
  basePath,
}: {
  section: SectionConfig;
  products: Product[];
  basePath: string;
}) {
  const bg = section.image || products[0]?.image;
  return (
    <section className="gs-container" style={{ paddingBlock: 64 }}>
      <div className="gs-promo-box">
        {bg && (
          <>
            <StoreImage
              src={bg}
              alt=""
              aria-hidden="true"
              fill
              sizes="100vw"
              style={{ objectFit: 'cover', opacity: 0.3 }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, #0a0a0c 0%, rgba(10,10,12,0.8) 55%, rgba(10,10,12,0.4) 100%)',
              }}
            />
          </>
        )}
        <div className="gs-promo-content">
          <h2 style={{ maxWidth: 760, marginInline: 'auto', fontSize: 'clamp(1.875rem, 4vw, 3.5rem)', fontWeight: 700, lineHeight: 1.05, color: '#ffffff' }}>
            {section.title || 'The next generation has arrived.'}
          </h2>
          {section.text && (
            <p style={{ maxWidth: 560, margin: '20px auto 0', fontSize: 16, lineHeight: 1.6, color: 'rgba(255,255,255,0.72)' }}>
              {section.text}
            </p>
          )}
          <div style={{ marginTop: 32 }}>
            <Link href={path(basePath, '/shop?sort=newest')} className="gs-btn gs-btn-primary gs-btn-xl">
              Shop New Arrivals <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function ReviewsSection({ section, merchant }: { section: SectionConfig; merchant: Merchant }) {
  const items = merchant.testimonials || [];
  if (!items.length) return null;

  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container">
        <SectionHeader title={section.title || 'Customer stories'} description={section.text} />
        <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {items.slice(0, 3).map((t) => (
            <article
              key={t.id}
              style={{
                borderRadius: 'var(--gs-radius-panel)',
                border: '1px solid var(--gs-line)',
                background: 'var(--gs-surface)',
                padding: 24,
              }}
            >
              <div style={{ display: 'flex', gap: 2, color: 'var(--gs-warning)' }}>
                {Array.from({ length: Math.round(t.rating) }).map((_, i) => (
                  <Star key={i} size={14} fill="currentColor" strokeWidth={0} />
                ))}
              </div>
              <p style={{ marginTop: 14, fontSize: 14, lineHeight: 1.65, color: 'var(--gs-ink-soft)' }}>“{t.quote}”</p>
              <p style={{ marginTop: 16, fontSize: 13, fontWeight: 600 }}>{t.author}</p>
              <p style={{ fontSize: 12, color: 'var(--gs-ink-muted)' }}>{t.location}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function NewsletterSection({ section, config }: { section: SectionConfig; config: StorefrontConfig }) {
  return (
    <section className="gs-section gs-section-bordered">
      <div className="gs-container" style={{ maxWidth: 680, textAlign: 'center' }}>
        {config.copy?.newsletterEyebrow && (
          <p className="gs-label-caps" style={{ marginBottom: 10 }}>{config.copy.newsletterEyebrow}</p>
        )}
        <h2 className="gs-section-title" style={{ marginInline: 'auto' }}>
          {section.title || "Stay ahead of what's next."}
        </h2>
        {section.text && (
          <p className="gs-section-desc" style={{ marginInline: 'auto', marginBottom: 24 }}>
            {section.text}
          </p>
        )}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
          <GadjetNewsletterForm />
        </div>
      </div>
    </section>
  );
}

function Shop({
  plan,
  snapshot,
  basePath,
  demo,
  backendUrl,
}: {
  plan: PagePlan;
  snapshot: StorefrontSnapshot;
  basePath: string;
  demo: boolean;
  backendUrl: string;
}) {
  const params = new URLSearchParams(plan.route.query || '');
  const category = plan.route.kind === 'collection' ? plan.collection?.slug || '' : params.get('category') || '';

  return (
    <main className="gs-container" style={{ paddingBlock: 48 }}>
      <nav style={{ display: 'flex', gap: 8, fontSize: 13, color: 'var(--gs-ink-muted)', marginBottom: 24 }} aria-label="Breadcrumb">
        <Link href={path(basePath, '/')} style={{ textDecoration: 'none', color: 'inherit' }}>Home</Link>
        <span>/</span>
        <span style={{ color: 'var(--gs-ink)', fontWeight: 500 }}>
          {plan.route.kind === 'collection' ? plan.collection?.name : 'Shop'}
        </span>
      </nav>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 'clamp(1.875rem, 3.2vw, 2.5rem)', fontWeight: 600 }}>
          {plan.route.kind === 'collection' ? plan.collection?.name : snapshot.config.copy?.shopHeading || 'Shop All'}
        </h1>
        <p style={{ marginTop: 10, maxWidth: 560, fontSize: 14, lineHeight: 1.6, color: 'var(--gs-ink-muted)' }}>
          {plan.route.kind === 'collection'
            ? plan.collection?.description
            : snapshot.config.copy?.catalogDescription || snapshot.merchant.tagline}
        </p>
      </div>
      <GadjetCatalog
        products={snapshot.products}
        collections={snapshot.collections}
        storeId={snapshot.merchant.id}
        currency={snapshot.merchant.currency}
        basePath={basePath}
        demo={demo}
        backendUrl={backendUrl}
        initialCategory={category}
        initialSort={params.get('sort') || 'featured'}
        serverPageSize={catalogPageSizeFromQuery(plan.route.query || '')}
        initialQuery={params.get('q') || ''}
      />
    </main>
  );
}

function ProductPage({
  product,
  merchant,
  products,
  collections,
  motion,
  basePath,
  initialVariantId,
}: {
  product: Product;
  merchant: Merchant;
  products: Product[];
  collections: Collection[];
  motion?: 'full' | 'subtle' | 'none';
  basePath: string;
  initialVariantId?: string;
}) {
  const category = collections.find((c) => c.id === product.collectionId);
  const related = products
    .filter((p) => p.id !== product.id && p.collectionId === product.collectionId)
    .concat(products.filter((p) => p.id !== product.id && p.collectionId !== product.collectionId))
    .slice(0, 4);

  return (
    <main className="gs-container" style={{ paddingBlock: 48 }}>
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 13, color: 'var(--gs-ink-muted)', marginBottom: 28 }} aria-label="Breadcrumb">
        <Link href={path(basePath, '/')} style={{ textDecoration: 'none', color: 'inherit' }}>Home</Link>
        <span>/</span>
        <Link href={path(basePath, '/shop')} style={{ textDecoration: 'none', color: 'inherit' }}>Shop</Link>
        <span>/</span>
        {category && (
          <>
            <Link href={path(basePath, `/shop?category=${category.slug}`)} style={{ textDecoration: 'none', color: 'inherit' }}>
              {category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span style={{ color: 'var(--gs-ink)', fontWeight: 500 }}>{product.name}</span>
      </nav>

      <div className="gs-pdp-grid">
        <GadjetProductGallery product={product} motion={motion} initialVariantId={initialVariantId} />
        <GadjetBuyBox
          product={product}
          merchant={merchant}
          collection={category}
          basePath={basePath}
          initialVariantId={initialVariantId}
        />
      </div>

      <GadjetProductTabs product={product} />

      {related.length > 0 && (
        <section style={{ marginTop: 80, borderTop: '1px solid var(--gs-line)', paddingTop: 56 }}>
          <SectionHeader label="You may also like" title="Related products" href={path(basePath, '/shop')} />
          <div className="gs-grid">
            {related.map((p) => (
              <GadjetProductCard
                key={p.id}
                product={p}
                collection={collections.find((c) => c.id === p.collectionId)}
                basePath={basePath}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function About({ merchant, config, basePath }: { merchant: Merchant; config: StorefrontConfig; basePath: string }) {
  const about = config.copy?.about;
  const pillars = about?.pillars || [];

  return (
    <main className="gs-container" style={{ paddingBlock: 56 }}>
      <div className="gs-story-grid">
        <div>
          <p className="gs-label-caps" style={{ marginBottom: 12 }}>Our story</p>
          <h1 style={{ fontSize: 'clamp(2.25rem, 4vw, 3rem)', fontWeight: 600, lineHeight: 1.05 }}>
            {about?.heading || merchant.tagline}
          </h1>
          <p style={{ marginTop: 24, fontSize: 15, lineHeight: 1.75, color: 'var(--gs-ink-soft)' }}>
            {merchant.about}
          </p>
          <div style={{ marginTop: 28 }}>
            <Link href={path(basePath, '/shop')} className="gs-btn gs-btn-primary gs-btn-lg">
              Shop the collection <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        {about?.image && (
          <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 'var(--gs-radius-panel)', aspectRatio: '6 / 7', background: 'var(--gs-surface-2)' }}>
            <StoreImage src={about.image} alt={merchant.name} fill sizes="(max-width: 1024px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
          </div>
        )}
      </div>

      {pillars.length > 0 && (
        <section style={{ marginTop: 80 }}>
          <SectionHeader label="What we believe" title="Our principles" align="center" />
          <div style={{ display: 'grid', gap: 32, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            {pillars.map((p) => (
              <div key={p.title}>
                <h3 style={{ fontSize: 20, fontWeight: 600 }}>{p.title}</h3>
                <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.65, color: 'var(--gs-ink-soft)' }}>{p.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Contact({ merchant, config, basePath }: { merchant: Merchant; config: StorefrontConfig; basePath: string }) {
  return (
    <main className="gs-container" style={{ paddingBlock: 56 }}>
      <div style={{ display: 'grid', gap: 48, gridTemplateColumns: 'minmax(0, 1fr) min(360px, 100%)' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.875rem, 3.2vw, 2.5rem)', fontWeight: 600 }}>
            {config.copy?.contactHeading || "We're here to help"}
          </h1>
          <p style={{ marginTop: 12, maxWidth: 560, fontSize: 15, lineHeight: 1.65, color: 'var(--gs-ink-soft)' }}>
            {config.copy?.contactSubtitle || `Questions about an order or product? Send a note to the ${merchant.name} care team.`}
          </p>
          <GadjetContactForm />
        </div>
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ borderRadius: 'var(--gs-radius-panel)', border: '1px solid var(--gs-line)', background: 'var(--gs-surface)', padding: 24 }}>
            <h2 className="gs-label-caps" style={{ marginBottom: 14 }}>Direct line</h2>
            <p style={{ fontSize: 14, color: 'var(--gs-ink-soft)' }}>
              Email:{' '}
              <a href={`mailto:${merchant.email}`} style={{ color: 'var(--gs-accent)', fontWeight: 500, textDecoration: 'none' }}>
                {merchant.email}
              </a>
            </p>
            {merchant.phone && (
              <p style={{ marginTop: 8, fontSize: 14, color: 'var(--gs-ink-soft)' }}>
                Phone: <strong style={{ color: 'var(--gs-ink)' }}>{merchant.phone}</strong>
              </p>
            )}
            {merchant.location && (
              <p style={{ marginTop: 8, fontSize: 14, color: 'var(--gs-ink-soft)' }}>Location: {merchant.location}</p>
            )}
          </div>
          <div style={{ borderRadius: 'var(--gs-radius-panel)', border: '1px solid var(--gs-line)', background: 'var(--gs-surface)', padding: 24 }}>
            <h2 className="gs-label-caps" style={{ marginBottom: 14 }}>Quick links</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link href={path(basePath, '/shop')} className="gs-footer-link">Shop all products</Link>
              <Link href={path(basePath, '/track-order')} className="gs-footer-link">Track order</Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function SearchPage({
  plan,
  snapshot,
  basePath,
}: {
  plan: PagePlan;
  snapshot: StorefrontSnapshot;
  basePath: string;
}) {
  const query = plan.route.query || '';
  const results = query ? searchProducts(snapshot.products, snapshot.collections, query) : snapshot.products;

  return (
    <main className="gs-container" style={{ paddingBlock: 56 }}>
      <p className="gs-label-caps">Search</p>
      <h1 style={{ marginTop: 8, fontSize: 'clamp(1.875rem, 3.2vw, 2.5rem)', fontWeight: 600 }}>
        {query ? `Results for “${query}”` : 'Search catalog'}
      </h1>
      <p style={{ marginTop: 8, marginBottom: 32, fontSize: 14, color: 'var(--gs-ink-muted)' }}>
        {results.length} {results.length === 1 ? 'product' : 'products'} found
      </p>
      <div className="gs-grid">
        {results.map((p) => (
          <GadjetProductCard
            key={p.id}
            product={p}
            collection={snapshot.collections.find((c) => c.id === p.collectionId)}
            basePath={basePath}
          />
        ))}
      </div>
    </main>
  );
}

function GadjetFooter({
  merchant,
  collections,
  config,
  basePath,
}: {
  merchant: Merchant;
  collections: Collection[];
  config: StorefrontConfig;
  basePath: string;
}) {
  const badges = [
    { icon: Truck, label: 'Fast insured shipping' },
    { icon: RefreshCcw, label: 'Easy returns' },
    { icon: ShieldCheck, label: 'Quality guaranteed' },
    { icon: Lock, label: 'Secure checkout' },
  ];

  return (
    <footer className="gs-footer">
      <div className="gs-container" style={{ paddingBlock: 64 }}>
        <div className="gs-footer-top">
          <div>
            <p className="gs-brand-text" style={{ fontSize: 24 }}>{merchant.logoText}</p>
            <h2 style={{ marginTop: 24, fontSize: 'clamp(1.75rem, 2.8vw, 2.25rem)', fontWeight: 600 }}>
              Stay ahead of what&apos;s next.
            </h2>
            <p style={{ marginTop: 12, maxWidth: 420, fontSize: 14, lineHeight: 1.65, color: 'var(--gs-ink-muted)' }}>
              {config.copy?.footerDescription || merchant.tagline}
            </p>
            <div style={{ marginTop: 24 }}>
              <GadjetNewsletterForm />
            </div>
          </div>

          <div className="gs-footer-cols">
            <div>
              <p className="gs-label-caps" style={{ marginBottom: 16 }}>Shop</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <li><Link href={path(basePath, '/shop')} className="gs-link-underline gs-footer-link">All Products</Link></li>
                <li><Link href={path(basePath, '/shop?sort=newest')} className="gs-link-underline gs-footer-link">New Arrivals</Link></li>
                <li><Link href={path(basePath, '/favorites')} className="gs-link-underline gs-footer-link">Wishlist</Link></li>
                <li><Link href={path(basePath, '/cart')} className="gs-link-underline gs-footer-link">Bag</Link></li>
              </ul>
            </div>

            <div>
              <p className="gs-label-caps" style={{ marginBottom: 16 }}>Categories</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {collections.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <Link href={path(basePath, `/shop?category=${c.slug}`)} className="gs-link-underline gs-footer-link">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="gs-label-caps" style={{ marginBottom: 16 }}>Support</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <li><Link href={path(basePath, '/track-order')} className="gs-link-underline gs-footer-link">Track Order</Link></li>
                <li><Link href={path(basePath, '/contact')} className="gs-link-underline gs-footer-link">Contact</Link></li>
                {merchant.policies.shipping && (
                  <li><Link href={path(basePath, '/policies/shipping')} className="gs-link-underline gs-footer-link">Shipping</Link></li>
                )}
                {merchant.policies.returns && (
                  <li><Link href={path(basePath, '/policies/returns')} className="gs-link-underline gs-footer-link">Returns</Link></li>
                )}
              </ul>
            </div>

            <div>
              <p className="gs-label-caps" style={{ marginBottom: 16 }}>Company</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <li><Link href={path(basePath, '/about')} className="gs-link-underline gs-footer-link">About</Link></li>
                {merchant.policies.privacy && (
                  <li><Link href={path(basePath, '/policies/privacy')} className="gs-link-underline gs-footer-link">Privacy</Link></li>
                )}
                {merchant.policies.terms && (
                  <li><Link href={path(basePath, '/policies/terms')} className="gs-link-underline gs-footer-link">Terms</Link></li>
                )}
                <li style={{ paddingTop: 8, fontSize: 12, color: 'var(--gs-ink-muted)', lineHeight: 1.5 }}>
                  {merchant.email}
                  {merchant.phone && (
                    <>
                      <br />
                      {merchant.phone}
                    </>
                  )}
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 64, borderTop: '1px solid var(--gs-line)', paddingTop: 32 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexWrap: 'wrap', gap: '12px 32px' }}>
              {badges.map((b) => (
                <li key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--gs-ink-muted)' }}>
                  <b.icon size={15} />
                  {b.label}
                </li>
              ))}
            </ul>
            {merchant.social && merchant.social.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {merchant.social.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gs-footer-link"
                    style={{ fontSize: 12 }}
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: 28,
              borderTop: '1px solid var(--gs-line)',
              paddingTop: 24,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              fontSize: 12,
              color: 'var(--gs-ink-muted)',
            }}
          >
            <span>© {new Date().getFullYear()} {merchant.name}. {config.copy?.footerCopyrightNote || 'All rights reserved.'}</span>
            {config.copy?.footerLocations && <span>{config.copy.footerLocations}</span>}
          </div>
        </div>
      </div>
    </footer>
  );
}
