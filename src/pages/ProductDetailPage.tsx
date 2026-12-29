import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, Star, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';
import type { Product, Review } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams();
  const { user, addToCart, wishlist, toggleWishlist, setAuthModalOpen, notify, formatPrice } =
    useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const res = await gatewayFetch<{ product: Product; reviews: Review[] }>(
        `/store/catalog/${slug}`,
      );
      setProduct(res.product);
      setReviews(res.reviews);
      setSelectedVariant(res.product.variants[0] || '');
      setActiveImage(0);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProduct();
  }, [slug]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      await gatewayFetch(`/store/catalog/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      notify('Thank you — your review has been published.', 'success');
      setReviewTitle('');
      setReviewComment('');
      await loadProduct();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Failed to post review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="h-[520px] rounded-3xl bg-canvas-warm animate-pulse border border-line" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold text-ink mb-3">Object Not Found</h1>
        <p className="text-sm text-ink-muted mb-6">
          This product may have been archived or moved.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 bg-ink text-white text-sm font-semibold rounded-full"
        >
          Return to Catalog
        </Link>
      </div>
    );
  }

  const isSaved = wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Catalog
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[4/4.2] rounded-3xl overflow-hidden border border-line bg-white">
            <img
              src={product.images[activeImage] || 'https://placehold.co/800x800?text=No+Image'}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition ${
                    activeImage === i ? 'border-ink' : 'border-line opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-brand font-semibold mb-2">
              <span>{product.brand || product.categoryName}</span>
              <span className="text-line-strong">&bull;</span>
              <span className="font-mono text-ink-subtle">{product.sku}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
              {product.title}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-bold text-ink tabular-nums">
                {formatPrice(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-base text-ink-subtle line-through tabular-nums">
                  {formatPrice(product.compareAtPrice)}
                </span>
              )}
            </div>
            {product.reviewCount > 0 && (
              <div className="flex items-center gap-1.5 text-sm text-ink-muted pl-4 border-l border-line">
                <Star className="w-4 h-4 fill-brand text-brand" />
                <span className="font-semibold text-ink">{product.ratingAvg.toFixed(1)}</span>
                <span>({product.reviewCount} reviews)</span>
              </div>
            )}
          </div>

          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            {product.description || product.shortDescription}
          </p>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2.5">
                Finish / Option: <span className="text-ink">{selectedVariant}</span>
              </label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`px-4 py-2 rounded-full text-sm font-medium border transition ${
                      selectedVariant === v
                        ? 'bg-ink text-white border-ink'
                        : 'bg-white text-ink border-line-strong hover:border-ink'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-line-strong rounded-full bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 text-ink-muted hover:text-ink"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="p-3 text-ink-muted hover:text-ink"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(product, quantity, selectedVariant)}
              className="flex-1 min-w-[200px] py-3.5 px-8 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition disabled:opacity-50"
            >
              {outOfStock ? 'Currently Sold Out' : 'Add to Bag'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className={`p-3.5 rounded-full border transition ${
                isSaved
                  ? 'bg-ink text-white border-ink'
                  : 'bg-white text-ink border-line-strong hover:border-ink'
              }`}
              aria-label="Save item"
            >
              <Heart className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Assurance */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-line text-xs text-ink-muted">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700" />
              <span>{outOfStock ? 'Out of stock' : `${product.stock} units ready to ship`}</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand" />
              <span>Dispatches within 24 hours</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand" />
              <span>2-year craftsmanship warranty</span>
            </div>
          </div>

          {/* Specifications */}
          {product.specs.length > 0 && (
            <div className="pt-6 border-t border-line">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-ink-muted mb-3">
                Specifications
              </h2>
              <dl className="divide-y divide-line border border-line rounded-xl bg-white">
                {product.specs.map((spec, idx) => (
                  <div key={idx} className="px-4 py-3 flex justify-between gap-4 text-sm">
                    <dt className="text-ink-muted">{spec.label}</dt>
                    <dd className="font-medium text-ink text-right">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 pt-12 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-3xl font-semibold text-ink">Customer Reviews</h2>
          <p className="text-sm text-ink-muted">
            Verified impressions from Three Star Corner owners.
          </p>

          {user ? (
            <form
              onSubmit={handleReviewSubmit}
              className="bg-white p-6 rounded-2xl border border-line space-y-4 mt-4"
            >
              <h3 className="text-sm font-semibold text-ink">Write a Review</h3>
              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Rating
                </label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                >
                  <option value={5}>5 — Exceptional</option>
                  <option value={4}>4 — Very Good</option>
                  <option value={3}>3 — Satisfactory</option>
                  <option value={2}>2 — Fair</option>
                  <option value={1}>1 — Poor</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Headline"
                className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
              />
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your experience with build quality and performance..."
                className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
              >
                {submittingReview ? 'Publishing...' : 'Submit Review'}
              </button>
            </form>
          ) : (
            <div className="bg-white p-5 rounded-2xl border border-line">
              <p className="text-sm text-ink-muted mb-3">Sign in to share a verified review.</p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-5 py-2 rounded-full border border-ink text-xs font-semibold text-ink hover:bg-ink hover:text-white transition"
              >
                Sign In
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-line text-center text-sm text-ink-muted">
              No reviews yet. Be the first to review this object.
            </div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="bg-white p-6 rounded-2xl border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < rev.rating ? 'fill-brand text-brand' : 'text-line-strong'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-ink-subtle">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-ink">{rev.title}</h4>
                <p className="text-sm text-ink-muted leading-relaxed">{rev.comment}</p>
                <p className="text-xs text-ink-subtle pt-1">
                  — {rev.authorName}
                  {rev.verifiedPurchase ? ' (Verified Buyer)' : ''}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
