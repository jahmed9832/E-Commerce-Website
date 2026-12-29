import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { gatewayFetch, GatewayError } from '../lib/gateway';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

export function HomePage() {
  const { settings, categories, notify } = useStore();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    gatewayFetch<{ products: Product[] }>('/store/catalog?featured=true&limit=8')
      .then((res) => setFeatured(res.products))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await gatewayFetch('/store/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          subject: contactSubject,
          message: contactMessage,
          website: honeypot,
        }),
      });
      notify('Your inquiry has been received. Our concierge will reply shortly.', 'success');
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Could not send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-line bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-light text-brand text-xs font-semibold tracking-wider uppercase">
                Seasonal Curation &middot; 2026
              </div>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-[4.25rem] font-semibold text-ink leading-[1.03] tracking-tight">
                {settings.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-ink text-white text-sm font-semibold hover:bg-brand transition"
                >
                  Explore Catalog
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/shop?sort=newest"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-line-strong text-ink text-sm font-semibold hover:border-ink transition"
                >
                  New Arrivals
                </Link>
              </div>
              <div className="pt-6 grid grid-cols-3 gap-4 border-t border-line max-w-lg">
                <div>
                  <p className="text-xs text-ink-subtle uppercase tracking-wider">Shipping</p>
                  <p className="text-sm font-semibold text-ink mt-0.5">Express Global</p>
                </div>
                <div>
                  <p className="text-xs text-ink-subtle uppercase tracking-wider">Warranty</p>
                  <p className="text-sm font-semibold text-ink mt-0.5">2-Year Covered</p>
                </div>
                <div>
                  <p className="text-xs text-ink-subtle uppercase tracking-wider">Security</p>
                  <p className="text-sm font-semibold text-ink mt-0.5">Encrypted BFF</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-3xl overflow-hidden border border-line bg-canvas-warm aspect-[4/3] shadow-xl">
                <img
                  src="https://images.unsplash.com/photo-1491933382434-500287f9b54b?auto=format&fit=crop&w=1200&q=85"
                  alt="Curated everyday objects"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-4 bottom-4 p-4 sm:p-5 rounded-2xl bg-white/92 backdrop-blur-md border border-white/60 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                      Featured Department
                    </p>
                    <p className="font-display text-xl font-semibold text-ink">
                      Audio, Timepieces &amp; Studio Gear
                    </p>
                  </div>
                  <Link
                    to="/shop?featured=true"
                    className="shrink-0 w-10 h-10 rounded-full bg-ink text-white flex items-center justify-center hover:bg-brand transition"
                    aria-label="Shop featured"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Departments / Categories */}
      <section className="py-16 lg:py-20 bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-1.5">
                Departments
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/shop"
              className="text-sm font-semibold text-ink hover:text-brand inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${cat.slug}`}
                className="group relative rounded-2xl overflow-hidden border border-line bg-canvas aspect-[4/5]"
              >
                <img
                  src={cat.imageUrl || 'https://placehold.co/600x750?text=Category'}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
                <div className="absolute inset-x-4 bottom-4 text-white">
                  <p className="font-display text-xl font-semibold leading-tight">{cat.name}</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    {cat.productCount ?? 0} objects
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-16 lg:py-24 bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-1.5">
                Editor&apos;s Selection
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                Featured Objects
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-line-strong bg-white text-sm font-semibold text-ink hover:border-ink transition self-start sm:self-auto"
            >
              Filter Full Catalog
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="h-96 rounded-2xl bg-canvas-warm animate-pulse border border-line"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* About / Standards Section */}
      <section id="about" className="py-16 lg:py-24 bg-white border-y border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-3xl overflow-hidden border border-line aspect-[4/4.5] bg-canvas-warm">
                <img
                  src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1000&q=80"
                  alt="Three Star Corner studio"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Our Standard
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
                Built for longevity, vetted for authenticity.
              </h2>
              <p className="text-base text-ink-muted leading-relaxed">
                At {settings.storeName}, every item in our catalog—from precision acoustic gear to
                hand-thrown stoneware—is evaluated for material integrity, repairability, and quiet
                utility. No inflated markups, no disposable clutter.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
                <div className="p-5 rounded-2xl bg-canvas border border-line space-y-2">
                  <Truck className="w-5 h-5 text-brand" />
                  <h3 className="text-sm font-semibold text-ink">Insured Dispatch</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Tracked fulfillment with complimentary shipping above{' '}
                    {settings.currencySymbol}
                    {settings.freeShippingThreshold}.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-canvas border border-line space-y-2">
                  <ShieldCheck className="w-5 h-5 text-brand" />
                  <h3 className="text-sm font-semibold text-ink">Hardened Security</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    HttpOnly encrypted sessions and server-verified pricing protect every order.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-canvas border border-line space-y-2">
                  <CheckCircle2 className="w-5 h-5 text-brand" />
                  <h3 className="text-sm font-semibold text-ink">30-Day Returns</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Hassle-free returns and exchanges on all unused items in original packaging.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-16 lg:py-24 bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                Concierge
              </p>
              <h2 className="font-display text-4xl font-semibold text-ink">
                Questions about an object or bulk order?
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Reach our product specialists directly. We respond to all inquiries within one
                business day.
              </p>
              <div className="space-y-3 pt-2 text-sm text-ink">
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-brand" />
                  <span>{settings.supportEmail}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-brand" />
                  <span>{settings.supportPhone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-brand" />
                  <span>742 Mercer Street, Suite 4B, New York</span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-line space-y-4"
            >
              {/* Anti-bot honeypot */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="Product availability, wholesale, or order support"
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we assist you?"
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="px-7 py-3 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition disabled:opacity-60"
              >
                {sending ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
