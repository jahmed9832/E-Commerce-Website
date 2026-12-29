import { useEffect, useState } from 'react';
import { Package, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';
import type { Order } from '../types';

export function AccountPage() {
  const { user, setAuthModalOpen, refreshSession, notify, formatPrice } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone || '');
    setAddress(user.address || '');
    gatewayFetch<{ orders: Order[] }>('/store/my-orders')
      .then((res) => setOrders(res.orders))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-4xl font-semibold text-ink">Client Account</h1>
        <p className="text-sm text-ink-muted">
          Sign in to view your order history and manage delivery details.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="px-7 py-3 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await gatewayFetch('/session/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, address }),
      });
      await refreshSession();
      notify('Profile updated', 'success');
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-1">Account</p>
        <h1 className="font-display text-4xl font-semibold text-ink">
          Welcome, {user.name.split(' ')[0]}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-4 bg-white p-6 rounded-2xl border border-line space-y-4 self-start"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <UserIcon className="w-4 h-4 text-brand" />
            <h2 className="text-sm font-semibold text-ink">Profile Details</h2>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
              Email
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 text-sm border border-line rounded-lg bg-canvas text-ink-subtle"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
              Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
              Default Address
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-brand" />
            <h2 className="text-base font-semibold text-ink">Order History</h2>
          </div>
          {orders.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-line text-sm text-ink-muted">
              You have not placed any orders yet.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white p-6 rounded-2xl border border-line space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                  <div>
                    <span className="font-mono text-sm font-semibold text-ink">
                      {order.orderNumber}
                    </span>
                    <span className="text-xs text-ink-subtle ml-3">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold uppercase bg-brand-light text-brand">
                    {order.status}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-ink-muted">
                        {item.title} &times; {item.quantity}
                      </span>
                      <span className="font-medium text-ink tabular-nums">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-line flex justify-between text-sm font-bold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(order.total)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
