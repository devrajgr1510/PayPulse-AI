import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Landmark,
  LogOut,
  Megaphone,
  Pause,
  Play,
  QrCode,
  Repeat,
  ShieldCheck,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch, formatDateTime, formatINR, formatShortDate } from '../../lib/api';
import { QrCodeView } from '../QrCodeView';
import type { MerchantDashboardData, PublicUser, TransactionRecord } from '../../types';

const MERCHANT_QR_BANNER = '/src/assets/images/merchant_qr_banner_1797665835394.jpg';
const METHOD_COLORS = ['#2878FF', '#7955E8', '#26C99A', '#FFBE3D', '#24C7D9'];

interface MerchantOverviewProps {
  data: MerchantDashboardData;
  onNavigate: (tab: string) => void;
  onSelectReceipt: (txn: TransactionRecord) => void;
  onSwitchToCustomerSim: () => void;
}

export function MerchantOverview({
  data,
  onNavigate,
  onSelectReceipt,
  onSwitchToCustomerSim,
}: MerchantOverviewProps) {
  const { merchant, metrics } = data;

  return (
    <div className="animate-fade-in space-y-6">
      {/* Vibrant Merchant Growth Banner */}
      <div className="grid grid-cols-1 items-stretch gap-5 overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-5 shadow-sm lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-[#169C75] dark:text-[#26C99A]">Verified Merchant</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.merchant_code}</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.business_category}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[#18243A] dark:text-white sm:text-3xl">
            {merchant.store_name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{merchant.business_address}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('qr')}
              className="pp-gradient-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              Show Store QR
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#7955E8]/30 bg-[#7955E8]/8 px-4 py-2 text-xs font-semibold text-[#7955E8] dark:text-[#C4B5FD] hover:bg-[#7955E8]/15 cursor-pointer"
            >
              <Bot className="h-3.5 w-3.5" />
              Ask AI Copilot
            </button>
            <button
              type="button"
              onClick={onSwitchToCustomerSim}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Simulate Customer Pay
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="relative min-h-[168px] overflow-hidden rounded-2xl bg-[#2878FF] lg:col-span-5">
          <img
            src={MERCHANT_QR_BANNER}
            alt="Vibrant storefront QR payment stand and growth illustration"
            className="h-full max-h-48 w-full object-cover lg:max-h-full"
          />
          <div
            className="absolute inset-0 flex flex-col justify-end p-4 text-right text-white"
            style={{ background: 'linear-gradient(270deg, rgba(24,36,58,0.82) 0%, rgba(24,36,58,0.38) 55%, rgba(24,36,58,0) 100%)' }}
          >
            <div className="text-[11px] font-semibold text-[#26C99A]">Live Store Analytics</div>
            <div className="font-display text-base font-bold leading-snug">
              {metrics.successRatePercent}% acceptance
            </div>
          </div>
        </div>
      </div>

      {/* Colour-coded KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="pp-card rounded-2xl border border-[#2878FF]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s collection</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2878FF]/12 text-[#2878FF]">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {formatINR(metrics.todayCollection)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Peak hour · {metrics.peakHourLabel}
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#7955E8]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly collection</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7955E8]/12 text-[#7955E8] dark:text-[#C4B5FD]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {formatINR(metrics.monthCollection)}
          </div>
          <div className="mt-1 text-[11px] text-[#169C75] dark:text-[#26C99A] font-semibold">
            {metrics.monthGrowthPercent >= 0 ? '+' : ''}
            {metrics.monthGrowthPercent}% vs prior 30d
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#26C99A]/25 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Payment success rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#26C99A]/15 text-[#149A73] dark:text-[#26C99A]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#169C75] dark:text-[#26C99A]">
            {metrics.successRatePercent}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {metrics.successfulTransactions} ok · {metrics.failedTransactions} failed
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#FFBE3D]/30 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Returning customers</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFBE3D]/22 text-[#B47700] dark:text-[#FFBE3D]">
              <Repeat className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {metrics.returningCustomerPercent}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Avg ticket {formatINR(metrics.avgTransactionValue)}
          </div>
        </div>
      </div>

      {/* Revenue + Payment Method Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-8">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            14-day revenue trend
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Updated live as simulated QR payments settle</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.dailyRevenue}>
                <defs>
                  <linearGradient id="mrcRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7955E8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2878FF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  formatter={(v) => [formatINR(Number(v ?? 0)), 'Revenue']}
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#7955E8" strokeWidth={2.5} fill="url(#mrcRevGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Payment methods
          </h2>
          <div className="mt-2 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.methodBreakdown}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={3}
                  isAnimationActive={false}
                >
                  {metrics.methodBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={METHOD_COLORS[idx % METHOD_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {metrics.methodBreakdown.map((m, idx) => (
              <div key={m.method} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: METHOD_COLORS[idx % METHOD_COLORS.length] }}
                  />
                  {m.label}
                </span>
                <span className="font-mono tabular-nums text-[#071B42] dark:text-white">
                  {m.successRate}% ok
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Insights + Recent Store Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              AI acceptance insights
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('acceptance')}
              className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
            >
              Deep dive
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {metrics.acceptanceRecommendations.slice(0, 2).map((rec, i) => (
              <div key={i} className="rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3.5">
                <div className="text-xs font-semibold text-[#071B42] dark:text-white">{rec.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rec.summary}</p>
              </div>
            ))}
          </div>

          <h3 className="mt-5 text-sm font-bold text-[#071B42] dark:text-white">Top returning buyers</h3>
          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {data.topCustomers.slice(0, 4).map((c) => (
              <div key={c.name} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold text-[#071B42] dark:text-white">{c.name}</div>
                  <div className="text-slate-500 dark:text-slate-400">{c.visits} successful visits</div>
                </div>
                <div className="font-mono font-semibold tabular-nums text-[#071B42] dark:text-white">
                  {formatINR(c.spend)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              Recent payments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
            >
              View ledger
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentTransactions.slice(0, 7).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectReceipt(t)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1 rounded-lg cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#071B42] dark:text-white">{t.sender_name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {t.txn_ref} · {formatShortDate(t.created_at)} ·{' '}
                    <span className={t.status === 'failed' ? 'text-[#E5484D] font-medium' : ''}>{t.status}</span>
                  </div>
                </div>
                <div className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#071B42] dark:text-white">
                  {formatINR(t.amount)}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MerchantQrView({
  data,
  onSwitchToCustomerSim,
  onNotify,
}: {
  data: MerchantDashboardData;
  onSwitchToCustomerSim: () => void;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">Merchant QR acceptance</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Download, print, or share your verified PayPulse AI store standee.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-8 lg:col-span-6">
          <QrCodeView
            payload={data.qrCode?.upi_payload || `upi://pay?pa=${data.merchant.upi_id}&cu=INR`}
            label={data.merchant.store_name}
            sublabel={data.qrCode?.qr_code_ref || data.merchant.merchant_code}
            upiId={data.merchant.upi_id}
            size={230}
            onNotify={onNotify}
          />
        </div>
        <div className="space-y-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Standee stats</h2>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Recorded scans</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#071B42] dark:text-white">
                  {data.qrCode?.scans_count ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Settlement balance</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#071B42] dark:text-white">
                  {formatINR(data.merchant.wallet_settlement_balance)}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-[#071B42] dark:text-white">Test end-to-end checkout</div>
            <p className="mt-1">
              Switch to the Rahul Sharma customer demo to scan this exact QR code, submit a simulated payment, and watch your merchant totals update live.
            </p>
            <button
              type="button"
              onClick={onSwitchToCustomerSim}
              className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E56DB] cursor-pointer"
            >
              Simulate Customer Payment
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MerchantAcceptanceView({
  data,
  onNavigate,
}: {
  data: MerchantDashboardData;
  onNavigate: (tab: string) => void;
}) {
  const { metrics } = data;
  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
            AI payment acceptance engine
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Data-backed diagnostics analyzing failures, peak hours, and method trends for {data.merchant.store_name}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('ai')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
        >
          <Bot className="h-3.5 w-3.5" />
          Ask Copilot
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Hourly revenue & failed attempts
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.hourlyDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="hourLabel" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={48} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="revenue" name="Revenue (INR)" fill="#1769FF" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Failure pattern breakdown
          </h2>
          {metrics.failureReasons.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No failed demo transactions recorded yet. Try toggling &quot;Simulate bank timeout&quot; in Customer Scan & Pay.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {metrics.failureReasons.map((fr) => (
                <div key={fr.reason}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#071B42] dark:text-white">{fr.reason}</span>
                    <span className="font-mono tabular-nums text-[#E5484D]">
                      {fr.count} ({fr.sharePercent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-[#E5484D]" style={{ width: `${fr.sharePercent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            <Activity className="mb-1 h-3.5 w-3.5 text-[#1769FF]" />
            PayPulse AI diagnoses merchant-side trends and recommends fallback UX prompts. It cannot directly control external UPI routing or guarantee bank authorization.
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {metrics.acceptanceRecommendations.map((rec, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5"
          >
            <div className="text-xs font-semibold capitalize text-[#1769FF]">{rec.priority} priority</div>
            <h3 className="mt-1 font-display text-base font-bold text-[#071B42] dark:text-white">{rec.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rec.summary}</p>
            <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {rec.impact}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function MerchantCampaignsView({
  data,
  onRefresh,
  onNotify,
}: {
  data: MerchantDashboardData;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'flat_cashback' | 'percent' | 'bonus_points'>('flat_cashback');
  const [discountValue, setDiscountValue] = useState('30');
  const [minSpend, setMinSpend] = useState('399');
  const [pointsCost, setPointsCost] = useState('50');
  const [segment, setSegment] = useState(data.segments[0]?.name || 'Repeat Weekly Grocery Buyers');
  const [approveNow, setApproveNow] = useState(true);
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setCreating(true);
    try {
      await apiFetch('/merchant/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          discount_type: discountType,
          discount_value: Number(discountValue),
          min_spend: Number(minSpend),
          points_cost: Number(pointsCost),
          target_segment: segment,
          approve_now: approveNow,
        }),
      });
      setTitle('');
      setDescription('');
      await onRefresh();
      onNotify(
        approveNow
          ? 'Campaign approved & published to opted-in customers.'
          : 'Campaign draft saved pending your approval.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create campaign.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (id: string, action: 'approve' | 'pause') => {
    try {
      await apiFetch(`/merchant/campaigns/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await onRefresh();
      onNotify(action === 'approve' ? 'Campaign activated.' : 'Campaign paused.');
    } catch {
      onNotify('Could not update campaign.');
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Customer engagement campaigns
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Merchant approval is required before any offer reaches opted-in customer accounts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#1769FF]" />
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Create offer</h2>
          </div>
          <div>
            <label htmlFor="cmp-title" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Offer title
            </label>
            <input
              id="cmp-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., ₹40 Back on Weekend Staples"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cmp-desc" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Customer message
            </label>
            <textarea
              id="cmp-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Clear terms for opted-in buyers…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cmp-type" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Type
              </label>
              <select
                id="cmp-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'flat_cashback' | 'percent' | 'bonus_points')}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              >
                <option value="flat_cashback">Flat Cashback (₹)</option>
                <option value="percent">Percent Off (%)</option>
                <option value="bonus_points">Bonus Points (×)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cmp-val" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Value
              </label>
              <input
                id="cmp-val"
                type="number"
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 font-mono text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cmp-min" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Min spend (₹)
              </label>
              <input
                id="cmp-min"
                type="number"
                min={0}
                value={minSpend}
                onChange={(e) => setMinSpend(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 font-mono text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cmp-pts" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Points cost
              </label>
              <input
                id="cmp-pts"
                type="number"
                min={10}
                value={pointsCost}
                onChange={(e) => setPointsCost(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 font-mono text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label htmlFor="cmp-seg" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Customer segment (opt-in only)
            </label>
            <select
              id="cmp-seg"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            >
              <option>Repeat Weekly Grocery Buyers</option>
              <option>Evening Peak Shoppers (6–8 PM)</option>
              <option>All Opt-in Bengaluru Customers</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={approveNow}
              onChange={(e) => setApproveNow(e.target.checked)}
              className="h-4 w-4 accent-[#1769FF]"
            />
            Approve and publish immediately to opted-in customers
          </label>
          <button
            type="submit"
            disabled={creating}
            className="w-full min-h-[44px] rounded-xl bg-[#1769FF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
          >
            {creating ? 'Publishing…' : approveNow ? 'Approve & Launch Campaign' : 'Save Draft'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          {data.campaigns.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold capitalize ${
                        c.status === 'active' ? 'text-[#16A36A]' : 'text-slate-500'
                      }`}
                    >
                      {c.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{c.target_segment}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#071B42] dark:text-white">{c.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
                </div>
                {c.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => handleToggle(c.id, 'pause')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleToggle(c.id, 'approve')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#16A36A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Approve
                  </button>
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Impressions</div>
                  <div className="font-mono font-bold tabular-nums text-[#071B42] dark:text-white">{c.impressions}</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Redemptions</div>
                  <div className="font-mono font-bold tabular-nums text-[#071B42] dark:text-white">{c.redemptions}</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Attributed revenue</div>
                  <div className="font-mono font-bold tabular-nums text-[#16A36A]">
                    {formatINR(c.revenue_attributed)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MerchantProfileView({
  user,
  data,
  onUserUpdated,
  onRefresh,
  onLogout,
  onNotify,
}: {
  user: PublicUser;
  data: MerchantDashboardData;
  onUserUpdated: (u: PublicUser) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}) {
  const [storeName, setStoreName] = useState(data.merchant.store_name);
  const [ownerName, setOwnerName] = useState(user.full_name);
  const [category, setCategory] = useState(data.merchant.business_category);
  const [address, setAddress] = useState(data.merchant.business_address);
  const [phone, setPhone] = useState(data.merchant.contact_phone);
  const [autoSettle, setAutoSettle] = useState(data.merchant.auto_settlement_enabled);
  const [notifs, setNotifs] = useState(data.merchant.notifications_enabled);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>('/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: ownerName,
          mobile: phone,
          store_name: storeName,
          business_category: category,
          business_address: address,
          auto_settlement_enabled: autoSettle,
          notifications_enabled: notifs,
        }),
      });
      onUserUpdated(res.user);
      await onRefresh();
      onNotify('Store profile updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save store profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">Merchant profile</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data.merchant.merchant_code} · Joined {formatDateTime(data.merchant.created_at)}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5484D]/30 px-4 py-2 text-xs font-semibold text-[#E5484D] hover:bg-[#E5484D]/10 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#071B42] dark:text-white">
            <Store className="h-4 w-4 text-[#1769FF]" />
            Business details
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="m-store" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Store name
              </label>
              <input
                id="m-store"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="m-owner" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Owner name
              </label>
              <input
                id="m-owner"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="m-cat" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <input
                id="m-cat"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="m-phone" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Contact phone
              </label>
              <input
                id="m-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label htmlFor="m-addr" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Business address
            </label>
            <input
              id="m-addr"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Automatic daily demo settlement</span>
              <input type="checkbox" checked={autoSettle} onChange={(e) => setAutoSettle(e.target.checked)} className="h-4 w-4 accent-[#1769FF]" />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Instant payment & acceptance insight alerts</span>
              <input type="checkbox" checked={notifs} onChange={(e) => setNotifs(e.target.checked)} className="h-4 w-4 accent-[#1769FF]" />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] rounded-xl bg-[#1769FF] px-5 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save business profile'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#16A36A]">
              <CheckCircle2 className="h-4 w-4" />
              Verification status: {data.merchant.verification_status}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sandbox verified merchant profile for demonstration.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#071B42] dark:text-white">
                Settlement account (masked)
              </h2>
              <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
            </div>
            <div className="mt-3 space-y-2">
              {data.bankAccounts.map((acct) => (
                <div key={acct.id} className="flex items-center gap-3 rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3">
                  <Landmark className="h-4 w-4 text-[#1769FF]" />
                  <div>
                    <div className="text-xs font-semibold text-[#071B42] dark:text-white">{acct.bank_name}</div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      •••• {acct.account_last4} · {acct.ifsc_masked}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
