import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { useAuth } from '@/context/AuthContext';
import type { Cart, GuestCartItem, Product } from '@/types/api';

const STORAGE_KEY = 'kidasa.cart';
export const CART_QUERY_KEY = ['cart'] as const;

/** Normalised cart line used by all UI, regardless of guest/server mode. */
export type CartLine = GuestCartItem;

interface CartContextValue {
  items: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  /** `product` snapshot is required for guests (ProductCard/ProductDetail pass it). */
  add: (productId: string, qty?: number, product?: Product) => Promise<void>;
  setQuantity: (productId: string, qty: number) => Promise<void>;
  remove: (productId: string) => Promise<void>;
  clear: () => Promise<void>;
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function snapshot(p: Product): GuestCartItem['product'] {
  return {
    name: p.name,
    slug: p.slug,
    price: p.price,
    image: p.images?.[0]?.thumbUrl ?? p.images?.[0]?.previewUrl ?? '',
    availability: p.availability,
  };
}

function readGuest(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is GuestCartItem =>
        !!i && typeof i.productId === 'string' && typeof i.quantity === 'number' && !!i.product,
    );
  } catch {
    return [];
  }
}

function writeGuest(items: GuestCartItem[]): void {
  try {
    if (items.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

function fromServer(cart: Cart | undefined): CartLine[] {
  return (cart?.items ?? [])
    .filter((i) => i.product && typeof i.product === 'object')
    .map((i) => ({
      productId: i.product._id,
      quantity: i.quantity,
      product: snapshot(i.product),
    }));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [guestItems, setGuestItems] = useState<GuestCartItem[]>(() => readGuest());
  const [isOpen, setIsOpen] = useState(false);
  const [merging, setMerging] = useState(false);
  const mergedFor = useRef<string | null>(null);

  const serverEnabled = !!user && !merging;
  const cartQuery = useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: () => unwrap<Cart>(api.get('/cart')),
    enabled: serverEnabled,
    staleTime: 30_000,
  });

  // Merge the guest cart into the server cart once after login.
  useEffect(() => {
    if (!user) {
      mergedFor.current = null;
      return;
    }
    if (mergedFor.current === user._id) return;
    mergedFor.current = user._id;
    const pending = readGuest();
    if (!pending.length) return;
    setMerging(true);
    api
      .post('/cart/merge', { items: pending.map((i) => ({ productId: i.productId, quantity: i.quantity })) })
      .then(() => {
        writeGuest([]);
        setGuestItems([]);
      })
      .catch((err) => {
        // Keep guest items so nothing is lost; surfaced silently, user can retry on next login.
        console.error('Cart merge failed:', getErrorMessage(err));
      })
      .finally(async () => {
        setMerging(false);
        await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      });
  }, [user]);

  const items = useMemo<CartLine[]>(
    () => (user ? fromServer(cartQuery.data) : guestItems),
    [user, cartQuery.data, guestItems],
  );

  const count = useMemo(() => items.reduce((n, i) => n + i.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.quantity * i.product.price, 0), [items]);

  const updateGuest = useCallback((fn: (prev: GuestCartItem[]) => GuestCartItem[]) => {
    setGuestItems((prev) => {
      const next = fn(prev);
      writeGuest(next);
      return next;
    });
  }, []);

  const putServer = useCallback(async (productId: string, quantity: number) => {
    const previous = queryClient.getQueryData<Cart>(CART_QUERY_KEY);
    // optimistic
    if (previous) {
      const nextItems =
        quantity <= 0
          ? previous.items.filter((i) => i.product._id !== productId)
          : previous.items.map((i) => (i.product._id === productId ? { ...i, quantity } : i));
      queryClient.setQueryData<Cart>(CART_QUERY_KEY, { ...previous, items: nextItems });
    }
    try {
      await api.put('/cart/items', { productId, quantity });
    } catch (err) {
      if (previous) queryClient.setQueryData(CART_QUERY_KEY, previous);
      throw err;
    } finally {
      await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    }
  }, []);

  const add = useCallback<CartContextValue['add']>(
    async (productId, qty = 1, product) => {
      if (user) {
        const existing = items.find((i) => i.productId === productId)?.quantity ?? 0;
        await putServer(productId, existing + qty);
      } else {
        if (!product && !guestItems.some((i) => i.productId === productId)) {
          throw new Error('A product snapshot is required to add to the cart as a guest.');
        }
        updateGuest((prev) => {
          const found = prev.find((i) => i.productId === productId);
          if (found) {
            return prev.map((i) =>
              i.productId === productId
                ? { ...i, quantity: i.quantity + qty, product: product ? snapshot(product) : i.product }
                : i,
            );
          }
          return [...prev, { productId, quantity: qty, product: snapshot(product as Product) }];
        });
      }
      setIsOpen(true);
    },
    [user, items, guestItems, putServer, updateGuest],
  );

  const setQuantity = useCallback<CartContextValue['setQuantity']>(
    async (productId, qty) => {
      if (user) return putServer(productId, qty);
      updateGuest((prev) =>
        qty <= 0
          ? prev.filter((i) => i.productId !== productId)
          : prev.map((i) => (i.productId === productId ? { ...i, quantity: qty } : i)),
      );
    },
    [user, putServer, updateGuest],
  );

  const remove = useCallback<CartContextValue['remove']>(
    async (productId) => {
      if (user) {
        const previous = queryClient.getQueryData<Cart>(CART_QUERY_KEY);
        if (previous) {
          queryClient.setQueryData<Cart>(CART_QUERY_KEY, {
            ...previous,
            items: previous.items.filter((i) => i.product._id !== productId),
          });
        }
        try {
          await api.delete(`/cart/items/${productId}`);
        } catch (err) {
          if (previous) queryClient.setQueryData(CART_QUERY_KEY, previous);
          throw err;
        } finally {
          await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
        }
      } else {
        updateGuest((prev) => prev.filter((i) => i.productId !== productId));
      }
    },
    [user, updateGuest],
  );

  const clear = useCallback<CartContextValue['clear']>(async () => {
    if (user) {
      await api.delete('/cart');
      queryClient.setQueryData<Cart>(CART_QUERY_KEY, { items: [], subtotal: 0 });
      await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    } else {
      updateGuest(() => []);
    }
  }, [user, updateGuest]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count,
      subtotal,
      loading: authLoading || merging || (!!user && cartQuery.isLoading),
      add,
      setQuantity,
      remove,
      clear,
      isOpen,
      open: () => setIsOpen(true),
      close: () => setIsOpen(false),
    }),
    [items, count, subtotal, authLoading, merging, user, cartQuery.isLoading, add, setQuantity, remove, clear, isOpen],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
