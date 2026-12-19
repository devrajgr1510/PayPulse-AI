import type {
  CampaignRecord,
  CustomerProfile,
  MerchantProfile,
  PayPulseDatabase,
  SupportedLanguage,
  TransactionRecord,
} from './types';

export function computeRewardPointsForTransaction(amount: number, pointsPer100 = 4): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.max(2, Math.floor((amount / 100) * pointsPer100));
}

export function resolveLoyaltyTier(points: number): CustomerProfile['loyalty_tier'] {
  if (points >= 2500) return 'Platinum';
  if (points >= 1200) return 'Gold';
  if (points >= 450) return 'Silver';
  return 'Bronze';
}

export function validatePaymentInput(amount: number, walletBalance: number): { valid: boolean; error?: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, error: 'Please enter a payment amount greater than ₹0.' };
  }
  if (amount > 100000) {
    return { valid: false, error: 'Demo payments are limited to ₹1,00,000 per transaction.' };
  }
  if (amount > walletBalance) {
    return { valid: false, error: 'Insufficient demo wallet balance for this transaction.' };
  }
  return { valid: true };
}

export interface CustomerSpendingSummary {
  weekSpend: number;
  prevWeekSpend: number;
  weekDeltaPercent: number;
  monthSpend: number;
  totalReceived: number;
  successfulCount: number;
  failedCount: number;
  pendingCount: number;
  topCategories: Array<{ category: string; amount: number; count: number; sharePercent: number }>;
  dailyTrend: Array<{ date: string; label: string; spend: number; received: number }>;
  savingsTip: string;
}

export function calculateCustomerSpendingSummary(
  transactions: TransactionRecord[],
  userId: string,
  nowMs = Date.now()
): CustomerSpendingSummary {
  const dayMs = 86_400_000;
  const weekStart = nowMs - 7 * dayMs;
  const prevWeekStart = nowMs - 14 * dayMs;
  const monthStart = nowMs - 30 * dayMs;

  let weekSpend = 0;
  let prevWeekSpend = 0;
  let monthSpend = 0;
  let totalReceived = 0;
  let successfulCount = 0;
  let failedCount = 0;
  let pendingCount = 0;

  const categoryTotals = new Map<string, { amount: number; count: number }>();

  const dailyBuckets: Array<{ key: string; label: string; spend: number; received: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowMs - i * dayMs);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
    dailyBuckets.push({ key, label, spend: 0, received: 0 });
  }

  for (const txn of transactions) {
    const isSender = txn.sender_user_id === userId;
    const isReceiver = txn.receiver_user_id === userId;
    if (!isSender && !isReceiver) continue;

    if (txn.status === 'successful') successfulCount += 1;
    else if (txn.status === 'failed') failedCount += 1;
    else pendingCount += 1;

    if (txn.status !== 'successful') continue;
    const ts = new Date(txn.created_at).getTime();

    if (isSender) {
      if (ts >= weekStart) weekSpend += txn.amount;
      else if (ts >= prevWeekStart && ts < weekStart) prevWeekSpend += txn.amount;
      if (ts >= monthStart) {
        monthSpend += txn.amount;
        const prev = categoryTotals.get(txn.category) || { amount: 0, count: 0 };
        categoryTotals.set(txn.category, { amount: prev.amount + txn.amount, count: prev.count + 1 });
      }
      const bucketKey = txn.created_at.slice(0, 10);
      const bucket = dailyBuckets.find((b) => b.key === bucketKey);
      if (bucket) bucket.spend += txn.amount;
    }

    if (isReceiver && txn.sender_user_id !== userId) {
      totalReceived += txn.amount;
      const bucketKey = txn.created_at.slice(0, 10);
      const bucket = dailyBuckets.find((b) => b.key === bucketKey);
      if (bucket) bucket.received += txn.amount;
    }
  }

  const weekDeltaPercent =
    prevWeekSpend > 0 ? Math.round(((weekSpend - prevWeekSpend) / prevWeekSpend) * 100) : weekSpend > 0 ? 100 : 0;

  const totalCatSpend = Array.from(categoryTotals.values()).reduce((sum, item) => sum + item.amount, 0) || 1;
  const topCategories = Array.from(categoryTotals.entries())
    .map(([category, val]) => ({
      category,
      amount: Math.round(val.amount),
      count: val.count,
      sharePercent: Math.round((val.amount / totalCatSpend) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);

  const topCat = topCategories[0];
  const savingsTip = topCat
    ? `Your top category is ${topCat.category} (${topCat.sharePercent}% of monthly spend). Using active PayPulse cashback coupons on recurring ${topCat.category.toLowerCase()} bills could reduce out-of-pocket costs.`
    : 'Start tracking a few demo payments to unlock tailored weekly spending tips.';

  return {
    weekSpend: Math.round(weekSpend),
    prevWeekSpend: Math.round(prevWeekSpend),
    weekDeltaPercent,
    monthSpend: Math.round(monthSpend),
    totalReceived: Math.round(totalReceived),
    successfulCount,
    failedCount,
    pendingCount,
    topCategories,
    dailyTrend: dailyBuckets.map((b) => ({
      date: b.key,
      label: b.label,
      spend: Math.round(b.spend),
      received: Math.round(b.received),
    })),
    savingsTip,
  };
}

export interface MerchantAcceptanceMetrics {
  todayCollection: number;
  monthCollection: number;
  prevMonthCollection: number;
  monthGrowthPercent: number;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  successRatePercent: number;
  avgTransactionValue: number;
  returningCustomerPercent: number;
  uniqueCustomers: number;
  returningCustomers: number;
  methodBreakdown: Array<{ method: string; label: string; count: number; volume: number; successRate: number }>;
  failureReasons: Array<{ reason: string; count: number; sharePercent: number }>;
  hourlyDistribution: Array<{ hourLabel: string; hour: number; revenue: number; count: number; failures: number }>;
  dailyRevenue: Array<{ date: string; label: string; revenue: number; count: number; failures: number }>;
  peakHourLabel: string;
  acceptanceRecommendations: Array<{ title: string; summary: string; impact: string; priority: 'high' | 'medium' | 'low' }>;
}

const METHOD_LABELS: Record<string, string> = {
  upi_qr: 'UPI QR',
  upi_id: 'UPI ID',
  wallet: 'PayPulse Wallet',
  card_debit: 'Debit Card',
  net_banking: 'Net Banking',
};

export function calculateMerchantAcceptanceMetrics(
  transactions: TransactionRecord[],
  merchantId: string,
  nowMs = Date.now()
): MerchantAcceptanceMetrics {
  const dayMs = 86_400_000;
  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  const monthStart = nowMs - 30 * dayMs;
  const prevMonthStart = nowMs - 60 * dayMs;

  const merchantTxns = transactions.filter((t) => t.merchant_id === merchantId);
  let todayCollection = 0;
  let monthCollection = 0;
  let prevMonthCollection = 0;
  let successfulTransactions = 0;
  let failedTransactions = 0;
  let pendingTransactions = 0;
  let totalSuccessVolume = 0;

  const customerCounts = new Map<string, number>();
  const methodMap = new Map<string, { count: number; ok: number; volume: number }>();
  const failureMap = new Map<string, number>();
  const hourMap = new Map<number, { revenue: number; count: number; failures: number }>();
  for (let h = 8; h <= 22; h++) {
    hourMap.set(h, { revenue: 0, count: 0, failures: 0 });
  }

  const dailyBuckets: Array<{ key: string; label: string; revenue: number; count: number; failures: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(nowMs - i * dayMs);
    dailyBuckets.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      revenue: 0,
      count: 0,
      failures: 0,
    });
  }

  for (const txn of merchantTxns) {
    const ts = new Date(txn.created_at).getTime();
    const hour = new Date(txn.created_at).getHours();
    const clampedHour = Math.max(8, Math.min(22, hour));
    const hEntry = hourMap.get(clampedHour) || { revenue: 0, count: 0, failures: 0 };
    hEntry.count += 1;

    const mEntry = methodMap.get(txn.payment_method) || { count: 0, ok: 0, volume: 0 };
    mEntry.count += 1;

    const dKey = txn.created_at.slice(0, 10);
    const dBucket = dailyBuckets.find((b) => b.key === dKey);
    if (dBucket) dBucket.count += 1;

    if (txn.status === 'successful') {
      successfulTransactions += 1;
      totalSuccessVolume += txn.amount;
      mEntry.ok += 1;
      mEntry.volume += txn.amount;
      hEntry.revenue += txn.amount;
      if (dBucket) dBucket.revenue += txn.amount;
      if (dKey === todayKey) todayCollection += txn.amount;
      if (ts >= monthStart) monthCollection += txn.amount;
      else if (ts >= prevMonthStart && ts < monthStart) prevMonthCollection += txn.amount;
      customerCounts.set(txn.sender_user_id, (customerCounts.get(txn.sender_user_id) || 0) + 1);
    } else if (txn.status === 'failed') {
      failedTransactions += 1;
      hEntry.failures += 1;
      if (dBucket) dBucket.failures += 1;
      const reason = txn.failure_reason || 'Bank timeout / network interruption';
      failureMap.set(reason, (failureMap.get(reason) || 0) + 1);
    } else {
      pendingTransactions += 1;
    }

    hourMap.set(clampedHour, hEntry);
    methodMap.set(txn.payment_method, mEntry);
  }

  const totalTransactions = merchantTxns.length;
  const successRatePercent =
    totalTransactions > 0 ? Math.round((successfulTransactions / totalTransactions) * 1000) / 10 : 100;
  const avgTransactionValue =
    successfulTransactions > 0 ? Math.round(totalSuccessVolume / successfulTransactions) : 0;
  const uniqueCustomers = customerCounts.size;
  const returningCustomers = Array.from(customerCounts.values()).filter((c) => c >= 2).length;
  const returningCustomerPercent =
    uniqueCustomers > 0 ? Math.round((returningCustomers / uniqueCustomers) * 100) : 0;

  const monthGrowthPercent =
    prevMonthCollection > 0
      ? Math.round(((monthCollection - prevMonthCollection) / prevMonthCollection) * 100)
      : monthCollection > 0
        ? 18
        : 0;

  const methodBreakdown = Array.from(methodMap.entries()).map(([method, data]) => ({
    method,
    label: METHOD_LABELS[method] || method,
    count: data.count,
    volume: Math.round(data.volume),
    successRate: data.count > 0 ? Math.round((data.ok / data.count) * 100) : 100,
  }));

  const failureReasons = Array.from(failureMap.entries())
    .map(([reason, count]) => ({
      reason,
      count,
      sharePercent: failedTransactions > 0 ? Math.round((count / failedTransactions) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const hourlyDistribution = Array.from(hourMap.entries()).map(([hour, data]) => ({
    hour,
    hourLabel: `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? ' PM' : ' AM'}`,
    revenue: Math.round(data.revenue),
    count: data.count,
    failures: data.failures,
  }));

  const peakHour = [...hourlyDistribution].sort((a, b) => b.revenue - a.revenue)[0];
  const peakHourLabel = peakHour ? peakHour.hourLabel : '6 PM';

  const acceptanceRecommendations: MerchantAcceptanceMetrics['acceptanceRecommendations'] = [];
  if (failureReasons.length > 0) {
    const topFailure = failureReasons[0];
    acceptanceRecommendations.push({
      title: `Reduce "${topFailure.reason}" drop-offs`,
      summary: `${topFailure.count} recent payment attempts (${topFailure.sharePercent}% of failures) cited ${topFailure.reason.toLowerCase()}. Offering a one-tap wallet or alternate payment prompt after a timeout can help recover checkout intent without controlling bank routing.`,
      impact: `Potential to recover up to ${topFailure.count} failed checkouts per cycle`,
      priority: 'high',
    });
  }
  if (returningCustomerPercent < 65) {
    acceptanceRecommendations.push({
      title: 'Launch repeat-visit loyalty nudge',
      summary: `Currently ${returningCustomerPercent}% of your paying customers have returned for a second purchase. An opt-in ₹25 cashback offer on orders above ₹${Math.max(199, Math.round(avgTransactionValue * 1.1))} encourages repeat visits.`,
      impact: 'Targets higher weekly retention among first-time QR buyers',
      priority: 'medium',
    });
  } else {
    acceptanceRecommendations.push({
      title: 'Reward your peak-hour regulars',
      summary: `${returningCustomerPercent}% of customers return regularly. Run a happy-hour bonus points offer around ${peakHourLabel} to lift average basket size (currently ₹${avgTransactionValue}).`,
      impact: 'Strengthens loyalty among existing repeat shoppers',
      priority: 'medium',
    });
  }
  acceptanceRecommendations.push({
    title: 'Optimize QR placement for faster scans',
    summary: `Peak revenue occurs near ${peakHourLabel}. Keeping a crisp high-contrast standee at eye level with good lighting reduces scan friction and retry attempts during busy queues.`,
    impact: 'Smoother queue checkout during peak traffic',
    priority: 'low',
  });

  return {
    todayCollection: Math.round(todayCollection),
    monthCollection: Math.round(monthCollection),
    prevMonthCollection: Math.round(prevMonthCollection),
    monthGrowthPercent,
    totalTransactions,
    successfulTransactions,
    failedTransactions,
    pendingTransactions,
    successRatePercent,
    avgTransactionValue,
    returningCustomerPercent,
    uniqueCustomers,
    returningCustomers,
    methodBreakdown,
    failureReasons,
    hourlyDistribution,
    dailyRevenue: dailyBuckets.map((b) => ({
      date: b.key,
      label: b.label,
      revenue: Math.round(b.revenue),
      count: b.count,
      failures: b.failures,
    })),
    peakHourLabel,
    acceptanceRecommendations,
  };
}

export function formatINR(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function buildRuleBasedCustomerReply(params: {
  prompt: string;
  language: SupportedLanguage;
  userName: string;
  summary: CustomerSpendingSummary;
  walletBalance: number;
  rewardPoints: number;
  activeCampaigns: CampaignRecord[];
}): string {
  const { prompt, language, userName, summary, walletBalance, rewardPoints, activeCampaigns } = params;
  const q = prompt.toLowerCase();
  const topCat = summary.topCategories[0];
  const topOffer = activeCampaigns[0];

  if (language === 'hi') {
    if (q.includes('offer') || q.includes('cashback') || q.includes('ऑफर') || q.includes('कूपन')) {
      return topOffer
        ? `नमस्ते ${userName}! आपकी सहमति प्राप्त गतिविधि के आधार पर आपके लिए सबसे उपयुक्त ऑफर है: "${topOffer.title}" (${topOffer.merchant_name}) — न्यूनतम खर्च ${formatINR(topOffer.min_spend)}। आपके पास अभी ${rewardPoints} रिवॉर्ड पॉइंट्स हैं जिन्हें आप Rewards टैब में रिडीम कर सकते हैं।`
        : `अभी आपके पास ${rewardPoints} रिवॉर्ड पॉइंट्स उपलब्ध हैं। नए ऑफर देखने के लिए Rewards सेक्शन देखें।`;
    }
    if (q.includes('save') || q.includes('बचत') || q.includes('saving')) {
      return `${userName}, इस महीने आपकी सबसे बड़ी श्रेणी ${topCat ? `${topCat.category} (${formatINR(topCat.amount)})` : 'दैनिक खरीदारी'} रही है। बिल रिमाइंडर चालू रखें और सक्रिय कैशबैक कूपन का उपयोग करें — यह सामान्य व्यय अंतर्दृष्टि है, विनियमित वित्तीय सलाह नहीं।`;
    }
    return `नमस्ते ${userName}! इस सप्ताह आपने कुल ${formatINR(summary.weekSpend)} खर्च किए (पिछले सप्ताह की तुलना में ${summary.weekDeltaPercent >= 0 ? '+' : ''}${summary.weekDeltaPercent}%)। आपका डेमो वॉलेट बैलेंस ${formatINR(walletBalance)} है और आपके पास ${rewardPoints} रिवॉर्ड पॉइंट्स हैं।`;
  }

  if (language === 'kn') {
    if (q.includes('offer') || q.includes('cashback') || q.includes('ಆಫರ್') || q.includes('ಕ್ಯಾಶ್')) {
      return topOffer
        ? `ನಮಸ್ಕಾರ ${userName}! ನಿಮ್ಮ ಚಟುವಟಿಕೆಯ ಆಧಾರದಲ್ಲಿ ನಿಮಗೆ ಸೂಕ್ತವಾದ ಆಫರ್: "${topOffer.title}" (${topOffer.merchant_name}) — ಕನಿಷ್ಠ ಖರ್ಚು ${formatINR(topOffer.min_spend)}. ನಿಮ್ಮ ಬಳಿ ಈಗ ${rewardPoints} ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳಿವೆ.`
        : `ನಿಮ್ಮ ಬಳಿ ${rewardPoints} ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳಿವೆ. ಹೊಸ ಆಫರ್‌ಗಳಿಗಾಗಿ Rewards ವಿಭಾಗ ನೋಡಿ.`;
    }
    if (q.includes('save') || q.includes('ಉಳಿತಾಯ') || q.includes('saving')) {
      return `${userName}, ಈ ತಿಂಗಳು ನಿಮ್ಮ ಹೆಚ್ಚಿನ ಖರ್ಚು ${topCat ? `${topCat.category} (${formatINR(topCat.amount)})` : 'ದೈನಂದಿನ ಅಗತ್ಯ ವಸ್ತುಗಳು'} ವಿಭಾಗದಲ್ಲಿದೆ. ಕ್ಯಾಶ್‌ಬ್ಯಾಕ್ ಕೂಪನ್‌ಗಳನ್ನು ಬಳಸುವುದರಿಂದ ನಿಮ್ಮ ವೆಚ್ಚವನ್ನು ಕಡಿಮೆ ಮಾಡಬಹುದು (ಇದು ನಿಯಂತ್ರಿತ ಹಣಕಾಸು ಸಲಹೆಯಲ್ಲ).`;
    }
    return `ನಮಸ್ಕಾರ ${userName}! ಈ ವಾರ ನೀವು ಒಟ್ಟು ${formatINR(summary.weekSpend)} ಖರ್ಚು ಮಾಡಿದ್ದೀರಿ (ಕಳೆದ ವಾರಕ್ಕಿಂತ ${summary.weekDeltaPercent >= 0 ? '+' : ''}${summary.weekDeltaPercent}%). ನಿಮ್ಮ ಡೆಮೊ ವ್ಯಾಲೆಟ್ ಬ್ಯಾಲೆನ್ಸ್ ${formatINR(walletBalance)} ಮತ್ತು ${rewardPoints} ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳಿವೆ.`;
  }

  // English default
  if (q.includes('offer') || q.includes('coupon') || q.includes('cashback') || q.includes('reward')) {
    if (activeCampaigns.length === 0) {
      return `Hi ${userName}, you have ${rewardPoints} reward points ready to redeem. Check back soon as merchants launch new opt-in offers.`;
    }
    const list = activeCampaigns
      .slice(0, 3)
      .map((c) => `• ${c.title} at ${c.merchant_name} (min spend ${formatINR(c.min_spend)})`)
      .join('\n');
    return `Based on your consented PayPulse activity, here are the most relevant offers for you right now:\n${list}\n\nYou also have ${rewardPoints} reward points available in the Rewards section.`;
  }

  if (q.includes('save') || q.includes('tip') || q.includes('budget')) {
    return `${summary.savingsTip}\n\nThis week you spent ${formatINR(summary.weekSpend)} compared with ${formatINR(summary.prevWeekSpend)} last week. Note: these are practical spending insights derived from your demo transactions, not regulated financial advice.`;
  }

  if (q.includes('bill') || q.includes('reminder') || q.includes('due')) {
    return `You have completed ${summary.successfulCount} successful demo transactions this cycle. Remember to review upcoming Electricity, Broadband, and Mobile recharge reminders in Recharge & Bills to avoid late fees and earn loyalty points.`;
  }

  return `Hi ${userName}! Here is your live PayPulse summary:\n• This week's spending: ${formatINR(summary.weekSpend)} (${summary.weekDeltaPercent >= 0 ? '+' : ''}${summary.weekDeltaPercent}% vs last week)\n• Last 30 days: ${formatINR(summary.monthSpend)}\n• Demo wallet balance: ${formatINR(walletBalance)}\n• Reward points: ${rewardPoints}${topCat ? `\n• Top category: ${topCat.category} (${topCat.sharePercent}%)` : ''}`;
}

export function buildRuleBasedMerchantReply(params: {
  prompt: string;
  merchant: MerchantProfile;
  metrics: MerchantAcceptanceMetrics;
  activeCampaigns: CampaignRecord[];
}): string {
  const { prompt, merchant, metrics, activeCampaigns } = params;
  const q = prompt.toLowerCase();

  if (q.includes('fail') || q.includes('acceptance') || q.includes('drop') || q.includes('why')) {
    const topFailure = metrics.failureReasons[0];
    return `${merchant.store_name} currently records a ${metrics.successRatePercent}% payment success rate across ${metrics.totalTransactions} demo transactions (${metrics.failedTransactions} failed).\n\n${
      topFailure
        ? `Top friction pattern: "${topFailure.reason}" accounts for ${topFailure.sharePercent}% of failures (${topFailure.count} cases).`
        : 'No major failure pattern is currently dominating your checkout logs.'
    }\n\nRecommended action: prompt customers to retry with an alternate method such as PayPulse Wallet or UPI ID after a timeout. Note: PayPulse AI diagnoses patterns from merchant data and cannot directly control bank or UPI network routing.`;
  }

  if (q.includes('hour') || q.includes('peak') || q.includes('time') || q.includes('when')) {
    return `Your strongest revenue window is around ${metrics.peakHourLabel}. Average transaction value is ${formatINR(metrics.avgTransactionValue)}. Scheduling flash offers or extra cashier readiness one hour before ${metrics.peakHourLabel} helps capture peak footfall smoothly.`;
  }

  if (q.includes('return') || q.includes('repeat') || q.includes('visit') || q.includes('loyal')) {
    return `${metrics.returningCustomerPercent}% of your ${metrics.uniqueCustomers} unique paying customers have returned for repeat purchases (${metrics.returningCustomers} returning buyers). Launching an opt-in cashback offer with a minimum spend near ${formatINR(Math.max(199, metrics.avgTransactionValue))} helps convert first-time QR visitors into regulars.`;
  }

  if (q.includes('offer') || q.includes('campaign') || q.includes('week')) {
    return `Suggested campaign for this week: "Peak Hour Cashback — ₹30 back on orders above ${formatINR(Math.max(249, Math.round(metrics.avgTransactionValue * 1.15)))}". You currently have ${activeCampaigns.length} active campaign(s). Create and approve it in Campaigns to notify opt-in customers.`;
  }

  if (q.includes('compare') || q.includes('month')) {
    return `Monthly comparison for ${merchant.store_name}:\n• Last 30 days: ${formatINR(metrics.monthCollection)}\n• Prior 30 days: ${formatINR(metrics.prevMonthCollection)}\n• Change: ${metrics.monthGrowthPercent >= 0 ? '+' : ''}${metrics.monthGrowthPercent}%\n• Avg ticket: ${formatINR(metrics.avgTransactionValue)} · Success rate: ${metrics.successRatePercent}%`;
  }

  return `${merchant.store_name} Live Summary:\n• Today's collection: ${formatINR(metrics.todayCollection)}\n• Last 30 days: ${formatINR(metrics.monthCollection)}\n• Payment success rate: ${metrics.successRatePercent}% (${metrics.successfulTransactions} ok / ${metrics.failedTransactions} failed)\n• Avg transaction: ${formatINR(metrics.avgTransactionValue)}\n• Returning customers: ${metrics.returningCustomerPercent}%\n• Peak hour: ${metrics.peakHourLabel}`;
}

export function buildAdminOverview(db: PayPulseDatabase) {
  const totalCustomers = db.users.filter((u) => u.role === 'customer').length;
  const totalMerchants = db.merchant_profiles.length;
  const totalTxns = db.transactions.length;
  const okTxns = db.transactions.filter((t) => t.status === 'successful');
  const failedTxns = db.transactions.filter((t) => t.status === 'failed');
  const totalVolume = okTxns.reduce((sum, t) => sum + t.amount, 0);
  const successRate = totalTxns > 0 ? Math.round((okTxns.length / totalTxns) * 1000) / 10 : 100;
  const failureRate = totalTxns > 0 ? Math.round((failedTxns.length / totalTxns) * 1000) / 10 : 0;
  const activeCampaigns = db.campaigns.filter((c) => c.status === 'active').length;
  const totalCampaignRedemptions = db.campaigns.reduce((sum, c) => sum + c.redemptions, 0);
  const totalAiConversations = db.ai_conversations.length;

  return {
    totalCustomers,
    totalMerchants,
    totalTxns,
    successfulTxns: okTxns.length,
    failedTxns: failedTxns.length,
    successRate,
    failureRate,
    totalVolume: Math.round(totalVolume),
    activeCampaigns,
    totalCampaignRedemptions,
    totalAiConversations,
  };
}
