import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  CheckCircle2,
  Plus,
  ReceiptText,
  Send,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, formatINR, formatShortDate } from '../../lib/api';
import type {
  AiConversation,
  PublicUser,
  SplitMode,
  SplitPayDashboardData,
  SplitPayPaymentRequest,
  TransactionRecord,
} from '../../types';

interface SplitPayViewProps {
  user: PublicUser;
  onPaymentComplete: () => Promise<void>;
  onOpenReceipt: (txn: TransactionRecord) => void;
  onNotify: (msg: string) => void;
}

const SPLITPAY_AI_PROMPTS = [
  'Who owes me money?',
  'How much do I owe?',
  'Which group has pending payments?',
  'Split ₹1,500 equally between five people.',
  'Show my monthly shared expenses.',
];

const GROUP_CATEGORIES = ['Dining', 'Travel', 'Friends', 'Roommates', 'Office', 'Events'];

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'PP'
  );
}

const SPLITPAY_BANNER = '/src/assets/images/splitpay_group_banner_1797665835156.jpg';
const AI_AVATAR = '/src/assets/images/ai_assistant_avatar_1797665833809.jpg';

const AVATAR_TONES = [
  'bg-[#2878FF]/15 text-[#2878FF]',
  'bg-[#26C99A]/18 text-[#149A73] dark:text-[#26C99A]',
  'bg-[#7955E8]/15 text-[#7955E8] dark:text-[#C4B5FD]',
  'bg-[#FFBE3D]/22 text-[#B47700] dark:text-[#FFBE3D]',
  'bg-[#FF6B6B]/15 text-[#DC4848] dark:text-[#FF8585]',
];

export function SplitPayView({ user, onPaymentComplete, onOpenReceipt, onNotify }: SplitPayViewProps) {
  const [data, setData] = useState<SplitPayDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create group state
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupCategory, setGroupCategory] = useState('Friends');
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [customMemberName, setCustomMemberName] = useState('');
  const [customMembers, setCustomMembers] = useState<Array<{ name: string; handle: string }>>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Add expense state
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expenseNote, setExpenseNote] = useState('');
  const [payerMemberId, setPayerMemberId] = useState('');
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [includedMemberIds, setIncludedMemberIds] = useState<string[]>([]);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [percents, setPercents] = useState<Record<string, string>>({});
  const [submittingExpense, setSubmittingExpense] = useState(false);

  // Requests & History filters
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [historyGroupFilter, setHistoryGroupFilter] = useState<string>('all');
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  // AI Quick Assistant
  const [aiInput, setAiInput] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const loadSplitPay = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch<SplitPayDashboardData>('/splitpay/dashboard');
      setData(res);
      if (res.groups.length > 0 && !selectedGroupId) {
        const g = res.groups[0];
        setSelectedGroupId(g.id);
        setIncludedMemberIds(g.members.map((m) => m.id));
        const self = g.members.find(
          (m) => m.user_id === user.id || m.name.toLowerCase() === user.full_name.toLowerCase()
        );
        setPayerMemberId(self?.id || g.members[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SplitPay data.');
    } finally {
      setLoading(false);
    }
  }, [selectedGroupId, user.full_name, user.id]);

  useEffect(() => {
    void loadSplitPay();
  }, [loadSplitPay]);

  const activeGroup = useMemo(
    () => data?.groups.find((g) => g.id === selectedGroupId) || data?.groups[0] || null,
    [data?.groups, selectedGroupId]
  );

  // Sync member selections when changing active group
  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    const g = data?.groups.find((x) => x.id === groupId);
    if (!g) return;
    setIncludedMemberIds(g.members.map((m) => m.id));
    const self = g.members.find(
      (m) => m.user_id === user.id || m.name.toLowerCase() === user.full_name.toLowerCase()
    );
    setPayerMemberId(self?.id || g.members[0].id);
    setCustomAmounts({});
    setPercents({});
  };

  // Live split preview calculation
  const splitPreview = useMemo(() => {
    if (!activeGroup) return { valid: false, message: '', shares: [] as Array<{ id: string; name: string; amount: number; pct: number }> };
    const total = Number(expenseAmount);
    const participants = activeGroup.members.filter((m) => includedMemberIds.includes(m.id));
    if (!Number.isFinite(total) || total <= 0) {
      return { valid: false, message: 'Enter a valid expense amount to preview shares.', shares: [] };
    }
    if (participants.length < 2) {
      return { valid: false, message: 'Select at least 2 participants.', shares: [] };
    }
    if (splitMode === 'equal') {
      const base = Math.floor((total / participants.length) * 100) / 100;
      let used = 0;
      const shares = participants.map((m, i) => {
        const amt = i === participants.length - 1 ? Math.round((total - used) * 100) / 100 : base;
        used += amt;
        return { id: m.id, name: m.name, amount: amt, pct: Math.round((amt / total) * 1000) / 10 };
      });
      return { valid: true, message: '', shares };
    }
    if (splitMode === 'percent') {
      const sumPct = participants.reduce((s, m) => s + (Number(percents[m.id]) || 0), 0);
      const shares = participants.map((m) => {
        const pct = Number(percents[m.id]) || 0;
        return { id: m.id, name: m.name, amount: Math.round((total * (pct / 100)) * 100) / 100, pct };
      });
      const valid = Math.abs(sumPct - 100) <= 0.1;
      return {
        valid,
        message: valid ? '' : `Percentages add up to ${Math.round(sumPct * 10) / 10}% (must equal 100%).`,
        shares,
      };
    }
    const sumCustom = participants.reduce((s, m) => s + (Number(customAmounts[m.id]) || 0), 0);
    const shares = participants.map((m) => {
      const amt = Math.round((Number(customAmounts[m.id]) || 0) * 100) / 100;
      return { id: m.id, name: m.name, amount: amt, pct: Math.round((amt / total) * 1000) / 10 };
    });
    const valid = Math.abs(sumCustom - total) <= 0.5;
    return {
      valid,
      message: valid ? '' : `Custom shares total ${formatINR(sumCustom)} (target: ${formatINR(total)}).`,
      shares,
    };
  }, [activeGroup, customAmounts, expenseAmount, includedMemberIds, percents, splitMode]);

  const handleToggleContact = (name: string) => {
    setSelectedContacts((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));
  };

  const handleAddCustomMember = () => {
    const trimmed = customMemberName.trim();
    if (!trimmed) return;
    const handle = `${trimmed.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'friend'}@paypulse`;
    setCustomMembers((prev) => [...prev, { name: trimmed, handle }]);
    setCustomMemberName('');
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    const contactObjs = (data?.contacts || []).filter((c) => selectedContacts.includes(c.name));
    const members = [...contactObjs, ...customMembers];
    if (members.length < 1) {
      onNotify('Select or add at least one participant.');
      return;
    }
    setCreatingGroup(true);
    try {
      const res = await apiFetch<{ group: { id: string; members: Array<{ id: string; user_id?: string; name: string }> } }>('/splitpay/groups', {
        method: 'POST',
        body: JSON.stringify({ name: groupName.trim(), category: groupCategory, members }),
      });
      setGroupName('');
      setSelectedContacts([]);
      setCustomMembers([]);
      setShowGroupForm(false);
      await loadSplitPay();
      setSelectedGroupId(res.group.id);
      setIncludedMemberIds(res.group.members.map((m) => m.id));
      const self = res.group.members.find((m) => m.user_id === user.id);
      setPayerMemberId(self?.id || res.group.members[0].id);
      onNotify('SplitPay group created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create group.');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !expenseTitle.trim() || !splitPreview.valid) return;
    setSubmittingExpense(true);
    try {
      const participants = activeGroup.members
        .filter((m) => includedMemberIds.includes(m.id))
        .map((m) => ({
          member_id: m.id,
          custom_amount: splitMode === 'custom' ? Number(customAmounts[m.id]) || 0 : undefined,
          percent: splitMode === 'percent' ? Number(percents[m.id]) || 0 : undefined,
        }));

      const res = await apiFetch<{ requests: SplitPayPaymentRequest[] }>('/splitpay/expenses', {
        method: 'POST',
        body: JSON.stringify({
          group_id: activeGroup.id,
          title: expenseTitle.trim(),
          total_amount: Number(expenseAmount),
          payer_member_id: payerMemberId,
          split_mode: splitMode,
          expense_date: expenseDate,
          note: expenseNote.trim(),
          participants,
        }),
      });
      setExpenseTitle('');
      setExpenseAmount('');
      setExpenseNote('');
      setCustomAmounts({});
      setPercents({});
      await loadSplitPay();
      await onPaymentComplete();
      onNotify(`Expense split saved · ${res.requests.length} payment request(s) created.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handlePayRequest = async (reqItem: SplitPayPaymentRequest) => {
    setBusyRequestId(reqItem.id);
    try {
      const res = await apiFetch<{ transaction: TransactionRecord; reward_earned: number }>(
        `/splitpay/requests/${reqItem.id}/pay`,
        { method: 'POST' }
      );
      await loadSplitPay();
      await onPaymentComplete();
      onOpenReceipt(res.transaction);
      onNotify(
        res.reward_earned > 0
          ? `Paid ${formatINR(reqItem.amount)} (demo) · +${res.reward_earned} pts earned.`
          : `Marked ${formatINR(reqItem.amount)} from ${reqItem.from_name} as settled (demo).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not settle request.');
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleRemind = async (reqItem: SplitPayPaymentRequest) => {
    setBusyRequestId(reqItem.id);
    try {
      await apiFetch(`/splitpay/requests/${reqItem.id}/remind`, { method: 'POST' });
      await loadSplitPay();
      onNotify(`Sent reminder to ${reqItem.from_name} for ${formatINR(reqItem.amount)}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not send reminder.');
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleAskSplitAi = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAiInput(trimmed);
    setAiBusy(true);
    try {
      const res = await apiFetch<{ conversation: AiConversation }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed, language: 'en' }),
      });
      setAiReply(res.conversation.response);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Assistant unavailable right now.');
    } finally {
      setAiBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-white dark:bg-[#0D1B38]" />
        <div className="h-64 animate-pulse rounded-2xl bg-white dark:bg-[#0D1B38]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-[#E5484D]/30 bg-[#E5484D]/5 p-6 text-sm text-[#E5484D]">
        {error || 'Unable to load Smart SplitPay AI.'}
      </div>
    );
  }

  const filteredRequests = data.requests.filter((r) =>
    requestFilter === 'all' ? true : r.status === requestFilter
  );
  const filteredExpenses = data.expenses.filter((e) =>
    historyGroupFilter === 'all' ? true : e.group_id === historyGroupFilter
  );

  const toggleParticipant = (memberId: string) => {
    setIncludedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Vibrant Visual SplitPay Hero Banner */}
      <div
        className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl p-6 text-white shadow-[0_20px_48px_-18px_rgba(121,85,232,0.45)] lg:grid-cols-12"
        style={{ background: 'linear-gradient(135deg, #2878FF 0%, #7955E8 58%, #24C7D9 100%)' }}
      >
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            <Users className="h-3.5 w-3.5" />
            Smart SplitPay AI
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Split dinners, trips & rent with zero awkward math
          </h1>
          <p className="mt-2 max-w-xl text-sm text-white/85">
            Divide bills equally, by custom rupee share, or percentage with instant simulated wallet settlement and friendly reminders.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowGroupForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-5 py-2 text-xs font-bold text-[#18243A] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {showGroupForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showGroupForm ? 'Close form' : 'Create Group'}
            </button>
            <span className="text-xs font-medium text-white/85">
              {data.summary.activeGroups} active groups · {data.summary.pendingRequestsCount} pending requests
            </span>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl ring-2 ring-white/25 shadow-lg">
            <img
              src={SPLITPAY_BANNER}
              alt="Friends happily splitting shared expenses with PayPulse SplitPay AI"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="pp-card rounded-2xl border border-[#2878FF]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total group expenses</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-[#2878FF]">
            {formatINR(data.summary.totalGroupExpenses)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {data.summary.activeGroups} active groups
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#7955E8]/18 bg-white dark:bg-[#111A33] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Your share</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-[#7955E8] dark:text-[#C4B5FD]">
            {formatINR(data.summary.yourShare)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Paid by you: {formatINR(data.summary.totalPaidByYou)}
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#26C99A]/25 bg-white dark:bg-[#111A33] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Owed to you</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-[#169C75] dark:text-[#26C99A]">
            {formatINR(data.summary.owedToYou)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {data.summary.pendingRequestsCount} pending total
          </div>
        </div>
        <div className="pp-card rounded-2xl border border-[#FF6B6B]/22 bg-white dark:bg-[#111A33] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">You owe</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums tracking-tight text-[#E04848] dark:text-[#FF8585]">
            {formatINR(data.summary.youOwe)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Demo wallet ready</div>
        </div>
      </div>

      {/* Create Group Form */}
      {showGroupForm && (
        <form
          onSubmit={handleCreateGroup}
          className="rounded-2xl border border-[#1769FF]/30 bg-white dark:bg-[#0D1B38] p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Create a new SplitPay group
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sp-group-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Group name
              </label>
              <input
                id="sp-group-name"
                type="text"
                required
                placeholder="e.g. Friday Koramangala Dinner"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sp-group-cat" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                id="sp-group-cat"
                value={groupCategory}
                onChange={(e) => setGroupCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              >
                {GROUP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select participants (you are included automatically)
            </div>
            <div className="flex flex-wrap gap-2">
              {data.contacts.map((c) => {
                const picked = selectedContacts.includes(c.name);
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleToggleContact(c.name)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      picked
                        ? 'border-[#1769FF] bg-[#1769FF] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#1769FF]'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2 max-w-md">
              <input
                type="text"
                placeholder="Add another friend name…"
                value={customMemberName}
                onChange={(e) => setCustomMemberName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomMember}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#1769FF] hover:bg-[#1769FF]/5 cursor-pointer"
              >
                Add
              </button>
            </div>
            {customMembers.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                {customMembers.map((m) => (
                  <span key={m.handle} className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGroupForm(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingGroup}
              className="rounded-xl bg-[#1769FF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
            >
              {creatingGroup ? 'Creating…' : 'Save group'}
            </button>
          </div>
        </form>
      )}

      {/* Groups Row */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Active groups ({data.groups.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">Select a group to add expenses</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.groups.map((g) => {
            const isSelected = activeGroup?.id === g.id;
            const pendingInfo = data.summary.pendingByGroup.find((p) => p.group_id === g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelectGroup(g.id)}
                className={`rounded-2xl border p-5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#1769FF] bg-[#1769FF]/[0.04] dark:bg-[#1769FF]/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] hover:border-[#1769FF]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-base font-bold text-[#071B42] dark:text-white truncate">
                    {g.name}
                  </div>
                  <Users className="h-4 w-4 shrink-0 text-[#1769FF]" />
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {g.category} · {g.members.length} members
                </div>
                <div className="mt-3 flex items-center -space-x-2">
                  {g.members.slice(0, 5).map((m, idx) => (
                    <span
                      key={m.id}
                      title={m.name}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-white dark:ring-[#0D1B38] text-[11px] font-bold ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}
                    >
                      {initialsOf(m.name)}
                    </span>
                  ))}
                  {g.members.length > 5 && (
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 ring-2 ring-white dark:ring-[#0D1B38] text-[10px] font-semibold">
                      +{g.members.length - 5}
                    </span>
                  )}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  {pendingInfo ? (
                    <span className="font-medium text-[#B7791F] dark:text-[#F4A62A]">
                      {formatINR(pendingInfo.pending_amount)} pending ({pendingInfo.count})
                    </span>
                  ) : (
                    <span className="font-medium text-[#16A36A]">All settled</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Workspace: Add Expense + AI Assistant */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add Expense Form */}
        <form
          onSubmit={handleAddExpense}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 space-y-4 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              Add shared expense
            </h2>
            {activeGroup && (
              <span className="text-xs font-medium text-[#1769FF]">{activeGroup.name}</span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sp-exp-title" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Expense title
              </label>
              <input
                id="sp-exp-title"
                type="text"
                required
                placeholder="e.g. Weekend Brunch"
                value={expenseTitle}
                onChange={(e) => setExpenseTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sp-exp-amt" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Total amount (₹)
              </label>
              <input
                id="sp-exp-amt"
                type="number"
                min={1}
                step="0.01"
                required
                placeholder="1500"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm tabular-nums text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sp-exp-payer" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Paid by
              </label>
              <select
                id="sp-exp-payer"
                value={payerMemberId}
                onChange={(e) => setPayerMemberId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              >
                {(activeGroup?.members || []).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sp-exp-date" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                id="sp-exp-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
          </div>

          {/* Split Mode Tabs */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">Split method</div>
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
              {([
                { id: 'equal', label: 'Equal' },
                { id: 'custom', label: 'Custom ₹' },
                { id: 'percent', label: 'Percentage %' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSplitMode(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    splitMode === tab.id
                      ? 'bg-white dark:bg-[#0D1B38] text-[#1769FF] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#071B42] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Participant Shares */}
          {activeGroup && (
            <div className="space-y-2 rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3.5">
              {activeGroup.members.map((m) => {
                const included = includedMemberIds.includes(m.id);
                const preview = splitPreview.shares.find((s) => s.id === m.id);
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-1">
                    <label className="flex items-center gap-2.5 text-xs font-medium text-[#071B42] dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => toggleParticipant(m.id)}
                        className="h-4 w-4 accent-[#1769FF]"
                      />
                      <span>{m.name}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      {included && splitMode === 'custom' && (
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="₹"
                          value={customAmounts[m.id] ?? ''}
                          onChange={(e) => setCustomAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          aria-label={`Custom amount for ${m.name}`}
                          className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-2 py-1 text-right text-xs tabular-nums focus:border-[#1769FF] focus:outline-none"
                        />
                      )}
                      {included && splitMode === 'percent' && (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          placeholder="%"
                          value={percents[m.id] ?? ''}
                          onChange={(e) => setPercents((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          aria-label={`Percentage for ${m.name}`}
                          className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-2 py-1 text-right text-xs tabular-nums focus:border-[#1769FF] focus:outline-none"
                        />
                      )}
                      <span className="w-20 text-right text-xs font-semibold tabular-nums text-[#071B42] dark:text-white">
                        {included && preview ? formatINR(preview.amount) : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
              {splitPreview.message && (
                <div className="pt-1 text-[11px] font-medium text-[#E5484D]">{splitPreview.message}</div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="sp-exp-note" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Note (optional)
            </label>
            <input
              id="sp-exp-note"
              type="text"
              placeholder="Restaurant bill, fuel split, ticket booking…"
              value={expenseNote}
              onChange={(e) => setExpenseNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!splitPreview.valid || submittingExpense || !expenseTitle.trim()}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#1769FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
          >
            <ReceiptText className="h-4 w-4" />
            {submittingExpense ? 'Splitting…' : 'Split expense & send requests'}
          </button>
        </form>

        {/* AI SplitPay Assistant */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={AI_AVATAR}
                alt="PayPulse AI Assistant"
                className="h-11 w-11 shrink-0 rounded-2xl object-cover ring-2 ring-[#7955E8]/25"
              />
              <div>
                <h2 className="font-display text-base font-bold text-[#18243A] dark:text-white">
                  AI SplitPay Assistant
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Live answers from your groups & pending requests
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {SPLITPAY_AI_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleAskSplitAi(q)}
                  disabled={aiBusy}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-left text-[11px] font-medium text-[#071B42] dark:text-slate-200 hover:border-[#1769FF] hover:text-[#1769FF] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {aiReply && (
              <div className="whitespace-pre-line rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-4 text-xs leading-relaxed text-[#071B42] dark:text-slate-100">
                {aiReply}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskSplitAi(aiInput);
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              placeholder="Ask about balances or quick splits…"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiBusy || !aiInput.trim()}
              aria-label="Send SplitPay AI question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1769FF] text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Payment Requests Tracker */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Payment requests ({filteredRequests.length})
          </h2>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['all', 'pending', 'paid'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRequestFilter(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                  requestFilter === tab
                    ? 'bg-white dark:bg-[#0D1B38] text-[#1769FF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredRequests.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">No requests matching this filter.</div>
          ) : (
            filteredRequests.map((r) => {
              const iOwe = r.from_name.toLowerCase() === user.full_name.toLowerCase();
              const owedToMe = r.to_name.toLowerCase() === user.full_name.toLowerCase();
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#071B42] dark:text-white">
                      {r.from_name} → {r.to_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {r.expense_title} · {r.group_name}
                      {r.reminder_count > 0 ? ` · Reminded ${r.reminder_count}x` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-display text-sm font-bold tabular-nums text-[#071B42] dark:text-white">
                        {formatINR(r.amount)}
                      </div>
                      <div
                        className={`text-[11px] font-semibold capitalize ${
                          r.status === 'paid' ? 'text-[#16A36A]' : 'text-[#B7791F] dark:text-[#F4A62A]'
                        }`}
                      >
                        {r.status}
                      </div>
                    </div>

                    {r.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        {owedToMe && (
                          <button
                            type="button"
                            disabled={busyRequestId === r.id}
                            onClick={() => void handleRemind(r)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Bell className="h-3 w-3" />
                            Remind
                          </button>
                        )}
                        {(iOwe || owedToMe) && (
                          <button
                            type="button"
                            disabled={busyRequestId === r.id}
                            onClick={() => void handlePayRequest(r)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#1769FF] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
                          >
                            <Wallet className="h-3 w-3" />
                            {iOwe ? 'Pay Demo Share' : 'Mark Paid'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-[#16A36A]" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Expense History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Expense history
          </h2>
          <select
            aria-label="Filter expense history by group"
            value={historyGroupFilter}
            onChange={(e) => setHistoryGroupFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-1.5 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
          >
            <option value="all">All groups</option>
            {data.groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Expense</th>
                <th className="px-3 py-2.5">Group</th>
                <th className="px-3 py-2.5">Paid by</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="pl-3 py-2.5">Shares</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredExpenses.map((exp) => {
                const grp = data.groups.find((g) => g.id === exp.group_id);
                const expShares = data.shares.filter((s) => s.expense_id === exp.id);
                const paidCount = expShares.filter((s) => s.status === 'paid').length;
                return (
                  <tr key={exp.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-[#071B42] dark:text-white">{exp.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatShortDate(exp.expense_date)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{grp?.name || 'Group'}</td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{exp.payer_name}</td>
                    <td className="px-3 py-3 capitalize text-slate-600 dark:text-slate-300">{exp.split_mode}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#071B42] dark:text-white">
                      {formatINR(exp.total_amount)}
                    </td>
                    <td className="pl-3 py-3 text-slate-500 dark:text-slate-400">
                      {paidCount}/{expShares.length} settled
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
