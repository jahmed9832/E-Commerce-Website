import { useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GatewayError, gatewayFetch } from '../lib/gateway';
import { BrandLogo } from './BrandLogo';
import type { User } from '../types';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, refreshSession, notify } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await gatewayFetch<{ user: User }>('/session/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        notify('Welcome back to Klicko', 'success');
      } else {
        await gatewayFetch<{ user: User }>('/session/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, phone }),
        });
        notify('Account created successfully', 'success');
      }
      await refreshSession();
      setAuthModalOpen(false);
      setPassword('');
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-xs"
        onClick={() => setAuthModalOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-line shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-line flex items-center justify-between bg-canvas">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" tone="dark" showWordmark={false} />
            <h3 className="font-display text-2xl font-semibold text-ink">
              {mode === 'login' ? 'Sign In to Klicko' : 'Create Account'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="p-1.5 text-ink-muted hover:text-ink rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Vance"
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                Phone (Optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2.5 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-ink text-white text-sm font-semibold rounded-full hover:bg-brand transition disabled:opacity-60"
          >
            {loading
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In Securely'
                : 'Create Account'}
          </button>

          <p className="text-center text-xs text-ink-muted pt-1">
            {mode === 'login' ? (
              <>
                New to Klicko?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className="text-brand font-semibold hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-brand font-semibold hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
