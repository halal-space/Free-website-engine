import type { BackendStorefrontGateway } from './data-source';

export class NestBackendStorefrontGateway implements BackendStorefrontGateway {
  constructor(private readonly baseUrl: string) {}

  async resolveVerifiedDomain(
    host: string,
    signal: AbortSignal,
  ): Promise<string | null> {
    const url = new URL('/api/v1/public/storefronts/by-host', this.baseUrl);
    url.searchParams.set('host', host);
    const res = await fetch(url.toString(), {
      signal,
      cache: 'no-store',
    });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) {
      throw new Error(`Domain lookup failed (${res.status})`);
    }
    const data = (await res.json()) as { storeId?: string | null };
    return data.storeId ?? null;
  }

  async getPublishedStorefront(
    storeId: string,
    signal: AbortSignal,
    previewToken?: string,
  ): Promise<unknown> {
    const url = new URL(
      `/api/v1/public/storefronts/${encodeURIComponent(storeId)}/snapshot`,
      this.baseUrl,
    );
    if (previewToken) {
      url.searchParams.set('previewToken', previewToken);
    }
    const res = await fetch(url.toString(), {
      signal,
      cache: 'no-store',
    });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) {
      throw new Error(`Storefront snapshot fetch failed (${res.status})`);
    }
    return res.json();
  }

  async getPublicProduct(
    storeId: string,
    slugOrId: string,
    signal: AbortSignal,
    previewToken?: string,
  ): Promise<unknown> {
    const url = new URL(
      `/api/v1/public/storefronts/${encodeURIComponent(storeId)}/products/${encodeURIComponent(slugOrId)}`,
      this.baseUrl,
    );
    if (previewToken) {
      url.searchParams.set('previewToken', previewToken);
    }
    const res = await fetch(url.toString(), {
      signal,
      cache: 'no-store',
    });
    if (res.status === 404 || res.status === 400 || res.status === 409) return null;
    if (!res.ok) {
      throw new Error(`Storefront product fetch failed (${res.status})`);
    }
    return res.json();
  }
}
