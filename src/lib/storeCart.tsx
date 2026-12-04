import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface StoreCartItemRef {
  productId: string;
  productSlug: string;
  variantId: string | null;
  quantity: number;
}
export interface StoreCartState {
  businessId: string;
  businessSlug: string;
  items: StoreCartItemRef[];
}
interface StoreCartContextValue {
  cart: StoreCartState | null;
  itemCount: number;
  addItem: (businessId: string, businessSlug: string, item: StoreCartItemRef) => boolean;
  updateQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  removeItem: (productId: string, variantId: string | null) => void;
  clearCart: () => void;
}
const STORAGE_KEY = 'hello-sadiqabad-store-cart-v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function readCart(): StoreCartState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const row = value as Record<string, unknown>;
    if (typeof row.businessId !== 'string' || !UUID.test(row.businessId) ||
        typeof row.businessSlug !== 'string' || !SLUG.test(row.businessSlug) ||
        !Array.isArray(row.items) || row.items.length > 30) return null;
    const items: StoreCartItemRef[] = [];
    for (const rawItem of row.items) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return null;
      const item = rawItem as Record<string, unknown>;
      if (typeof item.productId !== 'string' || !UUID.test(item.productId) ||
          typeof item.productSlug !== 'string' || !SLUG.test(item.productSlug) ||
          !(item.variantId === null || (typeof item.variantId === 'string' && UUID.test(item.variantId))) ||
          !Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 99) return null;
      items.push({ productId: item.productId, productSlug: item.productSlug, variantId: item.variantId as string | null, quantity: Number(item.quantity) });
    }
    return items.length ? { businessId: row.businessId, businessSlug: row.businessSlug, items } : null;
  } catch {
    return null;
  }
}
function itemKey(productId: string, variantId: string | null) {
  return productId + ':' + (variantId ?? '');
}
const StoreCartContext = createContext<StoreCartContextValue | null>(null);

export function StoreCartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<StoreCartState | null>(readCart);
  useEffect(() => {
    try {
      if (cart?.items.length) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Cart remains available in memory if session storage is unavailable.
    }
  }, [cart]);

  const addItem = useCallback((businessId: string, businessSlug: string, item: StoreCartItemRef) => {
    if (cart && cart.businessId !== businessId) return false;
    const currentHasItem = cart?.items.some((line) => itemKey(line.productId, line.variantId) === itemKey(item.productId, item.variantId)) ?? false;
    if (cart && !currentHasItem && cart.items.length >= 30) return false;
    setCart((current) => {
      const base = current ?? { businessId, businessSlug, items: [] };
      const key = itemKey(item.productId, item.variantId);
      const existing = base.items.find((line) => itemKey(line.productId, line.variantId) === key);
      const items = existing
        ? base.items.map((line) => itemKey(line.productId, line.variantId) === key
          ? { ...line, quantity: Math.min(99, line.quantity + item.quantity) }
          : line)
        : [...base.items, { ...item, quantity: Math.min(99, item.quantity) }];
      return { businessId, businessSlug, items: items.slice(0, 30) };
    });
    return true;
  }, [cart]);

  const updateQuantity = useCallback((productId: string, variantId: string | null, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) return;
    setCart((current) => current ? ({
      ...current,
      items: current.items.map((line) => itemKey(line.productId, line.variantId) === itemKey(productId, variantId)
        ? { ...line, quantity: Math.min(99, quantity) }
        : line),
    }) : current);
  }, []);
  const removeItem = useCallback((productId: string, variantId: string | null) => {
    setCart((current) => {
      if (!current) return null;
      const items = current.items.filter((line) => itemKey(line.productId, line.variantId) !== itemKey(productId, variantId));
      return items.length ? { ...current, items } : null;
    });
  }, []);
  const clearCart = useCallback(() => setCart(null), []);
  const itemCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const value = useMemo(() => ({ cart, itemCount, addItem, updateQuantity, removeItem, clearCart }),
    [cart, itemCount, addItem, updateQuantity, removeItem, clearCart]);
  return <StoreCartContext.Provider value={value}>{children}</StoreCartContext.Provider>;
}

export function useStoreCart() {
  const context = useContext(StoreCartContext);
  if (!context) throw new Error('useStoreCart must be used inside StoreCartProvider');
  return context;
}
