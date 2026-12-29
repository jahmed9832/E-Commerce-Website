import { Link } from 'react-router-dom';
import { Heart, Plus, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, wishlist, toggleWishlist, formatPrice } = useStore();
  const isSaved = wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white rounded-2xl border border-line overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl hover:border-line-strong">
      <div className="relative aspect-[4/4.2] bg-canvas-warm overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.images[0] || 'https://placehold.co/600x600?text=No+Image'}
            alt={product.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.badge && (
            <span className="px-2.5 py-1 rounded-full bg-ink/90 text-white text-[11px] font-semibold tracking-wide uppercase">
              {product.badge}
            </span>
          )}
          {outOfStock && (
            <span className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-semibold uppercase">
              Sold Out
            </span>
          )}
        </div>

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label="Save to wishlist"
          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition ${
            isSaved
              ? 'bg-ink text-white'
              : 'bg-white/85 text-ink-muted hover:text-ink hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>

        {/* Quick Add */}
        {!outOfStock && (
          <button
            type="button"
            onClick={() => addToCart(product, 1)}
            className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 text-ink text-xs font-semibold shadow-md opacity-95 md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 transition-all duration-200 hover:bg-ink hover:text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Quick Add
          </button>
        )}
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle mb-1">
          <span className="uppercase tracking-wider font-medium truncate">
            {product.brand || product.categoryName}
          </span>
          {product.ratingAvg > 0 && (
            <span className="inline-flex items-center gap-1 text-ink font-medium shrink-0">
              <Star className="w-3.5 h-3.5 fill-brand text-brand" />
              {product.ratingAvg.toFixed(1)}
            </span>
          )}
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="text-base font-semibold text-ink hover:text-brand transition line-clamp-2 leading-snug mb-1.5"
        >
          {product.title}
        </Link>

        <p className="text-xs text-ink-muted line-clamp-2 mb-4 flex-1">
          {product.shortDescription}
        </p>

        <div className="flex items-baseline justify-between pt-3 border-t border-line">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-ink tabular-nums">
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-ink-subtle line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          <span className="text-[11px] text-ink-subtle">
            {product.stock > 0 ? `${product.stock} in stock` : 'Restocking'}
          </span>
        </div>
      </div>
    </article>
  );
}
