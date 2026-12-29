import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';

export function Footer() {
  const { settings, categories, notify } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await gatewayFetch('/store/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      notify('Subscribed to dispatches and private releases.', 'success');
      setEmail('');
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-canvas-dark text-canvas border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <h3 className="font-display text-3xl font-semibold text-white">
              {settings.storeName}
            </h3>
            <p className="text-sm text-white/65 leading-relaxed max-w-sm">
              {settings.tagline}. Thoughtfully sourced hardware, home objects, and everyday carry
              backed by verified authenticity and dedicated concierge support.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-white/60 pt-2">
              <ShieldCheck className="w-4 h-4 text-brand" />
              <span>Encrypted Session & Server-Verified Checkout</span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-white/50">
              Departments
            </h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <Link to="/shop" className="hover:text-white transition">
                  All Products
                </Link>
              </li>
              {categories.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link to={`/shop?category=${c.slug}`} className="hover:text-white transition">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-white/50">
              Client Care
            </h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <Link to="/account" className="hover:text-white transition">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/#about" className="hover:text-white transition">
                  Our Philosophy
                </Link>
              </li>
              <li>
                <Link to="/#contact" className="hover:text-white transition">
                  Concierge Contact
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-white/50">
              Private Dispatch
            </h4>
            <p className="text-sm text-white/65">
              Receive seasonal releases and restock alerts. Zero noise.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2 pt-1">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@domain.com"
                className="flex-1 px-4 py-2.5 text-sm bg-white/10 border border-white/15 rounded-full text-white placeholder:text-white/40 focus:outline-none focus:border-brand"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-brand text-white text-sm font-semibold rounded-full hover:bg-brand-hover transition disabled:opacity-60"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <p>
            &copy; {new Date().getFullYear()} {settings.storeName}. All rights reserved.
          </p>
          <p>
            Support: {settings.supportEmail} &middot; {settings.supportPhone}
          </p>
        </div>
      </div>
    </footer>
  );
}
