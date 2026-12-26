import Link from 'next/link';
import '../../ui/modern-care.css';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Feather,
  Heart,
  HeartHandshake,
  Instagram,
  Facebook,
  Leaf,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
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
import { CartPage, CheckoutPage, ConfirmationPage, TrackingPage } from '../../ui/commerce';
import { StoreImage } from '../../ui/StoreImage';
import { StoreMedia } from '../../ui/shared/StoreMedia';
import {
  Catalog,
  FavoritesPage,
  ModernCareHeader,
  NewsletterForm,
  ProductCard,
  ProductDetailView,
} from '../../ui/ModernCareClient';
import { extractVariantParam } from '../../product-variants';
import { catalogPageSizeFromQuery } from '../../catalog-loader';
import { searchProducts } from '../../search-products';

const path = (base: string, part: string) => `${base}${part === '/' ? '' : part}` || '/';

function mcStyle(tokens: DesignTokens): CSSProperties {
  return {
    '--mc-page': tokens.background,
    '--mc-surface': tokens.surface,
    '--mc-soft': tokens.secondary,
    '--mc-ink': tokens.text,
    '--mc-muted': tokens.muted,
    '--mc-border': tokens.border,
    '--mc-accent': tokens.accent,
    '--mc-accent-hover': tokens.hover,
    '--mc-dark': tokens.primary,
    '--mc-display':
      tokens.displayFont === 'serif'
        ? '"Playfair Display", "Cormorant Garamond", Georgia, serif'
        : tokens.displayFont === 'rounded'
          ? '"Trebuchet MS", sans-serif'
          : 'Arial, sans-serif',
    '--mc-body': tokens.bodyFont === 'serif' ? 'Georgia, serif' : '"Plus Jakarta Sans", Arial, sans-serif',
    '--mc-radius': tokens.radius === 'soft' ? '24px' : '5px',
    '--mc-pill': tokens.buttonShape === 'square' ? '4px' : tokens.buttonShape === 'rounded' ? '12px' : '999px',
    '--mc-space': tokens.density === 'compact' ? '64px' : '88px',
    '--mc-width': tokens.containerWidth === 'wide' ? '1440px' : '1280px',
    '--mc-gap': tokens.gridGap === 'compact' ? '18px' : '28px',
  } as CSSProperties;
}

export function ModernCareStorefront({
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
    <div className="mc" style={mcStyle(config.tokens)}>
      <ModernCareHeader
        merchant={merchant}
        collections={snapshot.collections}
        products={snapshot.products}
        announcements={config.announcements || []}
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
          basePath={basePath}
          initialVariantId={extractVariantParam(plan.route.query || '')}
        />
      )}
      {plan.route.kind === 'about' && <About merchant={merchant} config={config} basePath={basePath} />}
      {plan.route.kind === 'contact' && <Contact merchant={merchant} config={config} />}
      {plan.route.kind === 'search' && <SearchPage plan={plan} snapshot={snapshot} basePath={basePath} />}
      {plan.route.kind === 'favorites' && (
        <FavoritesPage
          storeId={merchant.id}
          products={snapshot.products}
          collections={snapshot.collections}
          basePath={basePath}
          copy={config.copy}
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
        <SimplePage eyebrow="Store Policy" title={plan.title}>
          <p>{plan.policy}</p>
        </SimplePage>
      )}
      <Footer merchant={merchant} config={config} collections={snapshot.collections} basePath={basePath} demo={demo} />
    </div>
  );
}

function Heading({
  eyebrow,
  title,
  text,
  aside,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  aside?: ReactNode;
  centered?: boolean;
}) {
  return (
    <div className={`mc-section-heading ${centered ? 'mc-centered' : ''}`}>
      <div>
        <span className="mc-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {text && <p>{text}</p>}
      {aside}
    </div>
  );
}

function Home({ snapshot, plan, basePath }: { snapshot: StorefrontSnapshot; plan: PagePlan; basePath: string }) {
  return (
    <main>
      {plan.sections.map((item) => {
        if (item.kind === 'hero')
          return <Hero key={item.id} item={item} merchant={snapshot.merchant} config={snapshot.config} basePath={basePath} />;
        if (item.kind === 'collections')
          return <Categories key={item.id} item={item} collections={plan.collections} basePath={basePath} />;
        if (item.kind === 'featured')
          return (
            <Featured
              key={item.id}
              item={item}
              products={plan.products}
              collections={plan.collections}
              basePath={basePath}
            />
          );
        if (item.kind === 'story')
          return <Story key={item.id} item={item} merchant={snapshot.merchant} config={snapshot.config} basePath={basePath} />;
        if (item.kind === 'editorial') return <Editorial key={item.id} item={item} snapshot={snapshot} basePath={basePath} />;
        if (item.kind === 'benefits')
          return <Benefits key={item.id} item={item} benefits={snapshot.config.benefits || []} />;
        if (item.kind === 'reviews')
          return <Reviews key={item.id} item={item} merchant={snapshot.merchant} basePath={basePath} />;
        if (item.kind === 'newsletter') return <Newsletter key={item.id} item={item} config={snapshot.config} />;
        if (item.kind === 'announcement')
          return (
            <p key={item.id} className="mc-home-announcement">
              {item.text}
            </p>
          );
        return null;
      })}
    </main>
  );
}

function Hero({
  item,
  merchant,
  config,
  basePath,
}: {
  item: SectionConfig;
  merchant: Merchant;
  config: StorefrontConfig;
  basePath: string;
}) {
  if (!item.image) return null;
  return (
    <section className="mc-hero-shell">
      <div className="mc-wrap">
        <div className="mc-hero">
          <StoreMedia
            image={item.image}
            videoUrl={item.videoUrl}
            motion={config.tokens.motion}
            alt={item.title || merchant.name}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
          />
          <div className="mc-hero-shade" />
          <div className="mc-hero-content">
            <span className="mc-hero-kicker">
              <Sparkles size={15} /> {config.copy?.heroKicker || merchant.name}
            </span>
            <h1>{item.title}</h1>
            <p>{item.text}</p>
            <div className="mc-hero-ctas">
              <Link className="mc-button mc-button-ivory" href={path(basePath, '/shop')}>
                {config.copy?.heroPrimaryCta || 'Shop now'} <ArrowRight size={17} />
              </Link>
              <Link className="mc-button mc-button-glass" href={path(basePath, '/shop?sort=newest')}>
                {config.copy?.heroSecondaryCta || 'New arrivals'}
              </Link>
            </div>
            {Boolean(config.copy?.heroTrust?.length) && (
              <div className="mc-hero-trust">
                {config.copy!.heroTrust!.map((point, index) => (
                  <span key={point}>
                    {index === 0 ? <Leaf size={15} /> : index === 1 ? <ShieldCheck size={15} /> : null}
                    {point}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Categories({
  item,
  collections,
  basePath,
}: {
  item: SectionConfig;
  collections: Collection[];
  basePath: string;
}) {
  return (
    <section className="mc-section">
      <div className="mc-wrap">
        <Heading eyebrow="Collections" title={item.title || 'Shop by Category'} text={item.text} />
        <div className="mc-category-grid">
          {collections.slice(0, 6).map((category) => (
            <Link className="mc-category-card" key={category.id} href={path(basePath, `/shop?category=${category.slug}`)}>
              <StoreImage
                src={category.image}
                alt={category.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
              <div className="mc-card-shade" />
              <div className="mc-category-copy">
                <span>{category.itemCount || 0} Items</span>
                <h3>{category.name}</h3>
                <p>{category.description}</p>
                <div>
                  Shop now <ArrowRight size={16} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Featured({
  item,
  products,
  collections,
  basePath,
}: {
  item: SectionConfig;
  products: Product[];
  collections: Collection[];
  basePath: string;
}) {
  return (
    <section className="mc-section mc-section-soft">
      <div className="mc-wrap">
        <Heading
          eyebrow="Featured"
          title={item.title || 'Featured Products'}
          aside={
            <Link className="mc-heading-link" href={path(basePath, '/shop')}>
              View all products <ArrowRight size={16} />
            </Link>
          }
        />
        <div className="mc-product-grid">
          {products.slice(0, 4).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              collection={collections.find((collection) => collection.id === product.collectionId)}
              basePath={basePath}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function Story({
  item,
  merchant,
  config,
  basePath,
}: {
  item: SectionConfig;
  merchant: Merchant;
  config: StorefrontConfig;
  basePath: string;
}) {
  const points = config.copy?.storyPoints || [];
  const storyImage = item.image || config.homepage.find((entry) => entry.kind === 'hero')?.image;
  return (
    <section className="mc-section">
      <div className="mc-wrap mc-story-grid">
        {storyImage && (
          <div className="mc-story-image">
            <StoreMedia
              image={storyImage}
              videoUrl={item.videoUrl}
              motion={config.tokens.motion}
              alt={item.title || merchant.name}
              fill
              sizes="(max-width: 1024px) 100vw, 55vw"
            />
            <div className="mc-story-note">
              <span>
                <Heart size={21} fill="currentColor" />
              </span>
              <div>
                <strong>{merchant.name}</strong>
                <small>{merchant.tagline}</small>
              </div>
            </div>
          </div>
        )}
        <div className="mc-story-copy">
          <span className="mc-eyebrow">{config.copy?.storyEyebrow || 'Our Story'}</span>
          <h2>{item.title}</h2>
          <p className="mc-story-lead">{item.text}</p>
          <p>{merchant.about}</p>
          {points.length > 0 && (
            <div className="mc-story-points">
              {points.slice(0, 2).map((point, index) => (
                <div key={point.title}>
                  {index === 0 ? <Feather size={20} /> : <ShieldCheck size={20} />}
                  <span>
                    <strong>{point.title}</strong>
                    <small>{point.text}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
          <Link className="mc-button mc-button-dark" href={path(basePath, '/about')}>
            Discover our story <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function Editorial({ item, snapshot, basePath }: { item: SectionConfig; snapshot: StorefrontSnapshot; basePath: string }) {
  const configured = snapshot.config.editorialCollections || [];
  const cards = configured.length
    ? configured
        .map((entry) => ({
          ...entry,
          collection: snapshot.collections.find((collection) => collection.id === entry.collectionId),
        }))
        .filter((entry) => entry.collection)
    : snapshot.collections.map((collection) => ({
        title: collection.name,
        description: collection.description,
        image: collection.image,
        tag: 'Collection',
        itemCount: collection.itemCount,
        collection,
      }));
  if (!cards.length) return null;
  return (
    <section className="mc-section">
      <div className="mc-wrap">
        <Heading eyebrow={snapshot.config.copy?.editorialEyebrow || 'Editorial'} title={item.title || 'Curated Collections'} text={item.text} centered />
        <div className="mc-editorial-grid">
          {cards.slice(0, 5).map((card, index) => (
            <Link
              className={`mc-editorial-card mc-editorial-${index}`}
              key={`${card.collection?.id}-${index}`}
              href={path(basePath, `/shop?category=${card.collection?.slug}`)}
            >
              <StoreImage src={card.image} alt={card.title} fill sizes="(max-width: 700px) 100vw, 50vw" />
              <div className="mc-card-shade" />
              <div className="mc-editorial-copy">
                <span>
                  {card.tag}
                  {index < 2 && card.itemCount ? ` • ${card.itemCount} Items` : ''}
                </span>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
                <div>
                  Explore collection <ArrowRight size={15} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Benefits({ item, benefits }: { item: SectionConfig; benefits: { title: string; description: string }[] }) {
  if (!benefits.length) return null;
  const icons = [CheckCircle2, ShieldCheck, PackageCheck, HeartHandshake];
  return (
    <section className="mc-section mc-section-soft">
      <div className="mc-wrap">
        <Heading eyebrow="Why Shop With Us" title={item.title || 'Why Shop With Us'} text={item.text} centered />
        <div className="mc-benefit-grid">
          {benefits.slice(0, 4).map((benefit, index) => {
            const Icon = icons[index];
            return (
              <div className="mc-benefit" key={benefit.title}>
                <span className="mc-benefit-icon">
                  <Icon size={22} />
                </span>
                <div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </div>
                <small>0{index + 1} / STANDARD</small>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Reviews({ item, merchant, basePath }: { item: SectionConfig; merchant: Merchant; basePath: string }) {
  if (!merchant.testimonials?.length) return null;
  return (
    <section className="mc-section">
      <div className="mc-wrap">
        <Heading eyebrow="Customer Reviews" title={item.title || 'What Customers Say'} text={item.text} centered />
        <div className="mc-review-grid">
          {merchant.testimonials.slice(0, 4).map((review) => (
            <blockquote className="mc-review" key={review.id}>
              <div className="mc-review-top">
                <span aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: Math.min(5, review.rating) }, (_, index) => (
                    <Star key={index} size={16} fill="currentColor" />
                  ))}
                </span>
                {review.verified && (
                  <small>
                    <Check size={13} /> Verified Buyer
                  </small>
                )}
              </div>
              <p>“{review.quote}”</p>
              <footer>
                <div>
                  {review.avatar && <StoreImage src={review.avatar} alt={review.author} width={40} height={40} />}
                  <span>
                    <strong>{review.author}</strong>
                    <small>
                      {review.role} • {review.location}
                    </small>
                  </span>
                </div>
                {review.productSlug && <Link href={path(basePath, `/products/${review.productSlug}`)}>Re: {review.productName}</Link>}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

function Newsletter({ item, config }: { item: SectionConfig; config: StorefrontConfig }) {
  return (
    <section className="mc-section mc-newsletter-shell">
      <div className="mc-wrap">
        <div className="mc-newsletter">
          <span className="mc-eyebrow">{config.copy?.newsletterEyebrow || 'Newsletter'}</span>
          <h2>{item.title}</h2>
          <p>{item.text}</p>
          <NewsletterForm />
          <small>Stay up to date with new arrivals and updates.</small>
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
    <main className="mc-wrap mc-shop">
      <div className="mc-shop-heading">
        <span className="mc-shop-kicker">
          <Sparkles size={15} /> {snapshot.config.copy?.shopKicker || snapshot.merchant.name}
        </span>
        <h1>{plan.route.kind === 'collection' ? plan.collection?.name : snapshot.config.copy?.shopHeading || 'All Products'}</h1>
        <p>
          {plan.route.kind === 'collection'
            ? plan.collection?.description
            : snapshot.config.copy?.catalogDescription || snapshot.config.seo.description}
        </p>
      </div>
      <Catalog
        products={snapshot.products}
        collections={snapshot.collections}
        basePath={basePath}
        storeId={snapshot.merchant.id}
        currency={snapshot.merchant.currency}
        demo={demo}
        backendUrl={backendUrl}
        initialCategory={category}
        initialSort={params.get('sort') || 'featured'}
        serverPageSize={catalogPageSizeFromQuery(plan.route.query || '')}
        initialQuery={params.get('q') || ''}
        filterNote={snapshot.config.copy?.filterNote}
      />
    </main>
  );
}

function ProductAccordions({ product }: { product: Product }) {
  const details = product.details;
  const presentation = product.presentation;
  const highlights = details?.highlights?.length ? details.highlights : presentation?.features;
  const attributes = details?.attributes || [];
  const sections = (details?.sections || []).filter((s) => s.body || s.items?.length || s.table?.rows?.length);
  const faqs = details?.faqs || [];

  const groupedAttrs = new Map<string, typeof attributes>();
  for (const attr of attributes) {
    const groupName = attr.group || 'Specifications';
    if (!groupedAttrs.has(groupName)) groupedAttrs.set(groupName, []);
    groupedAttrs.get(groupName)!.push(attr);
  }

  const hasOverview = Boolean(product.description || highlights?.length);
  const hasAttrs = groupedAttrs.size > 0;
  const hasFallbackMaterials = !details && Boolean(presentation?.materials || presentation?.careInstructions);
  const hasFallbackCerts = !details && Boolean(presentation?.certifications?.length);

  if (!hasOverview && !hasAttrs && !hasFallbackMaterials && !hasFallbackCerts && !sections.length && !faqs.length) {
    return null;
  }

  return (
    <div className="mc-detail-accordions">
      {hasOverview && (
        <details open>
          <summary>Overview &amp; Details</summary>
          {product.description && <p>{product.description}</p>}
          {Boolean(highlights?.length) && (
            <ul>
              {highlights!.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </details>
      )}
      {hasAttrs && (
        <details>
          <summary>Specifications</summary>
          {Array.from(groupedAttrs.entries()).map(([groupName, attrs]) => (
            <div key={groupName} className="mc-spec-group">
              {groupedAttrs.size > 1 && <h4>{groupName}</h4>}
              <dl className="mc-spec-list">
                {attrs.map((attr) => (
                  <div key={attr.key}>
                    <dt>{attr.label}</dt>
                    <dd>{attr.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </details>
      )}
      {hasFallbackMaterials && (
        <details>
          <summary>Materials &amp; care</summary>
          {presentation?.materials && <p>{presentation.materials}</p>}
          {presentation?.careInstructions && <p>{presentation.careInstructions}</p>}
        </details>
      )}
      {hasFallbackCerts && (
        <details>
          <summary>Standards &amp; certifications</summary>
          <ul>
            {presentation!.certifications!.map((certification) => (
              <li key={certification}>{certification}</li>
            ))}
          </ul>
        </details>
      )}
      {sections.map((section) => (
        <details key={section.title}>
          <summary>{section.title}</summary>
          {section.body && <p>{section.body}</p>}
          {Boolean(section.items?.length) && (
            <ul>
              {section.items!.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {Boolean(section.table?.rows?.length) && (
            <table className="mc-detail-table">
              {Boolean(section.table!.head?.length) && (
                <thead>
                  <tr>
                    {section.table!.head.map((headCell) => (
                      <th key={headCell}>{headCell}</th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {section.table!.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </details>
      ))}
      {Boolean(faqs.length) && (
        <details>
          <summary>Frequently Asked Questions</summary>
          <div className="mc-faq-list">
            {faqs.map((faq) => (
              <div key={faq.q}>
                <strong>{faq.q}</strong>
                <p>{faq.a}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function ProductPage({
  product,
  merchant,
  products,
  collections,
  basePath,
  initialVariantId,
}: {
  product: Product;
  merchant: Merchant;
  products: Product[];
  collections: Collection[];
  basePath: string;
  initialVariantId?: string;
}) {
  const category = collections.find((item) => item.id === product.collectionId);
  const details = product.presentation;
  const related = products
    .filter((item) => item.id !== product.id && item.collectionId === product.collectionId)
    .concat(products.filter((item) => item.id !== product.id && item.collectionId !== product.collectionId))
    .slice(0, 4);
  return (
    <main className="mc-wrap mc-product-page">
      <nav className="mc-breadcrumb" aria-label="Breadcrumb">
        <Link href={path(basePath, '/')}>Home</Link>
        <span>/</span>
        <Link href={path(basePath, '/shop')}>Shop</Link>
        <span>/</span>
        {category && (
          <>
            <Link href={path(basePath, `/shop?category=${category.slug}`)}>{category.name}</Link>
            <span>/</span>
          </>
        )}
        <strong>{product.name}</strong>
      </nav>
      <ProductDetailView
        product={product}
        merchant={merchant}
        category={category}
        basePath={basePath}
        initialVariantId={initialVariantId}
      >
        <ProductAccordions product={product} />
      </ProductDetailView>
      {Boolean(details?.reviews?.length) && (
        <section className="mc-detail-reviews" id="reviews">
          <Heading eyebrow="Customer Reviews" title="Customer reviews" />
          <div className="mc-review-grid">
            {details?.reviews?.map((review) => (
              <blockquote className="mc-review" key={review.id}>
                <div className="mc-review-top">
                  <span>
                    {Array.from({ length: Math.min(review.rating, 5) }, (_, i) => (
                      <Star key={i} size={16} fill="currentColor" />
                    ))}
                  </span>
                  {review.verified && (
                    <small>
                      <Check size={13} /> Verified Purchase
                    </small>
                  )}
                </div>
                <h3>{review.title}</h3>
                <p>“{review.comment}”</p>
                <footer>
                  <strong>{review.author}</strong>
                  <small>
                    {review.location} · {review.date}
                  </small>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}
      <section className="mc-related">
        <Heading eyebrow="Related" title="You may also like" />
        <div className="mc-product-grid">
          {related.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              collection={collections.find((c) => c.id === item.collectionId)}
              basePath={basePath}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

function About({ merchant, config, basePath }: { merchant: Merchant; config: StorefrontConfig; basePath: string }) {
  const copy = config.copy?.about;
  const icons = [Leaf, Award, ShieldCheck];
  const aboutImage = copy?.image || config.homepage.find((item) => item.kind === 'hero')?.image;
  return (
    <main className="mc-wrap mc-about">
      <div className="mc-about-head">
        <span className="mc-eyebrow">Our Story</span>
        <h1>{copy?.heading || `The story of ${merchant.name}`}</h1>
        <p>{merchant.about}</p>
      </div>
      {aboutImage && (
        <div className="mc-about-image">
          <StoreImage
            src={aboutImage}
            alt={copy?.heading || merchant.name}
            fill
            priority
            sizes="100vw"
          />
        </div>
      )}
      {Boolean(copy?.pillars.length) && (
        <div className="mc-about-pillars">
          {copy!.pillars.slice(0, 3).map((pillar, index) => {
            const Icon = icons[index];
            return (
              <div key={pillar.title}>
                <span>
                  <Icon size={24} />
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.text}</p>
              </div>
            );
          })}
        </div>
      )}
      {copy?.packaging && (
        <div className="mc-about-callout">
          <span className="mc-eyebrow">Packaging &amp; Care</span>
          <h2>{copy.packaging.title}</h2>
          <p>{copy.packaging.text}</p>
          <Link className="mc-button mc-button-dark" href={path(basePath, '/shop')}>
            Shop all products <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </main>
  );
}

function Contact({ merchant, config }: { merchant: Merchant; config: StorefrontConfig }) {
  return (
    <SimplePage eyebrow="Contact" title={config.copy?.contactHeading || 'Get in touch'}>
      <p>{config.copy?.contactSubtitle || `Have a question about ${merchant.name}? Reach out to our team.`}</p>
      <div className="mc-contact-cards">
        <div>
          <Mail size={23} />
          <h2>Email</h2>
          <a href={`mailto:${merchant.email}`}>{merchant.email}</a>
        </div>
        {merchant.phone && (
          <div>
            <Phone size={23} />
            <h2>Phone</h2>
            <a href={`tel:${merchant.phone.replace(/[^+\d]/g, '')}`}>{merchant.phone}</a>
          </div>
        )}
        {merchant.location && (
          <div>
            <MapPin size={23} />
            <h2>Visit</h2>
            <p>{merchant.location}</p>
          </div>
        )}
      </div>
    </SimplePage>
  );
}

function SearchPage({ plan, snapshot, basePath }: { plan: PagePlan; snapshot: StorefrontSnapshot; basePath: string }) {
  const query = plan.route.query?.trim() || '';
  const matches = searchProducts(snapshot.products, snapshot.collections, query);
  return (
    <SimplePage eyebrow="Search" title="Search Products">
      <form className="mc-search-page-form" action={path(basePath, '/search')}>
        <Search size={19} />
        <input name="q" type="search" defaultValue={query} placeholder="What are you looking for?" required />
        <button type="submit" aria-label="Search">
          <ArrowRight size={18} />
        </button>
      </form>
      <p>{query ? `${matches.length} result${matches.length === 1 ? '' : 's'} for “${query}”` : 'Enter a product name to search.'}</p>
      {matches.length > 0 && (
        <div className="mc-product-grid">
          {matches.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              collection={snapshot.collections.find((item) => item.id === product.collectionId)}
              basePath={basePath}
            />
          ))}
        </div>
      )}
    </SimplePage>
  );
}

function SimplePage({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <main className="mc-wrap mc-simple-page">
      <span className="mc-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

function Footer({
  merchant,
  config,
  collections,
  basePath,
  demo,
}: {
  merchant: Merchant;
  config: StorefrontConfig;
  collections: Collection[];
  basePath: string;
  demo: boolean;
}) {
  return (
    <footer className="mc-footer">
      <div className="mc-wrap">
        <div className="mc-footer-grid">
          <div>
            <Link className="mc-footer-logo" href={path(basePath, '/')}>
              {merchant.logoText}
            </Link>
            <small className="mc-footer-tagline">
              {merchant.tagline}
              {config.copy?.footerLocations ? ` • ${config.copy.footerLocations}` : ''}
            </small>
            <p>{config.copy?.footerDescription || merchant.about}</p>
            <div className="mc-footer-social">
              {merchant.social?.map((item) => (
                <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label}>
                  {item.label === 'Instagram' ? <Instagram size={17} /> : <Facebook size={17} />}
                </a>
              ))}
              <a href={`mailto:${merchant.email}`} aria-label="Email concierge">
                <Mail size={17} />
              </a>
            </div>
          </div>
          <div>
            <h4>Collections</h4>
            {collections.map((item) => (
              <Link key={item.id} href={path(basePath, `/shop?category=${item.slug}`)}>
                {item.name}
              </Link>
            ))}
            <Link className="mc-footer-gold" href={path(basePath, '/shop?sort=newest')}>
              New Arrivals
            </Link>
          </div>
          <div>
            <h4>Customer Care</h4>
            <Link href={path(basePath, '/track-order')}>Delivery &amp; Tracking</Link>
            <Link href={path(basePath, '/policies/returns')}>Returns</Link>
            <Link href={path(basePath, '/favorites')}>Saved Favorites</Link>
            <Link href={path(basePath, '/contact')}>Contact Us</Link>
            <Link href={path(basePath, '/about')}>About {merchant.name}</Link>
          </div>
          <div>
            <h4>Contact</h4>
            {merchant.location && (
              <p>
                <MapPin size={17} /> {merchant.location}
              </p>
            )}
            <a href={`mailto:${merchant.email}`}>
              <Mail size={17} /> {merchant.email}
            </a>
            {merchant.phone && (
              <a href={`tel:${merchant.phone.replace(/[^+\d]/g, '')}`}>
                <Phone size={17} /> {merchant.phone}
              </a>
            )}
          </div>
        </div>
        <div className="mc-footer-bottom">
          <span>
            © {new Date().getFullYear()} {merchant.name}.{config.copy?.footerCopyrightNote ? ` ${config.copy.footerCopyrightNote}` : ''}
          </span>
          <div>
            {demo && <span>Design preview · No real payments</span>}
            <Link href={path(basePath, '/policies/privacy')}>Privacy</Link>
            <Link href={path(basePath, '/policies/terms')}>Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
