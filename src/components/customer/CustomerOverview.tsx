import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Car,
  Droplets,
  Eye,
  EyeOff,
  Gift,
  Landmark,
  Lightbulb,
  Plus,
  QrCode,
  Send,
  Shield,
  Smartphone,
  Tv,
  Users,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, formatINR, formatShortDate, greetByLanguage } from '../../lib/api';
import type {
  CustomerDashboardData,
  PublicUser,
  SupportedLanguage,
  TransactionRecord,
} from '../../types';

interface CustomerOverviewProps {
  user: PublicUser;
  data: CustomerDashboardData;
  language: SupportedLanguage;
  onNavigate: (tab: string, preset?: { billCategory?: string; merchantId?: string; recipientUpi?: string; recipientName?: string }) => void;
  onSelectReceipt: (txn: TransactionRecord) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const SPLITPAY_BANNER = '/src/assets/images/splitpay_group_banner_1797665835156.jpg';
const REWARDS_BANNER = '/src/assets/images/rewards_banner_vibrant_1797665834114.jpg';

const BILL_SHORTCUTS = [
  { id: 'mobile', label: 'Mobile', icon: Smartphone, tile: 'bg-[#2878FF]/12 text-[#2878FF]' },
  { id: 'electricity', label: 'Electricity', icon: Zap, tile: 'bg-[#FFBE3D]/20 text-[#C48200] dark:text-[#FFBE3D]' },
  { id: 'water', label: 'Water', icon: Droplets, tile: 'bg-[#24C7D9]/15 text-[#0E94A4] dark:text-[#24C7D9]' },
  { id: 'broadband', label: 'Broadband', icon: Wifi, tile: 'bg-[#7955E8]/12 text-[#7955E8] dark:text-[#B49CFF]' },
  { id: 'dth', label: 'DTH', icon: Tv, tile: 'bg-[#FF6B6B]/14 text-[#E04848] dark:text-[#FF8585]' },
  { id: 'fastag', label: 'FASTag', icon: Car, tile: 'bg-[#26C99A]/15 text-[#149A73] dark:text-[#26C99A]' },
  { id: 'loan', label: 'Loan EMI', icon: Landmark, tile: 'bg-[#2878FF]/12 text-[#2878FF]' },
  { id: 'insurance', label: 'Insurance', icon: Shield, tile: 'bg-[#7955E8]/12 text-[#7955E8] dark:text-[#B49CFF]' },
];

export function CustomerOverview({
  user,
  data,
  language,
  onNavigate,
  onSelectReceipt,
  onRefresh,
  onNotify,
}: CustomerOverviewProps) {
  const [hideBalance, setHideBalance] = useState(data.profile.privacy_hide_balance);
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState('1000');
  const [toppingUp, setToppingUp] = useState(false);

  const firstName = user.full_name.split(' ')[0];

  const handleTopup = async () => {
    const val = Number(topupAmount);
    if (!Number.isFinite(val) || val <= 0) {
      onNotify('Enter a valid demo top-up amount.');
      return;
    }
    setToppingUp(true);
    try {
      await apiFetch('/customer/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amount: val }),
      });
      await onRefresh();
      setTopupOpen(false);
      onNotify(`Added ${formatINR(val)} demo balance to your wallet.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Top-up failed.');
    } finally {
      setToppingUp(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Greeting header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-base font-bold text-white shadow-sm"
            style={{ background: 'linear-gradient(135deg, #2878FF 0%, #7955E8 100%)' }}
          >
            {data.profile.avatar_initials}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#18243A] dark:text-white">
              {greetByLanguage(language, firstName)}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user.location} · {data.profile.upi_id} · {data.profile.loyalty_tier} tier
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('scan')}
          className="pp-gradient-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <QrCode className="h-4 w-4" />
          Scan & Pay
        </button>
      </div>

      {/* Wallet + Quick Actions split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Wallet Card */}
        <div
          className="relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 text-white shadow-[0_20px_48px_-18px_rgba(40,120,255,0.55)] lg:col-span-5"
          style={{ background: 'linear-gradient(135deg, #2878FF 0%, #5B63F5 52%, #7955E8 100%)' }}
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#24C7D9]/25 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-[#FFBE3D]/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-white/85">Available demo wallet balance</div>
              <div className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
                {hideBalance ? '₹ ••••' : formatINR(data.profile.wallet_balance)}
              </div>
              <div className="mt-1 text-xs text-white/80">
                {data.profile.reward_points} reward points · Sandbox only
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              aria-label={hideBalance ? 'Show wallet balance' : 'Hide wallet balance'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
            >
              {hideBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTopupOpen((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#071B42] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Demo Funds
            </button>
            <button
              type="button"
              onClick={() => onNavigate('receive')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5" />
              Receive Money
            </button>
          </div>

          {topupOpen && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/10 p-2.5">
              <input
                type="number"
                min={1}
                max={50000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                aria-label="Demo top-up amount"
                className="w-full rounded-lg bg-white px-3 py-1.5 font-mono text-sm text-[#071B42] focus:outline-none"
              />
              <button
                type="button"
                disabled={toppingUp}
                onClick={handleTopup}
                className="shrink-0 rounded-lg bg-[#16A36A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#128958] cursor-pointer"
              >
                {toppingUp ? 'Adding…' : 'Add'}
              </button>
            </div>
          )}
        </div>

        {/* Weekly Summary + Quick Payments */}
        <div className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-6 shadow-sm lg:col-span-7">
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="pp-card flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#2878FF]/18 bg-[#2878FF]/[0.05] hover:bg-[#2878FF]/[0.1] cursor-pointer p-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2878FF] text-white shadow-sm">
                <QrCode className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#18243A] dark:text-white whitespace-nowrap">Scan & Pay</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('send')}
              className="pp-card flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#7955E8]/18 bg-[#7955E8]/[0.05] hover:bg-[#7955E8]/[0.1] cursor-pointer p-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7955E8] text-white shadow-sm">
                <Send className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#18243A] dark:text-white whitespace-nowrap">Send Money</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="pp-card flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#26C99A]/22 bg-[#26C99A]/[0.07] hover:bg-[#26C99A]/[0.13] cursor-pointer p-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#26C99A] text-[#0B2A22] shadow-sm">
                <Gift className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#18243A] dark:text-white whitespace-nowrap">Rewards</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="pp-card flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#FF6B6B]/22 bg-[#FF6B6B]/[0.06] hover:bg-[#FF6B6B]/[0.12] cursor-pointer p-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B6B] text-white shadow-sm">
                <Bot className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#18243A] dark:text-white whitespace-nowrap">AI Assistant</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex flex-col">
              <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">This week</div>
              <div className="mt-1 font-display text-lg font-bold tabular-nums tracking-tight text-[#071B42] dark:text-white">
                {formatINR(data.summary.weekSpend)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {data.summary.weekDeltaPercent >= 0 ? '+' : ''}
                {data.summary.weekDeltaPercent}% vs last wk
              </div>
            </div>
            <div className="flex flex-col">
              <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Last 30 days</div>
              <div className="mt-1 font-display text-lg font-bold tabular-nums tracking-tight text-[#071B42] dark:text-white">
                {formatINR(data.summary.monthSpend)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {data.summary.successfulCount} successful
              </div>
            </div>
            <div className="flex flex-col">
              <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Received</div>
              <div className="mt-1 font-display text-lg font-bold tabular-nums tracking-tight text-[#16A36A]">
                {formatINR(data.summary.totalReceived)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Demo transfers</div>
            </div>
          </div>
        </div>
      </div>

      {/* Recharge & Bills Grid */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Recharge & bill payments
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('bills')}
            className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
          >
            View all
          </button>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-8">
          {BILL_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('bills', { billCategory: item.id })}
                className="flex min-h-[72px] flex-col items-center justify-center gap-2 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${item.tile}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Visual Feature Strip: SplitPay AI + PulseRewards AI */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {data.splitpaySummary && (
          <section className="pp-card relative flex min-h-[140px] items-center justify-between gap-4 overflow-hidden rounded-3xl border border-[#24C7D9]/25 bg-white dark:bg-[#111A33] p-5 shadow-sm">
            <div className="relative z-10 min-w-0 max-w-[60%]">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E94A4] dark:text-[#24C7D9]">
                <Users className="h-3.5 w-3.5" />
                Smart SplitPay AI
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[#18243A] dark:text-white">
                {data.splitpaySummary.activeGroups} active groups
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-[#169C75] dark:text-[#26C99A] tabular-nums">
                  {formatINR(data.splitpaySummary.owedToYou)} owed to you
                </span>{' '}
                ·{' '}
                <span className="font-semibold text-[#E04848] dark:text-[#FF8585] tabular-nums">
                  {formatINR(data.splitpaySummary.youOwe)} you owe
                </span>
              </p>
              <button
                type="button"
                onClick={() => onNavigate('splitpay')}
                className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#24C7D9] px-3.5 py-1.5 text-xs font-semibold text-[#082F38] hover:bg-[#1BB4C5] transition-colors cursor-pointer"
              >
                Open SplitPay AI
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <img
              src={SPLITPAY_BANNER}
              alt="Friends splitting shared dinner and trip expenses"
              className="hidden sm:block h-28 w-40 shrink-0 rounded-2xl object-cover shadow-md"
            />
          </section>
        )}

        <section className="pp-card relative flex min-h-[140px] items-center justify-between gap-4 overflow-hidden rounded-3xl p-5 text-white shadow-md">
          <img
            src={REWARDS_BANNER}
            alt="PulseRewards gift box and coins banner"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(95deg, rgba(40,120,255,0.92) 0%, rgba(121,85,232,0.78) 56%, rgba(121,85,232,0.22) 100%)' }}
          />
          <div className="relative z-10 min-w-0 max-w-[68%]">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFBE3D]">
              <Gift className="h-3.5 w-3.5" />
              PulseRewards AI
            </div>
            <h2 className="mt-1 font-display text-lg font-bold">
              {data.profile.reward_points} pts · {data.profile.loyalty_tier} tier
            </h2>
            <p className="mt-1 text-xs text-white/85">
              {data.activeCampaigns.length} live merchant offers ready to claim before expiry.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18243A] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Claim Rewards
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Spending Chart + AI Recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
                7-day spending trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live simulated payment activity</p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">INR</span>
          </div>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.summary.dailyTrend}>
                <defs>
                  <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1769FF" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1769FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={48} />
                <Tooltip
                  formatter={(value) => [formatINR(Number(value ?? 0)), 'Spent']}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="spend" stroke="#1769FF" strokeWidth={2.5} fill="url(#spendGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              AI recommendations
            </h2>
            <Lightbulb className="h-4 w-4 text-[#F4A62A]" />
          </div>
          <div className="mt-4 space-y-3">
            {data.recommendations.slice(0, 2).map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#0A1834] p-3.5"
              >
                <div className="text-xs font-semibold text-[#071B42] dark:text-white">{rec.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rec.summary}</p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(rec.action_label.toLowerCase().includes('bill') ? 'bills' : 'rewards')
                  }
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
                >
                  {rec.action_label}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#071B42] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Open AI Assistant
            </button>
          </div>
        </div>
      </div>

      {/* Recent contacts & active offers + recent transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Recent contacts
          </h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.beneficiaries.slice(0, 4).map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1769FF]/10 text-xs font-bold text-[#1769FF]">
                    {b.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#071B42] dark:text-white">{b.name}</div>
                    <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{b.upi_id}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('send', { recipientUpi: b.upi_id, recipientName: b.name })}
                  className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1769FF] hover:bg-[#1769FF]/5 cursor-pointer"
                >
                  Pay
                </button>
              </div>
            ))}
          </div>

          {data.activeCampaigns.length > 0 && (
            <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#071B42] dark:text-white">Personalized offers</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('rewards')}
                  className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
                >
                  All offers
                </button>
              </div>
              <div className="mt-2.5 space-y-2">
                {data.activeCampaigns.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onNavigate('rewards')}
                    className="w-full rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3 text-left hover:bg-[#1769FF]/10 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#071B42] dark:text-white">{c.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {c.merchant_name} · Min spend {formatINR(c.min_spend)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              Recent transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
            >
              See history
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentTransactions.slice(0, 6).map((txn) => {
              const isIn = txn.receiver_user_id === user.id;
              return (
                <button
                  key={txn.id}
                  type="button"
                  onClick={() => onSelectReceipt(txn)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-[#1769FF]">
                      <ArrowUpRight className={`h-4 w-4 ${isIn ? 'rotate-180 text-[#16A36A]' : ''}`} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#071B42] dark:text-white">
                        {isIn ? txn.sender_name : txn.receiver_name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {txn.category} · {formatShortDate(txn.created_at)} ·{' '}
                        <span className={txn.status === 'failed' ? 'text-[#E5484D]' : ''}>{txn.status}</span>
                      </div>
                    </div>
                  </div>
                  <div
                    className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                      isIn && txn.status === 'successful'
                        ? 'text-[#16A36A]'
                        : 'text-[#071B42] dark:text-white'
                    }`}
                  >
                    {isIn && txn.status === 'successful' ? '+' : '-'}
                    {formatINR(txn.amount)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
