import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { gatewayFetch } from '../lib/gateway';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

interface CatalogResponse {
  products: Product[];
  total: number;
  page: number;
  totalPages: number;
  facets: {
    brands: string[];
    minPrice: number;
    maxPrice: number;
  };
}

export function ShopPage() {
  const { categories, formatPrice } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [brand, setBrand] = useState(searchParams.get('brand') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [inStock, setInStock] = useState(searchParams.get('inStock') === 'true');
  const [featured, setFeatured] = useState(searchParams.get('featured') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [data, setData] = useState<CatalogResponse>({
    products: [],
    total: 0,
    page: 1,
    totalPages: 1,
    facets: { brands: [], minPrice: 0, maxPrice: 1000 },
  });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync URL query params -> state when navigated from Navbar/Home
  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || 'all');
    setBrand(searchParams.get('brand') || 'all');
    setFeatured(searchParams.get('featured') === 'true');
    setSort(searchParams.get('sort') || 'featured');
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category !== 'all') params.set('category', category);
    if (brand !== 'all') params.set('brand', brand);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (inStock) params.set('inStock', 'true');
    if (featured) params.set('featured', 'true');
    if (sort !== 'featured') params.set('sort', sort);
    if (page > 1) params.set('page', String(page));

    setLoading(true);
    gatewayFetch<CatalogResponse>(`/store/catalog?${params.toString()}`)
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [q, category, brand, minPrice, maxPrice, minRating, inStock, featured, sort, page]);

  const clearAllFilters = () => {
    setQ('');
    setCategory('all');
    setBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setInStock(false);
    setFeatured(false);
    setSort('featured');
    setPage(1);
    setSearchParams({});
  };

  const hasActiveFilters =
    Boolean(q) ||
    category !== 'all' ||
    brand !== 'all' ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    Boolean(minRating) ||
    inStock ||
    featured;

  const FilterPanel = (
    <div className="space-y-6">
      {/* Search */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
          Search
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Keyword, brand, tag..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-line-strong rounded-lg focus:outline-none focus:border-brand"
          />
        </div>
      </div>

      {/* Category */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
          Department
        </label>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition ${
              category === 'all'
                ? 'bg-ink text-white font-medium'
                : 'text-ink-muted hover:bg-canvas-warm hover:text-ink'
            }`}
          >
            All Departments
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.slug);
                setPage(1);
              }}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-sm transition ${
                category === c.slug
                  ? 'bg-ink text-white font-medium'
                  : 'text-ink-muted hover:bg-canvas-warm hover:text-ink'
              }`}
            >
              <span>{c.name}</span>
              <span className="text-xs opacity-70">{c.productCount ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      {data.facets.brands.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Brand
          </label>
          <select
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg focus:outline-none focus:border-brand"
          >
            <option value="all">All Brands</option>
            {data.facets.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Price Range */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
          Price Range ({formatPrice(data.facets.minPrice)} – {formatPrice(data.facets.maxPrice)})
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Min"
            className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg focus:outline-none focus:border-brand"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Max"
            className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg focus:outline-none focus:border-brand"
          />
        </div>
      </div>

      {/* Rating */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
          Minimum Rating
        </label>
        <select
          value={minRating}
          onChange={(e) => {
            setMinRating(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg focus:outline-none focus:border-brand"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5 Stars &amp; Up</option>
          <option value="4">4.0 Stars &amp; Up</option>
          <option value="3">3.0 Stars &amp; Up</option>
        </select>
      </div>

      {/* Availability */}
      <div className="space-y-2.5 pt-2 border-t border-line">
        <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => {
              setInStock(e.target.checked);
              setPage(1);
            }}
            className="rounded border-line-strong text-brand focus:ring-brand"
          />
          In Stock Only
        </label>
        <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => {
              setFeatured(e.target.checked);
              setPage(1);
            }}
            className="rounded border-line-strong text-brand focus:ring-brand"
          />
          Featured Selection
        </label>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="w-full py-2 text-xs font-semibold text-brand border border-brand/30 rounded-lg hover:bg-brand-light transition"
        >
          Reset All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-line">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-1">
            Catalog
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink">
            All Objects
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Showing {data.products.length} of {data.total} curated items
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2 rounded-full border border-line-strong bg-white text-sm font-medium text-ink"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 text-sm bg-white border border-line-strong rounded-full font-medium text-ink focus:outline-none focus:border-brand"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 bg-white p-6 rounded-2xl border border-line">
            {FilterPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="h-96 rounded-2xl bg-canvas-warm animate-pulse border border-line"
                />
              ))}
            </div>
          ) : data.products.length === 0 ? (
            <div className="bg-white rounded-2xl border border-line p-12 text-center">
              <p className="font-display text-2xl text-ink mb-2">No matching products</p>
              <p className="text-sm text-ink-muted mb-6">
                Try adjusting your price range, department, or search keywords.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-6 py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  {[...Array(data.totalPages)].map((_, idx) => {
                    const pNum = idx + 1;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={`w-9 h-9 rounded-full text-sm font-semibold transition ${
                          pNum === data.page
                            ? 'bg-ink text-white'
                            : 'bg-white border border-line text-ink hover:border-ink'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-full bg-white h-full p-6 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-line">
              <h3 className="font-display text-2xl font-semibold text-ink">Filters</h3>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
