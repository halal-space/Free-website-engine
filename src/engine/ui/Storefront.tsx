import dynamic from 'next/dynamic';
import type { CSSProperties } from 'react';
import type { DesignTokens, PagePlan, StorefrontSnapshot } from '../types';
import { AiConciergeWidget } from './AiConciergeWidget';
import { MobileBottomNav } from './shared/MobileBottomNav';
import { ThemeScript } from './shared/ThemeScript';
import { buildProductJsonLd } from '../server-render';

const ModernCareStorefront = dynamic(() =>
  import('../templates/modern-care').then((m) => m.ModernCareStorefront),
);
const GadjetStorefront = dynamic(() =>
  import('../templates/gadjet-store').then((m) => m.GadjetStorefront),
);

function sharedStyle(tokens: DesignTokens): CSSProperties {
  const displayFont =
    tokens.displayFont === 'serif'
      ? '"Playfair Display", "Cormorant Garamond", Georgia, serif'
      : tokens.displayFont === 'rounded'
        ? '"Trebuchet MS", sans-serif'
        : '"Plus Jakarta Sans", Arial, sans-serif';
  const bodyFont = tokens.bodyFont === 'serif' ? 'Georgia, serif' : '"Plus Jakarta Sans", Arial, sans-serif';

  return {
    '--sf-bg': tokens.background,
    '--sf-surface': tokens.surface,
    '--sf-soft': tokens.secondary,
    '--sf-ink': tokens.text,
    '--sf-muted': tokens.muted,
    '--sf-border': tokens.border,
    '--sf-accent': tokens.accent,
    '--sf-primary': tokens.primary,
    '--sf-radius': tokens.radius === 'soft' ? '16px' : '5px',
    '--sf-btn-radius': tokens.buttonShape === 'square' ? '4px' : tokens.buttonShape === 'rounded' ? '12px' : '999px',
    '--sf-font-display': displayFont,
    '--sf-font-body': bodyFont,
    '--sf-width': tokens.containerWidth === 'wide' ? '1440px' : '1280px',
  } as CSSProperties;
}

export function Storefront({
  snapshot,
  plan,
  basePath,
  demo,
}: {
  snapshot: StorefrontSnapshot;
  plan: PagePlan;
  basePath: string;
  demo: boolean;
}) {
  const { merchant, config } = snapshot;
  const backendUrl = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || '';
  const hasBottomNav = plan.route.kind !== 'checkout';
  const productLd = buildProductJsonLd(snapshot, plan);

  return (
    <div
      data-storefront-theme={plan.themeId}
      data-storefront-id={merchant.id}
      className={hasBottomNav ? 'sf-has-bottom-nav' : undefined}
      style={sharedStyle(config.tokens)}
    >
      <ThemeScript storeId={merchant.id} />
      {productLd && <script type="application/ld+json">{JSON.stringify(productLd).replace(/</g, '\\u003c')}</script>}

      {plan.themeId === 'gadjet-store' ? (
        <GadjetStorefront
          snapshot={snapshot}
          plan={plan}
          basePath={basePath}
          demo={demo}
          backendUrl={backendUrl}
        />
      ) : (
        <ModernCareStorefront
          snapshot={snapshot}
          plan={plan}
          basePath={basePath}
          demo={demo}
          backendUrl={backendUrl}
        />
      )}

      <MobileBottomNav
        storeId={merchant.id}
        basePath={basePath}
        routeKind={plan.route.kind}
        collections={snapshot.collections}
        products={snapshot.products}
      />

      {snapshot.runtime?.aiConciergeEnabled !== false && (
        <AiConciergeWidget
          storeId={merchant.id}
          storeName={merchant.name}
          accentColor={config.tokens.primary}
          backendUrl={backendUrl}
        />
      )}
    </div>
  );
}
