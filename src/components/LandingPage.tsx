import { ArrowRight, Globe2, Lock, ShieldCheck, Store, TrendingUp, Users, Wallet } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { UserRole } from '../types';

const HERO_IMAGE = '/src/assets/images/hero_paypulse_fintech_1797662327259.jpg';
const STORE_IMAGE = '/src/assets/images/store_sri_lakshmi_1797662326636.jpg';
const REWARDS_BANNER = '/src/assets/images/rewards_banner_vibrant_1797665834114.jpg';
const SPLITPAY_BANNER = '/src/assets/images/splitpay_group_banner_1797665835156.jpg';
const MERCHANT_QR_BANNER = '/src/assets/images/merchant_qr_banner_1797665835394.jpg';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register', role?: UserRole) => void;
  onQuickDemo: (role: UserRole) => void;
  onGoogleSignIn: () => void;
  googleLoading?: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
}

export function LandingPage({ onOpenAuth, onQuickDemo, onGoogleSignIn, googleLoading = false }: LandingPageProps) {
  return (
    <div className="min-h-screen pp-canvas text-[#18243A] dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B1228]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#challenges" className="hover:text-[#2878FF] transition-colors whitespace-nowrap shrink-0">
              Solutions
            </a>
            <a href="#showcase" className="hover:text-[#7955E8] transition-colors whitespace-nowrap shrink-0">
              Super App
            </a>
            <a href="#workspaces" className="hover:text-[#2878FF] transition-colors whitespace-nowrap shrink-0">
              Workspaces
            </a>
            <a href="#security" className="hover:text-[#26C99A] transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="pp-gradient-btn min-h-[40px] rounded-xl px-5 py-2 text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="mx-auto max-w-7xl px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#7955E8]/10 px-3 py-1 text-xs font-semibold text-[#7955E8] dark:bg-[#7955E8]/20 dark:text-[#C4B5FD]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#26C99A]" />
                Payments · Win Acceptance and Engagement
              </div>
              <h1
                className="mt-4 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#18243A] dark:text-white sm:text-5xl lg:text-[54px]"
                style={{ textWrap: 'balance' }}
              >
                Accept more.{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{ backgroundImage: 'linear-gradient(100deg, #2878FF 0%, #7955E8 58%, #24C7D9 100%)' }}
                >
                  Engage more.
                </span>{' '}
                Grow more.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                PayPulse AI unites everyday Indian QR payments, smart bill splitting, mission rewards, merchant acceptance intelligence, and multilingual AI in one vibrant connected sandbox ecosystem.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-2.5 lg:flex-nowrap">
                <button
                  type="button"
                  onClick={() => onQuickDemo('customer')}
                  className="pp-gradient-btn inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch Demo
                  <ArrowRight className="h-4 w-4" />
                </button>
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  loading={googleLoading}
                  fullWidth={false}
                />
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex min-h-[46px] items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A33] px-4 py-2.5 text-sm font-semibold text-[#18243A] dark:text-white hover:border-[#2878FF] hover:text-[#2878FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create Account
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>English · हिन्दी · ಕನ್ನಡ AI</span>
                <span aria-hidden="true">·</span>
                <span>Shared Live Database</span>
                <span aria-hidden="true">·</span>
                <span>Sandbox Mode (No Real Funds)</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div
                className="relative h-full min-h-[340px] overflow-hidden rounded-3xl p-1 shadow-[0_24px_60px_-20px_rgba(40,120,255,0.35)]"
                style={{ background: 'linear-gradient(135deg, #2878FF 0%, #7955E8 52%, #24C7D9 100%)' }}
              >
                <div className="relative h-full w-full overflow-hidden rounded-[22px] bg-[#121D36]">
                  <img
                    src={HERO_IMAGE}
                    alt="Customer scanning a QR payment stand at a modern Bengaluru cafe counter"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121D36]/85 via-[#121D36]/15 to-transparent" />
                  <div className="absolute bottom-6 left-6 right-6 text-white">
                    <div className="text-xs font-semibold text-[#24C7D9]">
                      Indiranagar, Bengaluru · Simulated QR Ecosystem
                    </div>
                    <div className="mt-1 font-display text-lg font-bold">
                      From scan-and-pay to repeat-visit offers in seconds
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column colourful proof strip below hero split */}
          <div className="mt-10 grid grid-cols-2 gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-6 shadow-sm lg:grid-cols-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-1.5 shrink-0 rounded-full bg-[#2878FF]" />
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#18243A] dark:text-white">3 Roles</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Customer, Merchant & Admin synced live</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="h-10 w-1.5 shrink-0 rounded-full bg-[#7955E8]" />
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#18243A] dark:text-white">23 Tables</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Normalized schema for payments & AI</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="h-10 w-1.5 shrink-0 rounded-full bg-[#24C7D9]" />
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#18243A] dark:text-white">3 Languages</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">English, Hindi & Kannada voice-ready AI</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="h-10 w-1.5 shrink-0 rounded-full bg-[#26C99A]" />
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#18243A] dark:text-white">Zero Real PIN</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Clearly labelled offline sandbox simulation</div>
              </div>
            </div>
          </div>
        </section>

        {/* Visual Super-App Feature Showcase */}
        <section id="showcase" className="mx-auto max-w-7xl px-6 pb-16">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-semibold text-[#7955E8]">Super-App Highlights</div>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#18243A] dark:text-white">
                Designed to delight customers and grow local stores
              </h2>
            </div>
          </div>
          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => onQuickDemo('customer')}
              className="pp-card group overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] text-left cursor-pointer"
            >
              <div className="aspect-[16/9] overflow-hidden bg-[#2878FF]">
                <img
                  src={REWARDS_BANNER}
                  alt="PulseRewards AI gift box, coins, and coupons illustration"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-[#7955E8]">PulseRewards AI</div>
                <h3 className="mt-1 font-display text-lg font-bold text-[#18243A] dark:text-white">
                  Missions, coupons & cashback
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Claim weekly rewards, discover nearby demo offers, and ask AI which reward expires next.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onQuickDemo('customer')}
              className="pp-card group overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] text-left cursor-pointer"
            >
              <div className="aspect-[16/9] overflow-hidden bg-[#7955E8]">
                <img
                  src={SPLITPAY_BANNER}
                  alt="Friends splitting dinner and travel bills with Smart SplitPay AI"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-[#24C7D9]">Smart SplitPay AI</div>
                <h3 className="mt-1 font-display text-lg font-bold text-[#18243A] dark:text-white">
                  Split bills in one tap
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Divide group expenses equally, by custom rupee share, or percentage with instant demo settlement.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onQuickDemo('merchant')}
              className="pp-card group overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] text-left cursor-pointer"
            >
              <div className="aspect-[16/9] overflow-hidden bg-[#26C99A]">
                <img
                  src={MERCHANT_QR_BANNER}
                  alt="Modern merchant storefront with QR stand and growth arrow"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <div className="text-xs font-semibold text-[#26C99A]">Merchant Acceptance</div>
                <h3 className="mt-1 font-display text-lg font-bold text-[#18243A] dark:text-white">
                  Instant QR & AI Copilot
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Track peak hours, reduce payment friction patterns, and launch opt-in loyalty campaigns.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Three Official Hackathon Challenges */}
        <section id="challenges" className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0A162E] py-16">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-[#1769FF]">Core Product Strategy</div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#071B42] dark:text-white">
                Solving the three core challenges in Indian digital payments
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-slate-200 dark:border-slate-700 pt-5">
                <TrendingUp className="h-5 w-5 text-[#1769FF]" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#071B42] dark:text-white">
                  01. Win the merchant&apos;s payment mix
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Real-time acceptance diagnostics pinpoint issuer timeouts, peak-hour friction, and method success rates — helping merchants recover checkout intent with actionable wallet prompts.
                </p>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 pt-5">
                <Globe2 className="h-5 w-5 text-[#1769FF]" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#071B42] dark:text-white">
                  02. The next 100 million Indians online
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Mobile-first touch layouts paired with English, Hindi, and Kannada conversational AI and browser voice input lower onboarding friction for Tier 2, Tier 3, and Tier 4 users.
                </p>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 pt-5">
                <Wallet className="h-5 w-5 text-[#1769FF]" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#071B42] dark:text-white">
                  03. A reason to open every week
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Weekly AI spending summaries, opt-in merchant cashback campaigns, loyalty tiers, and utility bill reminders turn occasional transfers into recurring engagement.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Demo Workspaces */}
        <section id="workspaces" className="mx-auto max-w-7xl px-6 py-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="text-xs font-semibold text-[#1769FF]">Connected Sandbox Ecosystem</div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#071B42] dark:text-white">
                Explore all three live workspaces
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-600 dark:text-slate-300">
              Transactions, reward points, and opt-in merchant campaigns synchronize immediately across the shared backend database.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="pp-card flex flex-col rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2878FF]/12 text-[#2878FF]">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#18243A] dark:text-white">
                Customer Wallet
              </h3>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Rahul Sharma · Bengaluru · Silver Tier
              </p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Scan merchant QR codes, split group bills, pay utility bills, claim cashback offers, download receipts, and ask the multilingual AI assistant.
              </p>
              <button
                type="button"
                onClick={() => onQuickDemo('customer')}
                className="pp-gradient-btn mt-6 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-all cursor-pointer"
              >
                Enter Customer App
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pp-card flex flex-col rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7955E8]/12 text-[#7955E8]">
                <Store className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#18243A] dark:text-white">
                Merchant Dashboard
              </h3>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Sri Lakshmi Stores · Indiranagar
              </p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Track QR collections, diagnose payment failure patterns, ask AI Merchant Copilot, and approve opt-in loyalty campaigns.
              </p>
              <button
                type="button"
                onClick={() => onQuickDemo('merchant')}
                className="mt-6 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#7955E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6644D1] transition-colors cursor-pointer"
              >
                Enter Merchant App
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pp-card flex flex-col rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#26C99A]/14 text-[#169C75] dark:text-[#26C99A]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#18243A] dark:text-white">
                Admin Operations
              </h3>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Role-based platform governance
              </p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Monitor platform transaction volume, manage user & merchant status, inspect audit logs, tune reward rules, and verify HMAC webhooks.
              </p>
              <button
                type="button"
                onClick={() => onQuickDemo('admin')}
                className="mt-6 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#26C99A] px-4 py-2 text-sm font-semibold text-[#0B2A22] hover:bg-[#1FB68B] transition-colors cursor-pointer"
              >
                Enter Admin Panel
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Merchant Spotlight */}
        <section id="merchant-ai" className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0A162E] py-16">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-100">
                <img
                  src={STORE_IMAGE}
                  alt="Sri Lakshmi Stores modern grocery checkout counter in Bengaluru"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="text-xs font-semibold text-[#1769FF]">Demo Merchant Showcase</div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#071B42] dark:text-white">
                Built for Sri Lakshmi Stores and millions of neighborhood merchants
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Every simulated payment from Rahul Sharma updates the store&apos;s revenue chart, peak-hour tracker, and AI Payment Acceptance Engine immediately. Merchants see transparent recommendations and approve every opt-in offer before it reaches customers.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 dark:border-slate-800 pt-5 text-sm">
                <div>
                  <div className="font-semibold text-[#071B42] dark:text-white">Merchant Copilot</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Ask why payments fail, peak hours, or monthly growth using live store records.
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-[#071B42] dark:text-white">Honest AI Boundaries</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Diagnostics identify friction patterns without falsely claiming UPI routing control.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section id="security" className="mx-auto max-w-7xl px-6 py-16">
          <div
            className="rounded-3xl p-8 text-white sm:p-12 shadow-[0_24px_60px_-24px_rgba(40,120,255,0.45)]"
            style={{ background: 'linear-gradient(135deg, #121D36 0%, #1F2E5C 55%, #37236E 100%)' }}
          >
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <ShieldCheck className="h-7 w-7 text-[#24C7D9]" />
                <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                  Security-first payment architecture
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Designed with real fintech guardrails: salted password hashing, role-based access enforcement, payment idempotency, masked bank details, and signed webhook checks.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
                <div className="border-t border-white/15 pt-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Lock className="h-4 w-4 text-[#4D8DFF]" />
                    Zero Real Credentials
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Never collects actual UPI PINs, OTPs, CVVs, or banking passwords. Bank displays remain masked.
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4">
                  <div className="text-sm font-semibold">Server-Side AI Proxy</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Model credentials stay strictly server-side with automatic deterministic rules fallback.
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4">
                  <div className="text-sm font-semibold">Payment Idempotency</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Unique idempotency keys guard against accidental double-charges on retries.
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4">
                  <div className="text-sm font-semibold">Full Audit Trail</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Sign-ins, payments, redemptions, and admin updates record immutable audit entries.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071530] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row">
          <div>
            <span className="font-display font-bold text-[#071B42] dark:text-white">PayPulse AI</span>
            {' · '}Accept More. Engage More. Grow More.
          </div>
          <div>Sandbox Demonstration · Production payments require an authorized regulated provider.</div>
        </div>
      </footer>
    </div>
  );
}
