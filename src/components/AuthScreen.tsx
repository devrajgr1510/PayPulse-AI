import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import { signInWithGooglePopup } from '../lib/firebaseAuth';
import { BrandLogo } from './BrandLogo';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { PublicUser, SupportedLanguage, UserRole } from '../types';

interface AuthScreenProps {
  initialMode: 'login' | 'register';
  initialRole?: UserRole;
  onSuccess: (user: PublicUser) => void;
  onBack: () => void;
}

const DEMO_ACCOUNTS: Array<{ role: UserRole; label: string; email: string; password: string; note: string }> = [
  { role: 'customer', label: 'Customer', email: 'rahul@paypulse.demo', password: 'DemoPay@2026', note: 'Rahul Sharma' },
  { role: 'merchant', label: 'Merchant', email: 'merchant@paypulse.demo', password: 'DemoStore@2026', note: 'Sri Lakshmi Stores' },
  { role: 'admin', label: 'Admin', email: 'admin@paypulse.demo', password: 'DemoAdmin@2026', note: 'Divya Krishnan' },
];

export function AuthScreen({ initialMode, initialRole = 'customer', onSuccess, onBack }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole === 'admin' ? 'customer' : initialRole);
  const [email, setEmail] = useState(initialMode === 'login' ? 'rahul@paypulse.demo' : '');
  const [password, setPassword] = useState(initialMode === 'login' ? 'DemoPay@2026' : '');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [location, setLocation] = useState('Bengaluru');
  const [storeName, setStoreName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('Grocery & Daily Essentials');
  const [preferredLang, setPreferredLang] = useState<SupportedLanguage>('en');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            email,
            mobile,
            password,
            role,
            location,
            preferred_language: preferredLang,
            store_name: role === 'merchant' ? storeName : undefined,
            business_category: role === 'merchant' ? businessCategory : undefined,
          }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate right now.');
    } finally {
      setLoading(false);
    }
  };

  const applyDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const { accessToken } = await signInWithGooglePopup();
      const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/google', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          role: mode === 'register' ? role : 'customer',
          store_name: mode === 'register' && role === 'merchant' ? storeName : undefined,
        }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      setError(
        message.includes('popup')
          ? 'Google sign-in pop-up was cancelled or blocked. Please allow pop-ups and try again.'
          : message
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen pp-canvas px-4 py-10">
      <div className="mx-auto max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#2878FF] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to PayPulse AI
        </button>

        <div className="overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] shadow-[0_20px_50px_-20px_rgba(40,120,255,0.2)]">
          <div
            className="h-1.5 w-full"
            style={{ background: 'linear-gradient(90deg, #2878FF 0%, #7955E8 50%, #24C7D9 75%, #26C99A 100%)' }}
          />
          <div className="p-7">
          <BrandLogo size="md" showTagline />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'login'
              ? 'Sign in to access your sandbox wallet, store, or admin workspace.'
              : 'Create a customer or merchant sandbox account.'}
          </p>

          <div className="mt-5 flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#0D1B38] text-[#071B42] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setEmail(''); setPassword(''); setError(''); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#0D1B38] text-[#071B42] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Register
            </button>
          </div>

          <div className="mt-5">
            <GoogleSignInButton
              onClick={() => void handleGoogleSignIn()}
              loading={googleLoading}
              label={mode === 'login' ? 'Sign in with Google' : 'Continue with Google'}
            />
            <div className="mt-4 flex items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>

          {mode === 'login' && (
            <div className="mt-5">
              <div className="mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Quick-fill sandbox demo credentials
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => applyDemo(acc)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      email === acc.email
                        ? 'border-[#1769FF] bg-[#1769FF]/5 text-[#1769FF]'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#071B42] dark:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{acc.label}</div>
                    <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">{acc.note}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Account type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('customer')}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                        role === 'customer'
                          ? 'border-[#1769FF] bg-[#1769FF]/10 text-[#1769FF]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('merchant')}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                        role === 'merchant'
                          ? 'border-[#1769FF] bg-[#1769FF]/10 text-[#1769FF]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Merchant
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-fullname" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Full name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Kulkarni"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-mobile" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Mobile number
                    </label>
                    <input
                      id="auth-mobile"
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="+91 98450 00000"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-city" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      City
                    </label>
                    <input
                      id="auth-city"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
                    />
                  </div>
                </div>
                {role === 'merchant' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="auth-store" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Store name
                      </label>
                      <input
                        id="auth-store"
                        type="text"
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="e.g., Fresh Basket Mart"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-category" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Category
                      </label>
                      <select
                        id="auth-category"
                        value={businessCategory}
                        onChange={(e) => setBusinessCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                      >
                        <option>Grocery & Daily Essentials</option>
                        <option>Restaurant & Cafe</option>
                        <option>Pharmacy & Wellness</option>
                        <option>Retail & Apparel</option>
                        <option>Services</option>
                      </select>
                    </div>
                  </div>
                )}
                <div>
                  <label htmlFor="auth-lang" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Preferred AI language
                  </label>
                  <select
                    id="auth-lang"
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as SupportedLanguage)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                  >
                    <option value="en">English</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2.5 pr-10 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none focus:ring-2 focus:ring-[#1769FF]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[#E5484D]/10 px-3.5 py-2.5 text-xs font-medium text-[#E5484D]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="pp-gradient-btn w-full min-h-[46px] rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition-all cursor-pointer"
            >
              {loading ? 'Please wait…' : mode === 'login' ? 'Sign in to PayPulse AI' : 'Create sandbox account'}
            </button>
          </form>

          <div className="mt-5 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-4 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#26C99A]" />
            <span>Demo sandbox only. Never enter real bank passwords, OTPs, or UPI PINs.</span>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
