import { MOCK_STORES } from './mock-data';
import { getMockPublishedSnapshot } from './mock-publishing';
import { NestBackendStorefrontGateway } from './backend-gateway';
import { assertPublicProduct, assertSnapshot, isValidStoreId, normalizeHost } from './validation';
import type { Product, StorefrontSnapshot } from './types';

export { assertPublicProduct, assertSnapshot, isValidStoreId, normalizeHost } from './validation';

export interface StorefrontDataSource {
  resolveHost(host: string): Promise<string | null>;
  getPublishedSnapshot(
    storeId: string,
    previewToken?: string,
  ): Promise<StorefrontSnapshot | null>;
  getPublicProduct?(
    storeId: string,
    slugOrId: string,
    previewToken?: string,
  ): Promise<Product | null | undefined>;
}

export interface BackendStorefrontGateway {
  resolveVerifiedDomain(
    host: string,
    signal: AbortSignal,
  ): Promise<string | null>;
  getPublishedStorefront(
    storeId: string,
    signal: AbortSignal,
    previewToken?: string,
  ): Promise<unknown>;
  getPublicProduct?(
    storeId: string,
    slugOrId: string,
    signal: AbortSignal,
    previewToken?: string,
  ): Promise<unknown>;
}

export class MockStorefrontDataSource implements StorefrontDataSource {
  async resolveHost(rawHost: string): Promise<string | null> {
    const host = normalizeHost(rawHost);
    if (!host) return null;
    return (
      Object.values(MOCK_STORES).find((s) =>
        s.merchant.domains.includes(host),
      )?.merchant.id ?? null
    );
  }

  async getPublishedSnapshot(
    storeId: string,
  ): Promise<StorefrontSnapshot | null> {
    if (!isValidStoreId(storeId)) return null;
    const direct = getMockPublishedSnapshot(storeId);
    if (direct) return direct;
    if (storeId === '019078a3-1111-7567-8901-abcdef111111') {
      const fallback = getMockPublishedSnapshot('maison-petit');
      if (!fallback) return null;
      return {
        ...fallback,
        merchant: { ...fallback.merchant, id: storeId },
        config: { ...fallback.config, storeId },
        products: fallback.products.map((p) => ({ ...p, storeId })),
        collections: fallback.collections.map((c) => ({ ...c, storeId })),
      };
    }
    return null;
  }
}

function stripInternalStockThreshold(product:Product):Product{
  return {...product,...(product.variants?{variants:product.variants.map(({lowStockThreshold:_,...variant})=>variant)}:{})};
}

export class ApiStorefrontDataSource implements StorefrontDataSource {
  constructor(
    private readonly gateway: BackendStorefrontGateway,
    private readonly timeoutMs = 15000,
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new Error('Invalid backend timeout');
    }
  }

  async resolveHost(rawHost: string): Promise<string | null> {
    const host = normalizeHost(rawHost);
    if (!host) return null;
    const storeId = await this.withTimeout((signal) =>
      this.gateway.resolveVerifiedDomain(host, signal),
    );
    if (storeId !== null && !isValidStoreId(storeId)) {
      throw new Error('Invalid store identity from backend');
    }
    return storeId;
  }

  async getPublishedSnapshot(
    storeId: string,
    previewToken?: string,
  ): Promise<StorefrontSnapshot | null> {
    if (!isValidStoreId(storeId)) return null;
    try {
      const value = await this.withTimeout((signal) =>
        this.gateway.getPublishedStorefront(storeId, signal, previewToken),
      );
      if (value !== null) {
        assertSnapshot(value, storeId);
        return {...value,products:value.products.map(stripInternalStockThreshold)};
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'production' || storeId !== '019078a3-1111-7567-8901-abcdef111111') {
        throw error;
      }
    }

    if (process.env.NODE_ENV !== 'production' && (storeId === '019078a3-1111-7567-8901-abcdef111111' || storeId === 'maison-petit')) {
      const fallback = getMockPublishedSnapshot('maison-petit');
      if (!fallback) return null;
      return {
        ...fallback,
        merchant: { ...fallback.merchant, id: storeId },
        config: { ...fallback.config, storeId },
        products: fallback.products.map((p) => ({ ...p, storeId })),
        collections: fallback.collections.map((c) => ({ ...c, storeId })),
      };
    }

    return null;
  }

  async getPublicProduct(
    storeId: string,
    slugOrId: string,
    previewToken?: string,
  ): Promise<Product | null | undefined> {
    if (!isValidStoreId(storeId) || !slugOrId.trim()) return null;
    if (!this.gateway.getPublicProduct) return undefined;
    const value = await this.withTimeout((signal) =>
      this.gateway.getPublicProduct!(storeId, slugOrId.trim(), signal, previewToken),
    );
    if (value === null) return null;
    assertPublicProduct(value, storeId);
    return stripInternalStockThreshold(value);
  }

  private async withTimeout<T>(
    operation: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();
    let timeout!: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(new Error('Storefront backend timed out'));
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([operation(controller.signal), deadline]);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function getDemoSource(): StorefrontDataSource {
  const mode = process.env.STOREFRONT_MODE;
  const backendUrl =
    process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL;

  if (mode === 'api' || (process.env.NODE_ENV === 'production' && mode !== 'mock')) {
    if (!backendUrl) {
      throw new Error('Production storefront gateway is not configured');
    }
    return new ApiStorefrontDataSource(
      new NestBackendStorefrontGateway(backendUrl),
    );
  }

  return new MockStorefrontDataSource();
}
