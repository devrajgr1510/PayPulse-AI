import type {
  CampaignRecord,
  CustomerProfile,
  MissionClaim,
  RewardRedemption,
  SplitMode,
  SplitPayExpense,
  SplitPayGroup,
  SplitPayPaymentRequest,
  SplitPayShare,
  TransactionRecord,
} from './types';
import { formatINR } from './analytics';

export interface SplitInputParticipant {
  member_id: string;
  member_name: string;
  custom_amount?: number;
  percent?: number;
}

export interface ComputedSplitResult {
  valid: boolean;
  error?: string;
  shares: Array<{
    member_id: string;
    member_name: string;
    amount: number;
    percentage: number;
  }>;
}

export function computeExpenseShares(
  totalAmount: number,
  mode: SplitMode,
  participants: SplitInputParticipant[]
): ComputedSplitResult {
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return { valid: false, error: 'Total expense amount must be greater than ₹0.', shares: [] };
  }
  if (!participants || participants.length < 2) {
    return { valid: false, error: 'Include at least 2 participants to split an expense.', shares: [] };
  }

  const roundedTotal = Math.round(totalAmount * 100) / 100;

  if (mode === 'equal') {
    const base = Math.floor((roundedTotal / participants.length) * 100) / 100;
    let allocated = 0;
    const shares = participants.map((p, idx) => {
      const amount =
        idx === participants.length - 1
          ? Math.round((roundedTotal - allocated) * 100) / 100
          : base;
      allocated += amount;
      return {
        member_id: p.member_id,
        member_name: p.member_name,
        amount,
        percentage: Math.round((amount / roundedTotal) * 1000) / 10,
      };
    });
    return { valid: true, shares };
  }

  if (mode === 'percent') {
    const totalPct = participants.reduce((sum, p) => sum + (Number(p.percent) || 0), 0);
    if (Math.abs(totalPct - 100) > 0.1) {
      return {
        valid: false,
        error: `Percentages must add up to 100% (currently ${Math.round(totalPct * 10) / 10}%).`,
        shares: [],
      };
    }
    let allocated = 0;
    const shares = participants.map((p, idx) => {
      const pct = Number(p.percent) || 0;
      const amount =
        idx === participants.length - 1
          ? Math.round((roundedTotal - allocated) * 100) / 100
          : Math.round((roundedTotal * (pct / 100)) * 100) / 100;
      allocated += amount;
      return {
        member_id: p.member_id,
        member_name: p.member_name,
        amount,
        percentage: Math.round(pct * 10) / 10,
      };
    });
    return { valid: true, shares };
  }

  // Custom mode
  const customSum = participants.reduce((sum, p) => sum + (Number(p.custom_amount) || 0), 0);
  if (Math.abs(customSum - roundedTotal) > 0.5) {
    return {
      valid: false,
      error: `Custom shares (${formatINR(customSum)}) must equal the total (${formatINR(roundedTotal)}).`,
      shares: [],
    };
  }
  const shares = participants.map((p) => {
    const amt = Math.round((Number(p.custom_amount) || 0) * 100) / 100;
    return {
      member_id: p.member_id,
      member_name: p.member_name,
      amount: amt,
      percentage: Math.round((amt / roundedTotal) * 1000) / 10,
    };
  });
  return { valid: true, shares };
}

export interface SplitPaySummary {
  activeGroups: number;
  totalGroupExpenses: number;
  yourShare: number;
  totalPaidByYou: number;
  owedToYou: number;
  youOwe: number;
  pendingRequestsCount: number;
  pendingByGroup: Array<{ group_id: string; group_name: string; pending_amount: number; count: number }>;
  monthlySharedExpenses: number;
}

export function calculateSplitPaySummary(params: {
  groups: SplitPayGroup[];
  expenses: SplitPayExpense[];
  shares: SplitPayShare[];
  requests: SplitPayPaymentRequest[];
  userId: string;
  userName: string;
}): SplitPaySummary {
  const { groups, expenses, shares, requests, userId, userName } = params;
  const groupIds = new Set(groups.map((g) => g.id));
  const myExpenses = expenses.filter((e) => groupIds.has(e.group_id));
  const expenseIds = new Set(myExpenses.map((e) => e.id));

  const monthCutoff = Date.now() - 30 * 86_400_000;
  let totalGroupExpenses = 0;
  let monthlySharedExpenses = 0;
  let totalPaidByYou = 0;

  const myMemberIds = new Set<string>();
  for (const g of groups) {
    for (const m of g.members) {
      if (m.user_id === userId || m.name.toLowerCase() === userName.toLowerCase()) {
        myMemberIds.add(m.id);
      }
    }
  }

  for (const exp of myExpenses) {
    totalGroupExpenses += exp.total_amount;
    if (new Date(exp.created_at).getTime() >= monthCutoff) {
      monthlySharedExpenses += exp.total_amount;
    }
    if (myMemberIds.has(exp.payer_member_id) || exp.payer_name.toLowerCase() === userName.toLowerCase()) {
      totalPaidByYou += exp.total_amount;
    }
  }

  let yourShare = 0;
  for (const sh of shares) {
    if (!expenseIds.has(sh.expense_id)) continue;
    if (myMemberIds.has(sh.member_id) || sh.member_name.toLowerCase() === userName.toLowerCase()) {
      yourShare += sh.amount;
    }
  }

  let owedToYou = 0;
  let youOwe = 0;
  let pendingRequestsCount = 0;
  const groupPending = new Map<string, { group_name: string; pending_amount: number; count: number }>();

  for (const req of requests) {
    if (!groupIds.has(req.group_id) || req.status !== 'pending') continue;
    pendingRequestsCount += 1;
    const isToMe = myMemberIds.has(req.to_member_id) || req.to_name.toLowerCase() === userName.toLowerCase();
    const isFromMe = myMemberIds.has(req.from_member_id) || req.from_name.toLowerCase() === userName.toLowerCase();
    if (isToMe) owedToYou += req.amount;
    if (isFromMe) youOwe += req.amount;

    const existing = groupPending.get(req.group_id) || {
      group_name: req.group_name,
      pending_amount: 0,
      count: 0,
    };
    existing.pending_amount += req.amount;
    existing.count += 1;
    groupPending.set(req.group_id, existing);
  }

  return {
    activeGroups: groups.length,
    totalGroupExpenses: Math.round(totalGroupExpenses),
    yourShare: Math.round(yourShare),
    totalPaidByYou: Math.round(totalPaidByYou),
    owedToYou: Math.round(owedToYou),
    youOwe: Math.round(youOwe),
    pendingRequestsCount,
    pendingByGroup: Array.from(groupPending.entries()).map(([group_id, v]) => ({
      group_id,
      group_name: v.group_name,
      pending_amount: Math.round(v.pending_amount),
      count: v.count,
    })),
    monthlySharedExpenses: Math.round(monthlySharedExpenses),
  };
}

export interface MissionProgressItem {
  code: string;
  title: string;
  description: string;
  reward_points: number;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  expires_label: string;
}

export function calculateCustomerMissions(params: {
  transactions: TransactionRecord[];
  redemptions: RewardRedemption[];
  profile: CustomerProfile;
  claims: MissionClaim[];
  userId: string;
}): MissionProgressItem[] {
  const { transactions, redemptions, profile, claims, userId } = params;
  const weekCutoff = Date.now() - 7 * 86_400_000;
  const claimSet = new Set(claims.filter((c) => c.customer_user_id === userId).map((c) => c.mission_code));

  const recentSuccessful = transactions.filter(
    (t) =>
      t.sender_user_id === userId &&
      t.status === 'successful' &&
      new Date(t.created_at).getTime() >= weekCutoff
  );
  const uniqueMerchants = new Set(
    transactions
      .filter((t) => t.sender_user_id === userId && t.status === 'successful' && t.merchant_id)
      .map((t) => t.merchant_id)
  );
  const totalRedemptions = redemptions.filter((r) => r.customer_user_id === userId).length;

  const list: MissionProgressItem[] = [
    {
      code: 'week_3_payments',
      title: 'Complete 3 demo payments',
      description: 'Send money, scan QR, or pay a utility bill this week.',
      reward_points: 75,
      current: Math.min(3, recentSuccessful.length),
      target: 3,
      completed: recentSuccessful.length >= 3,
      claimed: claimSet.has('week_3_payments'),
      expires_label: 'Resets in 4 days',
    },
    {
      code: 'visit_2_merchants',
      title: 'Visit 2 participating stores',
      description: 'Pay via QR at 2 different verified PayPulse merchants.',
      reward_points: 100,
      current: Math.min(2, uniqueMerchants.size),
      target: 2,
      completed: uniqueMerchants.size >= 2,
      claimed: claimSet.has('visit_2_merchants'),
      expires_label: 'Resets in 4 days',
    },
    {
      code: 'redeem_1_reward',
      title: 'Redeem an available offer',
      description: 'Claim any active merchant coupon using reward points.',
      reward_points: 60,
      current: Math.min(1, totalRedemptions),
      target: 1,
      completed: totalRedemptions >= 1,
      claimed: claimSet.has('redeem_1_reward'),
      expires_label: 'Resets in 6 days',
    },
    {
      code: 'invite_1_friend',
      title: 'Invite a friend to PayPulse',
      description: 'Share your referral code to unlock bonus loyalty points.',
      reward_points: 120,
      current: Math.min(1, profile.referred_count),
      target: 1,
      completed: profile.referred_count >= 1,
      claimed: claimSet.has('invite_1_friend'),
      expires_label: 'Ongoing milestone',
    },
  ];

  return list;
}

export function buildSplitPayAiReply(params: {
  prompt: string;
  summary: SplitPaySummary;
  requests: SplitPayPaymentRequest[];
  userName: string;
}): string | null {
  const { prompt, summary, requests, userName } = params;
  const q = prompt.toLowerCase();

  // Direct quick arithmetic splitter e.g. "split ₹1,500 equally between 5"
  const splitMatch = q.match(/split\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\D+(\d+|two|three|four|five|six|seven|eight|nine|ten)/i);
  if (splitMatch) {
    const wordMap: Record<string, number> = {
      two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    };
    const amt = Number(splitMatch[1].replace(/,/g, ''));
    const count = wordMap[splitMatch[2]] || Number(splitMatch[2]);
    if (amt > 0 && count >= 2) {
      const perPerson = Math.round((amt / count) * 100) / 100;
      return `Equal split suggestion for ${formatINR(amt)} among ${count} people: ₹${perPerson.toLocaleString('en-IN')} per person. Open Smart SplitPay AI to create a group expense and dispatch simulated payment requests.`;
    }
  }

  if (q.includes('owe') || q.includes('splitpay') || q.includes('group') || q.includes('pending') || q.includes('shared expense')) {
    const pendingToMe = requests.filter(
      (r) => r.status === 'pending' && r.to_name.toLowerCase() === userName.toLowerCase()
    );
    const pendingFromMe = requests.filter(
      (r) => r.status === 'pending' && r.from_name.toLowerCase() === userName.toLowerCase()
    );
    const toMeText =
      pendingToMe.length > 0
        ? pendingToMe.map((r) => `• ${r.from_name} owes ${formatINR(r.amount)} (${r.group_name})`).join('\n')
        : '• Nobody currently owes you pending SplitPay balances.';
    const fromMeText =
      pendingFromMe.length > 0
        ? pendingFromMe.map((r) => `• You owe ${r.to_name} ${formatINR(r.amount)} (${r.group_name})`).join('\n')
        : '• You have no pending SplitPay amounts to settle.';

    return `Smart SplitPay AI Summary (${summary.activeGroups} active groups):\n• Owed to you: ${formatINR(summary.owedToYou)}\n• You owe: ${formatINR(summary.youOwe)}\n• Monthly shared expenses: ${formatINR(summary.monthlySharedExpenses)}\n\nPending requests:\n${toMeText}\n${fromMeText}`;
  }

  return null;
}

export function buildRewardsAiReply(params: {
  prompt: string;
  rewardPoints: number;
  missions: MissionProgressItem[];
  activeCampaigns: CampaignRecord[];
}): string | null {
  const { prompt, rewardPoints, missions, activeCampaigns } = params;
  const q = prompt.toLowerCase();

  if (q.includes('mission') || q.includes('expir') || q.includes('redeem') || q.includes('how many point')) {
    const affordable = activeCampaigns.filter((c) => rewardPoints >= c.points_cost);
    const soonest = [...activeCampaigns].sort((a, b) => a.valid_until.localeCompare(b.valid_until))[0];
    const activeMissions = missions.filter((m) => !m.claimed);

    return `PulseRewards AI Live Summary:\n• Available balance: ${rewardPoints} points\n• Affordable offers right now: ${affordable.length} (${affordable.slice(0, 2).map((c) => c.title).join(', ') || 'Earn more points via missions'})\n• Soonest expiry: ${soonest ? `${soonest.title} (valid until ${new Date(soonest.valid_until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : 'No active expiries'}\n• Active weekly missions: ${activeMissions.length} (${activeMissions.filter((m) => m.completed).length} ready to claim!)`;
  }

  return null;
}
