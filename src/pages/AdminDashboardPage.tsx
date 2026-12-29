import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  FolderTree,
  Lock,
  Mail,
  PackageCheck,
  Plus,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
  X,
  Edit3,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';
import { BrandLogo } from '../components/BrandLogo';
import type { Category, Order, Product, StoreSettings } from '../types';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'messages' | 'settings';

interface OverviewData {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalProducts: number;
    lowStockCount: number;
    customerCount: number;
    unreadMessages: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    total: number;
    status: string;
    createdAt: string;
  }>;
  categoryBreakdown: Array<{ name: string; count: number }>;
}

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied';
  createdAt: string;
}

interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  ipAddress: string;
  createdAt: string;
}

export function AdminDashboardPage() {
  const { user, authLoading, setAuthModalOpen, settings, refreshStorefront, notify, formatPrice } =
    useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [messages, setMessages] = useState<ContactMsg[]>([]);
  const [subscribers, setSubscribers] = useState<Array<{ id: string; email: string; createdAt: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCatId, setPCatId] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pComparePrice, setPComparePrice] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pBadge, setPBadge] = useState('');
  const [pShortDesc, setPShortDesc] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImages, setPImages] = useState('');
  const [pVariants, setPVariants] = useState('');
  const [pTags, setPTags] = useState('');
  const [pFeatured, setPFeatured] = useState(false);
  const [pActive, setPActive] = useState(true);

  // New Category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatImg, setNewCatImg] = useState('');

  const loadAllAdminData = useCallback(async () => {
    try {
      const [ov, pr, ct, or, cu, ms, au] = await Promise.all([
        gatewayFetch<OverviewData>('/console/overview'),
        gatewayFetch<{ products: Product[] }>('/console/products'),
        gatewayFetch<{ categories: Category[] }>('/console/categories'),
        gatewayFetch<{ orders: Order[] }>('/console/orders'),
        gatewayFetch<{ customers: CustomerRow[] }>('/console/customers'),
        gatewayFetch<{ messages: ContactMsg[]; subscribers: Array<{ id: string; email: string; createdAt: string }> }>('/console/messages'),
        gatewayFetch<{ logs: AuditLog[] }>('/console/audit-logs'),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(ct.categories);
      setOrders(or.orders);
      setCustomers(cu.customers);
      setMessages(ms.messages);
      setSubscribers(ms.subscribers);
      setAuditLogs(au.logs);
    } catch {
      // handled by auth guard
    }
  }, []);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAllAdminData();
    }
  }, [user, loadAllAdminData]);

  if (authLoading) {
    return <div className="p-16 text-center text-sm text-ink-muted">Verifying credentials...</div>;
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-brand-light text-brand flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-display text-4xl font-semibold text-ink">Restricted Console</h1>
        <p className="text-sm text-ink-muted">
          This area is protected by role-based server verification. Sign in with an administrator
          account to manage inventory, orders, and security settings.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-6 py-3 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
          >
            Administrator Sign In
          </button>
          <Link
            to="/"
            className="px-6 py-3 border border-line-strong text-ink text-sm font-semibold rounded-full"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const openNewProductModal = () => {
    setEditingProduct(null);
    setPTitle('');
    setPSku(`TSC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`);
    setPCatId(categories[0]?.id || '');
    setPBrand('');
    setPPrice('');
    setPComparePrice('');
    setPStock('20');
    setPBadge('');
    setPShortDesc('');
    setPDesc('');
    setPImages('');
    setPVariants('');
    setPTags('');
    setPFeatured(false);
    setPActive(true);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setPTitle(prod.title);
    setPSku(prod.sku);
    setPCatId(prod.categoryId);
    setPBrand(prod.brand);
    setPPrice(String(prod.price));
    setPComparePrice(prod.compareAtPrice ? String(prod.compareAtPrice) : '');
    setPStock(String(prod.stock));
    setPBadge(prod.badge);
    setPShortDesc(prod.shortDescription);
    setPDesc(prod.description);
    setPImages(prod.images.join(', '));
    setPVariants(prod.variants.join(', '));
    setPTags(prod.tags.join(', '));
    setPFeatured(prod.isFeatured);
    setPActive(prod.isActive);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: pTitle,
      sku: pSku,
      categoryId: pCatId,
      brand: pBrand,
      price: Number(pPrice),
      compareAtPrice: pComparePrice ? Number(pComparePrice) : null,
      stock: Number(pStock),
      badge: pBadge,
      shortDescription: pShortDesc,
      description: pDesc,
      images: pImages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      variants: pVariants
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      tags: pTags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured: pFeatured,
      isActive: pActive,
    };

    try {
      if (editingProduct) {
        await gatewayFetch(`/console/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated', 'success');
      } else {
        await gatewayFetch('/console/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Product created', 'success');
      }
      setProductModalOpen(false);
      await loadAllAdminData();
      await refreshStorefront();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Failed to save product', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Delete this product permanently?')) return;
    try {
      await gatewayFetch(`/console/products/${id}`, { method: 'DELETE' });
      notify('Product deleted', 'info');
      await loadAllAdminData();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Delete failed', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await gatewayFetch('/console/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCatName,
          description: newCatDesc,
          imageUrl: newCatImg,
          sortOrder: categories.length + 1,
        }),
      });
      setNewCatName('');
      setNewCatDesc('');
      setNewCatImg('');
      notify('Category created', 'success');
      await loadAllAdminData();
      await refreshStorefront();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Could not create category', 'error');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await gatewayFetch(`/console/categories/${id}`, { method: 'DELETE' });
      notify('Category deleted', 'info');
      await loadAllAdminData();
      await refreshStorefront();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Cannot delete category', 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    try {
      await gatewayFetch(`/console/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Order marked as ${status}`, 'success');
      await loadAllAdminData();
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Status update failed', 'error');
    }
  };

  const handleMessageStatus = async (id: string, status: string) => {
    await gatewayFetch(`/console/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAllAdminData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await gatewayFetch('/console/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      await refreshStorefront();
      notify('Storefront settings saved', 'success');
    } catch (err) {
      notify(err instanceof GatewayError ? err.message : 'Save failed', 'error');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Boxes },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders', icon: PackageCheck },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'messages', label: 'Inbox', icon: Mail },
    { id: 'settings', label: 'Settings & Security', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-canvas">
      {/* Top Bar */}
      <div className="bg-canvas-dark text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              Storefront
            </Link>
            <span className="text-white/20">|</span>
            <BrandLogo size="sm" tone="light" name={settings.storeName || 'Klicko'} />
            <span className="text-xs text-white/50 uppercase tracking-widest hidden sm:inline">
              Console
            </span>
          </div>
          <span className="text-xs text-white/60">Signed in as {user.email}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-ink text-white shadow-sm'
                    : 'bg-white border border-line text-ink-muted hover:text-ink hover:border-line-strong'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && overview && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-line">
                  <p className="text-xs uppercase tracking-wider text-ink-subtle">Gross Revenue</p>
                  <p className="text-2xl font-bold text-ink mt-1 tabular-nums">
                    {formatPrice(overview.kpis.totalRevenue)}
                  </p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-line">
                  <p className="text-xs uppercase tracking-wider text-ink-subtle">Orders</p>
                  <p className="text-2xl font-bold text-ink mt-1 tabular-nums">
                    {overview.kpis.totalOrders}
                  </p>
                  <p className="text-xs text-brand mt-0.5">{overview.kpis.pendingOrders} pending</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-line">
                  <p className="text-xs uppercase tracking-wider text-ink-subtle">Catalog Items</p>
                  <p className="text-2xl font-bold text-ink mt-1 tabular-nums">
                    {overview.kpis.totalProducts}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {overview.kpis.lowStockCount} low stock
                  </p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-line">
                  <p className="text-xs uppercase tracking-wider text-ink-subtle">Customers</p>
                  <p className="text-2xl font-bold text-ink mt-1 tabular-nums">
                    {overview.kpis.customerCount}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {overview.kpis.unreadMessages} unread msgs
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 bg-white p-6 rounded-2xl border border-line">
                  <h2 className="text-sm font-semibold text-ink mb-4">Recent Orders</h2>
                  {overview.recentOrders.length === 0 ? (
                    <p className="text-sm text-ink-muted">No orders placed yet.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {overview.recentOrders.map((o) => (
                        <div key={o.id} className="py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-mono font-semibold text-ink">{o.orderNumber}</p>
                            <p className="text-xs text-ink-subtle">{o.customerName}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-ink tabular-nums">
                              {formatPrice(o.total)}
                            </p>
                            <span className="text-[11px] uppercase font-semibold text-brand">
                              {o.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 bg-white p-6 rounded-2xl border border-line">
                  <h2 className="text-sm font-semibold text-ink mb-4">Inventory by Department</h2>
                  <div className="space-y-3">
                    {overview.categoryBreakdown.map((c) => (
                      <div key={c.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-ink">{c.name}</span>
                          <span className="text-ink-subtle">{c.count} items</span>
                        </div>
                        <div className="h-2 bg-canvas-warm rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(8, c.count * 20))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'products' && (
            <div className="bg-white rounded-2xl border border-line overflow-hidden">
              <div className="p-6 border-b border-line flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Product Catalog</h2>
                  <p className="text-xs text-ink-muted">
                    Add, edit, or archive any product across your store.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-canvas text-xs uppercase text-ink-subtle border-b border-line">
                    <tr>
                      <th className="px-6 py-3.5">Product</th>
                      <th className="px-4 py-3.5">SKU</th>
                      <th className="px-4 py-3.5">Department</th>
                      <th className="px-4 py-3.5">Price</th>
                      <th className="px-4 py-3.5">Stock</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-canvas/60">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.images[0] || 'https://placehold.co/80x80'}
                              alt=""
                              className="w-10 h-10 rounded-lg object-cover border border-line"
                            />
                            <div>
                              <p className="font-semibold text-ink">{p.title}</p>
                              <p className="text-xs text-ink-subtle">{p.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-ink-muted">{p.sku}</td>
                        <td className="px-4 py-4 text-ink-muted">{p.categoryName}</td>
                        <td className="px-4 py-4 font-semibold tabular-nums">
                          {formatPrice(p.price)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              p.stock <= 5
                                ? 'bg-red-50 text-red-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.stock}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="p-1.5 text-ink-muted hover:text-ink"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1.5 text-ink-muted hover:text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddCategory}
                className="md:col-span-5 bg-white p-6 rounded-2xl border border-line space-y-4 self-start"
              >
                <h2 className="text-base font-semibold text-ink">New Department</h2>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Department Name (e.g. Skincare)"
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
                <input
                  type="url"
                  value={newCatImg}
                  onChange={(e) => setNewCatImg(e.target.value)}
                  placeholder="Cover Image URL (https://...)"
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
                >
                  Create Category
                </button>
              </form>

              <div className="md:col-span-7 bg-white rounded-2xl border border-line divide-y divide-line">
                {categories.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-ink text-sm">{c.name}</p>
                      <p className="text-xs text-ink-subtle">
                        /{c.slug} &middot; {c.productCount ?? 0} products
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c.id)}
                      className="p-2 text-ink-subtle hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="bg-white rounded-2xl border border-line overflow-hidden">
              <div className="p-6 border-b border-line">
                <h2 className="text-lg font-semibold text-ink">Order Fulfillment</h2>
              </div>
              <div className="divide-y divide-line">
                {orders.length === 0 ? (
                  <p className="p-8 text-sm text-ink-muted">No orders yet.</p>
                ) : (
                  orders.map((o) => (
                    <div key={o.id} className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <span className="font-mono font-semibold text-ink">{o.orderNumber}</span>
                          <span className="text-xs text-ink-subtle ml-3">
                            {o.customerName} ({o.customerEmail})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-ink tabular-nums">
                            {formatPrice(o.total)}
                          </span>
                          <select
                            value={o.status}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                            className="px-3 py-1.5 text-xs font-semibold border border-line-strong rounded-full bg-canvas"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="processing">Processing</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                      <p className="text-xs text-ink-muted">
                        Ship to: {o.shippingAddress?.line1}, {o.shippingAddress?.city},{' '}
                        {o.shippingAddress?.postalCode}, {o.shippingAddress?.country}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="bg-white rounded-2xl border border-line overflow-hidden">
              <div className="p-6 border-b border-line">
                <h2 className="text-lg font-semibold text-ink">Registered Customers</h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-canvas text-xs uppercase text-ink-subtle border-b border-line">
                  <tr>
                    <th className="px-6 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-6 py-3 text-right">Lifetime Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-6 py-4 font-medium text-ink">{c.name}</td>
                      <td className="px-4 py-4 text-ink-muted">{c.email}</td>
                      <td className="px-4 py-4">{c.orderCount}</td>
                      <td className="px-6 py-4 text-right font-semibold tabular-nums">
                        {formatPrice(c.totalSpent)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'messages' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-line divide-y divide-line">
                <div className="p-6">
                  <h2 className="text-lg font-semibold text-ink">Concierge Inquiries</h2>
                </div>
                {messages.length === 0 ? (
                  <p className="p-6 text-sm text-ink-muted">No messages yet.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="p-6 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm text-ink">
                          {m.subject} — <span className="text-ink-muted">{m.name}</span>
                        </p>
                        <select
                          value={m.status}
                          onChange={(e) => handleMessageStatus(m.id, e.target.value)}
                          className="px-2.5 py-1 text-xs border border-line-strong rounded-full"
                        >
                          <option value="unread">Unread</option>
                          <option value="read">Read</option>
                          <option value="replied">Replied</option>
                        </select>
                      </div>
                      <p className="text-xs text-ink-subtle">{m.email}</p>
                      <p className="text-sm text-ink-muted">{m.message}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white p-6 rounded-2xl border border-line">
                <h3 className="text-sm font-semibold text-ink mb-3">
                  Newsletter Subscribers ({subscribers.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {subscribers.map((s) => (
                    <span
                      key={s.id}
                      className="px-3 py-1 rounded-full bg-canvas border border-line text-xs text-ink"
                    >
                      {s.email}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveSettings}
                className="bg-white p-6 rounded-2xl border border-line space-y-4"
              >
                <h2 className="text-lg font-semibold text-ink">Storefront Configuration</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                      Store Name
                    </label>
                    <input
                      type="text"
                      value={settingsForm.storeName || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, storeName: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                      Tagline
                    </label>
                    <input
                      type="text"
                      value={settingsForm.tagline || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, tagline: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                      Free Shipping Threshold
                    </label>
                    <input
                      type="number"
                      value={settingsForm.freeShippingThreshold || ''}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          freeShippingThreshold: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                      Flat Shipping Fee
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={settingsForm.flatShippingFee || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, flatShippingFee: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Announcement Bar
                  </label>
                  <input
                    type="text"
                    value={settingsForm.announcementText || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, announcementText: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Hero Headline
                  </label>
                  <input
                    type="text"
                    value={settingsForm.heroTitle || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroTitle: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition"
                >
                  Save Settings
                </button>
              </form>

              <div className="bg-white p-6 rounded-2xl border border-line space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-brand" />
                  <h3 className="text-sm font-semibold text-ink">Security Audit Log</h3>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-line text-xs">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between gap-4">
                      <span className="font-mono font-semibold text-ink">{l.action}</span>
                      <span className="text-ink-muted">
                        {l.targetType} {l.targetId}
                      </span>
                      <span className="text-ink-subtle">
                        {new Date(l.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add/Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink/50"
            onClick={() => setProductModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-line shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-display text-2xl font-semibold text-ink">
                {editingProduct ? 'Edit Product' : 'New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Department
                  </label>
                  <select
                    required
                    value={pCatId}
                    onChange={(e) => setPCatId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Price
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Compare-at Price (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={pComparePrice}
                    onChange={(e) => setPComparePrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Stock
                  </label>
                  <input
                    type="number"
                    required
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Badge (e.g. New, Sale, Hot)
                  </label>
                  <input
                    type="text"
                    value={pBadge}
                    onChange={(e) => setPBadge(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Short Summary
                </label>
                <input
                  type="text"
                  value={pShortDesc}
                  onChange={(e) => setPShortDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Full Description
                </label>
                <textarea
                  rows={3}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                  Image URLs (comma-separated)
                </label>
                <input
                  type="text"
                  value={pImages}
                  onChange={(e) => setPImages(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Variants (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={pVariants}
                    onChange={(e) => setPVariants(e.target.value)}
                    placeholder="Obsidian, Warm Silver"
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-ink-muted mb-1">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={pTags}
                    onChange={(e) => setPTags(e.target.value)}
                    placeholder="audio, wireless, desk"
                    className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={pFeatured}
                    onChange={(e) => setPFeatured(e.target.checked)}
                  />
                  Featured on Home
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                  />
                  Active in Catalog
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-line-strong text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-ink text-white text-sm font-semibold hover:bg-brand transition"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
