import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  ShoppingBag,
  ShieldCheck,
  User as UserIcon,
  X,
  LogOut,
  Package,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Navbar() {
  const { user, settings, cartCount, setCartOpen, setAuthModalOpen, logout } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const navLinks = [
    { label: 'Shop All', to: '/shop' },
    { label: 'Collections', to: '/shop?featured=true' },
    { label: 'About', to: '/#about' },
    { label: 'Contact', to: '/#contact' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-line">
      {/* Announcement Bar */}
      {settings.announcementText && (
        <div className="bg-ink text-canvas text-xs tracking-wide py-2 px-4 text-center font-medium">
          {settings.announcementText}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 -ml-2 text-ink hover:text-brand transition"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Brand Wordmark */}
          <Link to="/" className="flex items-baseline gap-2 group">
            <span className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              {settings.storeName}
            </span>
            <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-brand mb-0.5" />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => {
              const active = location.pathname + location.search === link.to;
              return (
                <Link
                  key={link.label}
                  to={link.to}
                  className={`text-sm font-medium transition-colors ${
                    active ? 'text-brand' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {searchOpen ? (
              <form onSubmit={handleSearch} className="hidden sm:flex items-center">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search objects..."
                  autoFocus
                  className="w-48 lg:w-64 px-3 py-1.5 text-sm bg-white border border-line-strong rounded-full focus:outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="ml-1.5 p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="p-2 text-ink-muted hover:text-ink transition"
                aria-label="Search catalog"
              >
                <Search className="w-5 h-5" />
              </button>
            )}

            {/* Admin Shortcut */}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-light text-brand text-xs font-semibold hover:bg-brand hover:text-white transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}

            {/* Account */}
            <div className="relative">
              {user ? (
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-full hover:bg-canvas-warm transition text-sm font-medium text-ink"
                >
                  <UserIcon className="w-4 h-4 text-ink-muted" />
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line-strong text-sm font-medium text-ink hover:border-ink transition"
                >
                  <UserIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign In</span>
                </button>
              )}

              {user && accountMenuOpen && (
                <div
                  onMouseLeave={() => setAccountMenuOpen(false)}
                  className="absolute right-0 mt-2 w-52 bg-white border border-line rounded-xl shadow-xl py-1.5 z-50"
                >
                  <div className="px-4 py-2 border-b border-line">
                    <p className="text-xs font-semibold text-ink truncate">{user.name}</p>
                    <p className="text-xs text-ink-subtle truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/account"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink hover:bg-canvas-warm"
                  >
                    <Package className="w-4 h-4 text-ink-muted" />
                    Orders & Profile
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-brand font-medium hover:bg-canvas-warm"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Admin Console
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-700 hover:bg-red-50 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-ink text-white text-sm font-medium hover:bg-ink/90 transition"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              {cartCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-brand text-white text-xs font-semibold">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-line bg-white px-4 py-4 space-y-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="flex-1 px-3 py-2 text-sm border border-line rounded-lg focus:outline-none focus:border-brand"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-ink text-white text-sm font-medium rounded-lg"
            >
              Go
            </button>
          </form>
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-ink hover:text-brand"
              >
                {link.label}
              </Link>
            ))}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-semibold text-brand"
              >
                Admin Console
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
