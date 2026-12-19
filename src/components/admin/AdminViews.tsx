import { useState, type FormEvent } from 'react';
import { Activity, Database, Gift, Shield, ShieldCheck, Store, Users, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, formatDateTime, formatINR } from '../../lib/api';
import type { AdminOverviewData } from '../../types';

export function AdminOverviewView({ data }: { data: AdminOverviewData }) {
  const { overview, volumeTrend, tableCounts } = data;
  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Platform administration
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Role-restricted operations overview across all sandbox customers, merchants, campaigns, and AI insights.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="pp-card rounded-2xl border border-[#2878FF]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered customers</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2878FF]/12 text-[#2878FF]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {overview.totalCustomers}
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#7955E8]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active merchants</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7955E8]/12 text-[#7955E8] dark:text-[#C4B5FD]">
              <Store className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {overview.totalMerchants}
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#24C7D9]/25 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Demo volume</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#24C7D9]/15 text-[#0E94A4] dark:text-[#24C7D9]">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#18243A] dark:text-white">
            {formatINR(overview.totalVolume)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{overview.totalTxns} transactions</div>
        </div>
        <div className="pp-card rounded-2xl border border-[#26C99A]/25 bg-white dark:bg-[#111A33] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Success / Failure rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#26C99A]/15 text-[#149A73] dark:text-[#26C99A]">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-[#169C75] dark:text-[#26C99A]">
            {overview.successRate}%
          </div>
          <div className="text-[11px] text-[#E04848] dark:text-[#FF8585]">{overview.failureRate}% failed</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A33] p-5 lg:col-span-8">
          <h2 className="font-display text-base font-bold text-[#18243A] dark:text-white">
            14-day platform transaction volume
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeTrend}>
                <defs>
                  <linearGradient id="admVolGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7955E8" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#2878FF" stopOpacity={0.85} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  formatter={(v) => [formatINR(Number(v ?? 0)), 'Volume']}
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey="volume" fill="url(#admVolGrad)" radius={[8, 8, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#1769FF]" />
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              Database inventory ({Object.keys(tableCounts).length} tables)
            </h2>
          </div>
          <div className="mt-3 max-h-60 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {Object.entries(tableCounts).map(([table, count]) => (
              <div key={table} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/70">
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">{table}</span>
                <span className="font-mono font-semibold tabular-nums text-[#071B42] dark:text-white">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active campaigns</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#071B42] dark:text-white">
            {overview.activeCampaigns}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Campaign redemptions</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#071B42] dark:text-white">
            {overview.totalCampaignRedemptions}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">AI conversations logged</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-[#071B42] dark:text-white">
            {overview.totalAiConversations}
          </div>
        </div>
      </div>

      {(data.splitpayStats || data.rewardsStats) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.splitpayStats && (
            <div className="rounded-2xl border border-[#24C7D9]/25 bg-white dark:bg-[#111A33] p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#24C7D9]/15 text-[#0E94A4] dark:text-[#24C7D9]">
                  <Users className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold text-[#18243A] dark:text-white">
                  Smart SplitPay AI activity
                </h2>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Groups / Bills</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#18243A] dark:text-white">
                    {data.splitpayStats.totalGroups} / {data.splitpayStats.totalExpenses}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Shared volume</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#2878FF]">
                    {formatINR(data.splitpayStats.totalSharedVolume)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Requests (P / S)</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#18243A] dark:text-white">
                    {data.splitpayStats.pendingRequests} / {data.splitpayStats.paidRequests}
                  </div>
                </div>
              </div>
            </div>
          )}

          {data.rewardsStats && (
            <div className="rounded-2xl border border-[#7955E8]/22 bg-white dark:bg-[#111A33] p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7955E8]/12 text-[#7955E8] dark:text-[#C4B5FD]">
                  <Gift className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold text-[#18243A] dark:text-white">
                  PulseRewards AI statistics
                </h2>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Points balance</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#169C75] dark:text-[#26C99A]">
                    {data.rewardsStats.totalPointsCirculating.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Redemptions</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#18243A] dark:text-white">
                    {data.rewardsStats.totalRedemptions}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Missions claimed</div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#7955E8] dark:text-[#C4B5FD]">
                    {data.rewardsStats.totalMissionsClaimed}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AdminUsersView({
  data,
  onRefresh,
  onNotify,
}: {
  data: AdminOverviewData;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleToggleStatus = async (userId: string, nextStatus: 'active' | 'suspended') => {
    setBusyId(userId);
    try {
      await apiFetch(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await onRefresh();
      onNotify(`Account status updated to ${nextStatus}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Users & merchant accounts
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage platform access and inspect live merchant acceptance performance.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-[#071B42] dark:text-white">{u.full_name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs capitalize text-slate-600 dark:text-slate-300">{u.role}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">{u.location}</td>
                  <td className="px-4 py-3.5 text-xs font-semibold capitalize">
                    <span className={u.status === 'active' ? 'text-[#16A36A]' : 'text-[#E5484D]'}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.merchants.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5"
          >
            <div className="font-display text-base font-bold text-[#071B42] dark:text-white">{m.store_name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{m.business_category}</div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">30d Volume</div>
                <div className="font-mono font-bold tabular-nums text-[#071B42] dark:text-white">
                  {formatINR(m.metrics.monthCollection)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Success Rate</div>
                <div className="font-mono font-bold tabular-nums text-[#16A36A]">
                  {m.metrics.successRatePercent}%
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function AdminCampaignsView({ data }: { data: AdminOverviewData }) {
  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Campaign monitoring
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Review merchant-approved opt-in offers and conversion attribution.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.campaigns.map((c) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1769FF]">{c.merchant_name}</span>
              <span className={`font-semibold capitalize ${c.status === 'active' ? 'text-[#16A36A]' : 'text-slate-500'}`}>
                {c.status}
              </span>
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-[#071B42] dark:text-white">{c.title}</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Impressions</div>
                <div className="font-mono font-bold tabular-nums">{c.impressions}</div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Redemptions</div>
                <div className="font-mono font-bold tabular-nums">{c.redemptions}</div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Revenue</div>
                <div className="font-mono font-bold tabular-nums text-[#16A36A]">
                  {formatINR(c.revenue_attributed)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditSettingsView({
  data,
  onRefresh,
  onNotify,
}: {
  data: AdminOverviewData;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [pointsPer100, setPointsPer100] = useState(String(data.settings.points_per_100_inr));
  const [failureRate, setFailureRate] = useState(String(data.settings.demo_failure_rate_percent));
  const [aiLive, setAiLive] = useState(data.settings.ai_live_enabled);
  const [saving, setSaving] = useState(false);
  const [webhookSample, setWebhookSample] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          points_per_100_inr: Number(pointsPer100),
          demo_failure_rate_percent: Number(failureRate),
          ai_live_enabled: aiLive,
        }),
      });
      await onRefresh();
      onNotify('Platform settings updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    try {
      const res = await apiFetch<{ signature_preview: string }>('/webhooks/test-signature', {
        method: 'POST',
        body: JSON.stringify({ txn_ref: `PP-DEMO-${Date.now().toString().slice(-4)}` }),
      });
      setWebhookSample(`HMAC-SHA256 verified (${res.signature_preview})`);
    } catch {
      onNotify('Could not run signature test.');
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Security audit logs & settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Inspect immutable action logs and tune sandbox reward and simulation rules.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#071B42] dark:text-white">
            <Shield className="h-4 w-4 text-[#1769FF]" />
            Platform controls
          </div>
          <div>
            <label htmlFor="adm-pts" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Loyalty points per ₹100
            </label>
            <input
              id="adm-pts"
              type="number"
              min={1}
              max={20}
              value={pointsPer100}
              onChange={(e) => setPointsPer100(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="adm-fail" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Random demo failure injection (%)
            </label>
            <input
              id="adm-fail"
              type="number"
              min={0}
              max={50}
              value={failureRate}
              onChange={(e) => setFailureRate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Enable server-side Gemini AI (fallback to rules if unavailable)</span>
            <input type="checkbox" checked={aiLive} onChange={(e) => setAiLive(e.target.checked)} className="h-4 w-4 accent-[#1769FF]" />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[42px] rounded-xl bg-[#1769FF] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={handleTestWebhook}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-[#071B42] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#16A36A]" />
              Test Webhook HMAC Verification
            </button>
            {webhookSample && (
              <div className="mt-2 font-mono text-[11px] text-[#16A36A]">{webhookSample}</div>
            )}
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Audit trail</h2>
          <div className="mt-3 max-h-[440px] divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto pr-1">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#1769FF]">{log.action}</span>
                  <span className="tabular-nums text-slate-400">{formatDateTime(log.created_at)}</span>
                </div>
                <div className="mt-0.5 text-slate-600 dark:text-slate-300">{log.details}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
