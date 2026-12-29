import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';
import type { Order } from '../types';

export function CheckoutPage() {
  const { user, cart, cartSubtotal, clearCart, settings, notify, formatPrice } = useStore();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cod' | 'bank_transfer'>('card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const freeThreshold = Number(settings.freeShippingThreshold || 120);
  const flatShipping = Number(settings.flatShippingFee || 9.99);
  const shippingFee = cartSubtotal >= freeThreshold ? 0 : flatShipping;
  const total = cartSubtotal + shippingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await gatewayFetch<{ order: Order }>('/store/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: { line1, city, state, postalCode, country },
          paymentMethod,
          notes,
          items: cart.map((c) => ({
            productId: c.product.id,
            quantity: c.quantity,
            variant: c.variant,
          })),
        }),
      });
      setConfirmedOrder(res.order);
      clearCart();
      notify(`Order ${res.order.orderNumber} confirmed!`, 'success');
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Checkout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-line p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Order Confirmed
          </p>
          <h1 className="font-display text-4xl font-semibold text-ink">
            Thank you for your order
          </h1>
          <p className="text-sm text-ink-muted">
            Your order reference is{' '}
            <span className="font-mono font-semibold text-ink">{confirmedOrder.orderNumber}</span>.
          </p>

          <div className="bg-canvas rounded-2xl p-5 border border-line text-left space-y-3">
            {confirmedOrder.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span className="text-ink">
                  {item.title} &times; {item.quantity}
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}
            <div className="pt-3 border-t border-line flex justify-between text-base font-bold text-ink">
              <span>Total Paid</span>
              <span className="tabular-nums">{formatPrice(confirmedOrder.total)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/shop"
              className="px-6 py-3 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
            >
              Continue Shopping
            </Link>
            {user && (
              <Link
                to="/account"
                className="px-6 py-3 border border-line-strong text-ink text-sm font-semibold rounded-full hover:border-ink transition"
              >
                View Order History
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold text-ink mb-3">Your bag is empty</h1>
        <p className="text-sm text-ink-muted mb-6">Add items to your bag before checking out.</p>
        <Link
          to="/shop"
          className="px-6 py-3 bg-ink text-white text-sm font-semibold rounded-full"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-1">
          Secure Checkout
        </p>
        <h1 className="font-display text-4xl font-semibold text-ink">Complete Your Order</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-line space-y-4">
            <h2 className="text-base font-semibold text-ink">Contact &amp; Shipping</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                Street Address
              </label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="123 Mercer St, Apt 4B"
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  State / Region
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Postal Code
                </label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                Country
              </label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
              />
            </div>
          </div>

          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-line space-y-4">
            <h2 className="text-base font-semibold text-ink">Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'card', label: 'Credit / Debit Card' },
                { id: 'cod', label: 'Cash on Delivery' },
                { id: 'bank_transfer', label: 'Bank Transfer' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaymentMethod(opt.id as 'card' | 'cod' | 'bank_transfer')}
                  className={`p-3.5 rounded-xl border text-sm font-medium text-left transition ${
                    paymentMethod === opt.id
                      ? 'border-ink bg-canvas font-semibold'
                      : 'border-line-strong hover:border-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gate code, preferred delivery window..."
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 bg-white p-6 sm:p-8 rounded-2xl border border-line space-y-5">
            <h2 className="text-base font-semibold text-ink">Order Summary</h2>
            <div className="divide-y divide-line max-h-72 overflow-y-auto">
              {cart.map((item) => (
                <div
                  key={`${item.product.id}-${item.variant}`}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.product.images[0] || ''}
                      alt=""
                      className="w-12 h-14 object-cover rounded-lg border border-line"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{item.product.title}</p>
                      <p className="text-xs text-ink-subtle">
                        Qty {item.quantity} {item.variant ? `· ${item.variant}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-ink tabular-nums">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-line space-y-2 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPrice(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Express Shipping</span>
                <span className="tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : formatPrice(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-ink pt-2 border-t border-line">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              {submitting ? 'Verifying & Placing Order...' : `Place Order · ${formatPrice(total)}`}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-ink-subtle">
              <ShieldCheck className="w-4 h-4 text-brand" />
              Prices and inventory are verified server-side.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
