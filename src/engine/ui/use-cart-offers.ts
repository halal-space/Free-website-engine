'use client';

import { useEffect, useState } from 'react';
import { readCartOffers, writeCartOffers, type CartOffers } from './cart-offers';

export function useCartOffers(storeId: string) {
  const [offers, setOffers] = useState<CartOffers>({ promoCode: null, giftNote: '' });
  useEffect(() => {
    const update = () => setOffers(readCartOffers(storeId));
    const onUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storeId) update();
    };
    update();
    window.addEventListener('rooqx:cart-offers-updated', onUpdate);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('rooqx:cart-offers-updated', onUpdate);
      window.removeEventListener('storage', update);
    };
  }, [storeId]);
  const save = (next: CartOffers) => {
    writeCartOffers(storeId, next);
    setOffers(next);
  };
  return [offers, save] as const;
}
