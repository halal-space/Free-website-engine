import type { StorefrontSnapshot } from './types';
import { THEME_DEFAULTS } from './theme-registry';
import { products as sourceProducts } from './demo/modern-care/products';
import { categories, curatedCollections } from './demo/modern-care/categories';
import { storeReviews } from './demo/modern-care/reviews';

const storeId = 'maison-petit';
const categoryBySlug = new Map(categories.map(category => [category.slug, category]));

// Source catalog is fixture data only. Renderers consume normalized snapshots,
// so publishing and a later backend integration are not tied to this demo file.
export const MOCK_STORES: Record<string, StorefrontSnapshot> = {
  [storeId]: {
    merchant: {
      id: storeId,
      name: 'Maison Petit',
      tagline: 'L’Art de L’Enfance',
      logoText: 'Maison Petit',
      email: 'concierge@maisonpetit.com',
      phone: '+33 (0) 1 42 68 55 00',
      location: '42 Rue de l’Université, 75007 Paris, France',
      about: 'Maison Petit was born from a desire shared by modern parents: to find everyday essentials that honor a child’s delicate nature while reflecting a serene, thoughtfully curated home.',
      currency: 'USD',
      domains: ['maison-petit.localhost', 'maisonpetit.example.com'],
      social: [{ label: 'Instagram', href: 'https://instagram.com' }, { label: 'Facebook', href: 'https://facebook.com' }],
      policies: {
        privacy: 'This is a demonstration storefront. No real customer account or order is created. A live privacy policy must be supplied by the merchant before launch.',
        terms: 'Products and orders shown here are illustrative. A live terms of service must be supplied by the merchant before launch.',
        shipping: 'Shipping methods and charges are confirmed by the merchant backend at checkout.',
        returns: 'Return eligibility and timelines are confirmed by the merchant backend.',
      },
      testimonials: storeReviews.map(review => ({ ...review })),
    },
    config: {
      schemaVersion: 2,
      storeId,
      publishedVersion: 1,
      themeId: 'modern-care',
      tokens: THEME_DEFAULTS['modern-care'],
      tokensByTheme: { 'modern-care': THEME_DEFAULTS['modern-care'] },
      homepage: [
        { id: 'hero', kind: 'hero', enabled: true, title: 'Beautiful essentials for every little adventure.', text: "Discover thoughtfully selected baby and children's essentials designed to bring comfort, joy, and style to everyday moments.", image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=2200&q=88' },
        { id: 'collections', kind: 'collections', enabled: true, title: 'Featured Categories', text: 'Artisanal essentials, heirlooms, and daily provisions thoughtfully arranged for every stage of early childhood.' },
        { id: 'featured', kind: 'featured', enabled: true, title: 'Little things, thoughtfully chosen.' },
        { id: 'story', kind: 'story', enabled: true, title: 'Made for little moments that matter.', text: 'From their first essentials to their biggest little adventures, we make it easier to find beautiful, practical products for every stage of childhood.', image: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?auto=format&fit=crop&w=1600&q=85' },
        { id: 'editorial', kind: 'editorial', enabled: true, title: 'Curated Collections', text: 'Handpicked capsules coordinated by occasion, milestones, and seasons for seamless, beautiful gifting and family life.' },
        { id: 'benefits', kind: 'benefits', enabled: true, title: 'Why Shop With Us', text: 'A quiet sanctuary of quality and trust in a world of fast retail.' },
        { id: 'reviews', kind: 'reviews', enabled: true, title: 'Words from Our Families', text: 'Authentic reflections from parents and caregivers who cherish quality, calm aesthetics, and intentional living.' },
        { id: 'newsletter', kind: 'newsletter', enabled: true, title: 'Stay close to the little things.', text: 'Sign up for new arrivals, thoughtful finds, and occasional offers.' },
      ],
      navigation: [{ label: 'Shop All', href: '/shop' }, { label: 'New In', href: '/shop?sort=newest' }, { label: 'Our Story', href: '/about' }],
      seo: { description: "Discover thoughtfully selected baby and children's essentials designed to bring comfort, joy, and style to everyday moments." },
      editorialCollections: curatedCollections.map(item => ({
        collectionId: categoryBySlug.get(item.slug)?.id || '',
        title: item.title, description: item.description, image: item.image,
        tag: item.tag, itemCount: item.itemCount,
      })),
      benefits: [
        { title: 'Carefully selected products', description: 'Every article undergoes rigorous scrutiny for developmental ergonomics, non-toxic purity, and heirloom beauty before joining our boutique.' },
        { title: 'Quality you can trust', description: 'Crafted exclusively from GOTS organic textiles, FSC European woods, and surgical stainless steel engineered to outlast early childhood.' },
        { title: 'Easy and convenient shopping', description: 'Complimentary shipping over $75, seamless mobile ordering, and 30-day effortless doorstep returns so you can focus on family.' },
        { title: 'Thoughtful customer care', description: 'Our knowledgeable concierge team consists of parents who personally understand every feeding phase, nap transition, and milestone.' },
      ],
      announcements: ['Thoughtfully chosen essentials for little ones.', 'Complimentary gift packaging & handwritten cards on all orders.', 'Free standard shipping on orders over $75.', 'Discover the new Autumn / Winter capsule collection.'],
      copy: {
        heroKicker: 'Maison Petit • Autumn / Winter Capsule',
        heroTrust: ['100% GOTS Organic Cotton', 'FSC Certified Solid Woods', 'Plastic-Free Delivery'],
        storyPoints: [{ title: 'Pure Natural Fibers', text: '100% GOTS organic cotton and French linen.' }, { title: 'Child-Safe Certified', text: 'Strict European safety and zero toxic fillers.' }],
        catalogDescription: 'From tranquil nursery sanctuaries to school playground discoveries, explore carefully considered essentials made with pure organic fibers and heirloom craftsmanship.',
        filterNote: { title: 'Maison Standard of Care', text: 'Every item is tested for zero lead, zero endocrine disruptors, and ethical European & Nordic workshops.' },
        about: {
          heading: 'Crafted for the Little Moments that Shape a Lifetime',
          image: 'https://images.unsplash.com/photo-1514090458221-65bb69cf63e6?auto=format&fit=crop&w=2000&q=85',
          pillars: [
            { title: 'Natural & Organic Sourcing', text: 'We partner exclusively with certified organic agricultural growers in Portugal and France. Free from harmful pesticides, harsh bleach, and artificial finishes.' },
            { title: 'Generational Craftsmanship', text: 'From FSC-certified alpine beechwood to double-stitched cotton hems, our objects are made to be passed down between siblings, cousins, and future generations.' },
            { title: 'Uncompromising Safety', text: 'Every product passes independent European EN71 and US ASTM safety trials. Zero BPA, phthalates, lead, PVC, or hormone-disrupting chemicals.' },
          ],
          packaging: { title: 'Zero Plastic, 100% Recyclable Luxury', text: 'Your parcel arrives in FSC-certified boxes crafted from post-consumer recycled paper, wrapped with unbleached organic cotton ribbon, and cushioned with biodegradable vegetable starch. Beautiful enough to gift directly without rewrapping.' },
        },
        footerDescription: 'A luxury boutique created for discerning parents who believe everyday childhood essentials should be safe, natural, and timelessly beautiful.',
        footerLocations: 'Paris • London • New York',
      },
    },
    collections: categories.map(category => ({
      id: category.id, storeId, slug: category.slug, name: category.name,
      description: category.description, image: category.image, itemCount: category.itemCount,
    })),
    products: sourceProducts.map(product => ({
      id: product.id, storeId, slug: product.slug, name: product.name,
      description: product.description, priceMinor: Math.round(product.price * 100), currency: 'USD',
      image: product.images[0], images: product.images,
      collectionId: categoryBySlug.get(product.categorySlug)?.id || '',
      available: product.inStock, featured: product.isBestSeller,
      presentation: {
        subtitle: product.subtitle,
        compareAtPriceMinor: product.compareAtPrice ? Math.round(product.compareAtPrice * 100) : undefined,
        rating: product.rating, reviewCount: product.reviewCount,
        colors: product.colors.map(color => ({ name: color.name, hex: color.hex })),
        sizes: product.sizes, ageRange: product.ageRange,
        organic: product.isOrganic, newArrival: product.isNewArrival,
        features: product.features, materials: product.materials,
        careInstructions: product.careInstructions, dimensions: product.dimensions,
        certifications: product.certifications, editorialQuote: product.editorialQuote,
        reviews: product.reviews,
      },
    })),
  },
};
