export interface CartLine {
  productId: string;
  variantId?: string;
  quantity: number;
  optionsLabel?: string;
  color?: string;
  size?: string;
}

export function cartKey(storeId: string): string { return `rooqx:cart:${storeId}:v2`; }
export function orderKey(storeId: string): string { return `rooqx:demo-order:${storeId}:v1`; }

export function readCart(storeId: string): CartLine[] {
  if (typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(cartKey(storeId)) || '[]');
    return Array.isArray(value) ? value.filter((line): line is CartLine =>
      line && typeof line.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 99
      && (line.variantId === undefined || (typeof line.variantId === 'string' && line.variantId.length <= 120))
      && (line.optionsLabel === undefined || (typeof line.optionsLabel === 'string' && line.optionsLabel.length <= 200))
      && (line.color === undefined || (typeof line.color === 'string' && line.color.length <= 100))
      && (line.size === undefined || (typeof line.size === 'string' && line.size.length <= 100))
    ) : [];
  } catch { return []; }
}

export function writeCart(storeId: string, lines: CartLine[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(cartKey(storeId), JSON.stringify(lines));
  window.dispatchEvent(new CustomEvent('rooqx:cart-updated', { detail: storeId }));
}

export function addCartLine(
  storeId: string,
  productId: string,
  options: Pick<CartLine, 'variantId' | 'optionsLabel' | 'color' | 'size'> = {},
  quantity = 1,
): void {
  const lines = readCart(storeId);
  const qty = Math.max(1, Math.min(99, Math.floor(quantity)));
  const current = lines.find(line =>
    line.productId === productId
    && (options.variantId !== undefined
      ? line.variantId === options.variantId
      : line.variantId === undefined && line.color === options.color && line.size === options.size)
  );
  if (current) current.quantity = Math.min(current.quantity + qty, 99);
  else lines.push({ productId, quantity: qty, ...options });
  writeCart(storeId, lines);
}
