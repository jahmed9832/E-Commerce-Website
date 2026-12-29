import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { gatewayFetch } from '../lib/gateway';
import type { CartItem, Category, Product, StoreSettings, User } from '../types';

interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  user: User | null;
  authLoading: boolean;
  settings: StoreSettings;
  categories: Category[];
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number, variant?: string) => void;
  updateCartQty: (productId: string, variant: string, quantity: number) => void;
  removeFromCart: (productId: string, variant: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  refreshSession: () => Promise<void>;
  refreshStorefront: () => Promise<void>;
  logout: () => Promise<void>;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  formatPrice: (amount: number) => string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Three Star Corner',
  tagline: 'Curated Everyday Excellence',
  supportEmail: 'concierge@threestarcorner.com',
  supportPhone: '+1 (555) 234-8910',
  currencySymbol: '$',
  freeShippingThreshold: '120',
  flatShippingFee: '9.99',
  announcementText: 'Complimentary express shipping on orders over $120',
  heroTitle: 'Objects crafted for deliberate living.',
  heroSubtitle:
    'A curated marketplace of precision electronics, architectural home goods, tailored essentials, and daily carry.',
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('tsc_cart_v2');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('tsc_wishlist_v2');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('tsc_cart_v2', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('tsc_wishlist_v2', JSON.stringify(wishlist));
  }, [wishlist]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await gatewayFetch<{ user: User | null }>('/session/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshStorefront = useCallback(async () => {
    try {
      const data = await gatewayFetch<{ settings: StoreSettings; categories: Category[] }>(
        '/store/storefront',
      );
      if (data.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
      if (data.categories) {
        setCategories(data.categories);
      }
    } catch {
      // Keep defaults if offline
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    void refreshStorefront();
  }, [refreshSession, refreshStorefront]);

  const addToCart = useCallback(
    (product: Product, quantity = 1, variant = '') => {
      const chosenVariant = variant || product.variants[0] || '';
      setCart((prev) => {
        const existing = prev.find(
          (item) => item.product.id === product.id && item.variant === chosenVariant,
        );
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id && item.variant === chosenVariant
              ? { ...item, quantity: Math.min(product.stock, item.quantity + quantity) }
              : item,
          );
        }
        return [...prev, { product, quantity: Math.min(product.stock, quantity), variant: chosenVariant }];
      });
      notify(`Added "${product.title}" to bag`, 'success');
      setCartOpen(true);
    },
    [notify],
  );

  const updateCartQty = useCallback((productId: string, variant: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) =>
        prev.filter((item) => !(item.product.id === productId && item.variant === variant)),
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && item.variant === variant
          ? { ...item, quantity: Math.min(item.product.stock, quantity) }
          : item,
      ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variant === variant)),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        notify(exists ? 'Removed from saved items' : 'Saved to wishlist', 'info');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [notify],
  );

  const logout = useCallback(async () => {
    await gatewayFetch('/session/logout', { method: 'POST' });
    setUser(null);
    notify('Signed out', 'info');
  }, [notify]);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  const formatPrice = useCallback(
    (amount: number) => `${settings.currencySymbol || '$'}${amount.toFixed(2)}`,
    [settings.currencySymbol],
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        settings,
        categories,
        cart,
        cartOpen,
        setCartOpen,
        authModalOpen,
        setAuthModalOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        wishlist,
        toggleWishlist,
        refreshSession,
        refreshStorefront,
        logout,
        notify,
        formatPrice,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-lg shadow-lg border text-sm font-medium transition-all ${
              t.tone === 'success'
                ? 'bg-ink text-white border-ink'
                : t.tone === 'error'
                  ? 'bg-red-700 text-white border-red-800'
                  : 'bg-white text-ink border-line'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
