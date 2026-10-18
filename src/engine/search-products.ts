import type { Collection, Product } from './types';

export function searchProducts(products: Product[], collections: Collection[], query: string): Product[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const categoryById = new Map(collections.map(collection => [collection.id, collection.name]));
  return products.filter(product => {
    const text = `${product.name} ${product.presentation?.subtitle || ''} ${product.description} ${categoryById.get(product.collectionId) || ''}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}
