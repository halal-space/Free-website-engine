'use client';

import { useEffect, useState } from 'react';
import { assemblePage } from '../assemble';
import { assertSnapshot } from '../validation';
import type { PagePlan, StorefrontConfig, StorefrontSnapshot } from '../types';
import { Storefront } from './Storefront';

function getAllowedHubOrigins(hubOrigin?: string): string[] {
  const origins = [window.location.origin, 'https://hub.onrooqx.com'];
  if (hubOrigin) {
    for (const item of hubOrigin.split(',')) {
      const trimmed = item.trim();
      if (trimmed && !origins.includes(trimmed)) origins.push(trimmed);
    }
  }
  return origins;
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
  const [draft, setDraft] = useState<StorefrontConfig | null>(null);
  useEffect(() => {
    const allowedOrigins = getAllowedHubOrigins(hubOrigin);
    const receive = (event: MessageEvent) => {
      if (!allowedOrigins.includes(event.origin) || event.source !== window.parent) return;
      const message = event.data as { type?: unknown; storeId?: unknown; config?: unknown } | null;
      if (message?.type !== 'rooqx-preview' || message.storeId !== snapshot.merchant.id) return;
      try {
        const candidate = { ...snapshot, config: message.config };
        assertSnapshot(candidate, snapshot.merchant.id);
        setDraft(candidate.config);
      } catch { /* Invalid preview messages do not change the storefront. */ }
    };
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'rooqx-preview-ready', storeId: snapshot.merchant.id }, '*');
    return () => window.removeEventListener('message', receive);
  }, [snapshot, hubOrigin]);
  const nextSnapshot = draft ? { ...snapshot, config: draft } : snapshot;
  const nextPlan = draft ? assemblePage(nextSnapshot, plan.route) : plan;
  return nextPlan ? <Storefront snapshot={nextSnapshot} plan={nextPlan} basePath={basePath} demo /> : null;
}
