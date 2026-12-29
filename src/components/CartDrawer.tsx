import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    settings,
    formatPrice,
  } = useStore();

  if (!cartOpen) return null;

  const freeThreshold = Number(settings.freeShippingThreshold || 120);
  const remaining = Math.max(0, freeThreshold - cartSubtotal);
  const progress = Math.min(100, (cartSubtotal / freeThreshold) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-ink/40 backdrop-blur-xs transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-ink" />
            <h2 className="font-display text-2xl font-semibold text-ink">Your Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-2 text-ink-muted hover:text-ink rounded-full hover:bg-canvas-warm transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        <div className="px-6 py-3 bg-canvas border-b border-line">
          <p className="text-xs text-ink-muted mb-2">
            {remaining === 0 ? (
              <span className="text-emerald-700 font-semibold">
                You have unlocked complimentary express shipping.
              </span>
            ) : (
              <>
                Add <span className="font-semibold text-ink">{formatPrice(remaining)}</span> more
                for complimentary express shipping.
              </>
            )}
          </p>
          <div className="w-full h-1.5 bg-line rounded-full overflow-hidden">
            <div
              className="h-full bg-brand transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-line">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-canvas-warm flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-ink-subtle" />
              </div>
              <p className="font-display text-xl text-ink mb-1">Your bag is empty</p>
              <p className="text-sm text-ink-subtle mb-6">
                Explore our curated collection to find something enduring.
              </p>
              <Link
                to="/shop"
                onClick={() => setCartOpen(false)}
                className="px-6 py-2.5 bg-ink text-white text-sm font-medium rounded-full hover:bg-ink/90 transition"
              >
                Browse Catalog
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div key={`${item.product.id}-${item.variant}`} className="py-4 flex gap-4">
                <img
                  src={item.product.images[0] || 'https://placehold.co/160x160?text=Product'}
                  alt={item.product.title}
                  className="w-20 h-24 object-cover rounded-lg border border-line bg-canvas shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${item.product.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="text-sm font-semibold text-ink hover:text-brand line-clamp-2"
                    >
                      {item.product.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id, item.variant)}
                      className="text-ink-subtle hover:text-red-600 p-1"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {item.variant && (
                    <p className="text-xs text-ink-subtle mt-0.5">{item.variant}</p>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-line-strong rounded-full">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.product.id, item.variant, item.quantity - 1)
                        }
                        className="p-1.5 text-ink-muted hover:text-ink"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.product.id, item.variant, item.quantity + 1)
                        }
                        className="p-1.5 text-ink-muted hover:text-ink"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {formatPrice(item.product.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-line bg-canvas space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-muted">Subtotal</span>
              <span className="text-lg font-semibold text-ink tabular-nums">
                {formatPrice(cartSubtotal)}
              </span>
            </div>
            <p className="text-xs text-ink-subtle">
              Shipping and taxes calculated at checkout.
            </p>
            <Link
              to="/checkout"
              onClick={() => setCartOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
