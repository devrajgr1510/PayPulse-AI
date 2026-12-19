import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRuleBasedCustomerReply,
  buildRuleBasedMerchantReply,
  calculateCustomerSpendingSummary,
  calculateMerchantAcceptanceMetrics,
  computeRewardPointsForTransaction,
  resolveLoyaltyTier,
  validatePaymentInput,
} from './analytics';
import type { SplitPayExpense, SplitPayGroup, SplitPayPaymentRequest, SplitPayShare, TransactionRecord } from './types';
import {
  buildRewardsAiReply,
  buildSplitPayAiReply,
  calculateCustomerMissions,
  calculateSplitPaySummary,
  computeExpenseShares,
} from './splitpay';

test('reward points & loyalty tier rules compute deterministically', () => {
  assert.equal(computeRewardPointsForTransaction(500, 4), 20);
  assert.equal(computeRewardPointsForTransaction(25, 4), 2);
  assert.equal(computeRewardPointsForTransaction(0, 4), 0);
  assert.equal(resolveLoyaltyTier(120), 'Bronze');
  assert.equal(resolveLoyaltyTier(500), 'Silver');
  assert.equal(resolveLoyaltyTier(1400), 'Gold');
  assert.equal(resolveLoyaltyTier(3000), 'Platinum');
});

test('payment input validation enforces positive amount and balance bounds', () => {
  assert.equal(validatePaymentInput(0, 5000).valid, false);
  assert.equal(validatePaymentInput(-100, 5000).valid, false);
  assert.equal(validatePaymentInput(6000, 5000).valid, false);
  assert.equal(validatePaymentInput(200000, 500000).valid, false);
  assert.equal(validatePaymentInput(450, 5000).valid, true);
});

const sampleTxns: TransactionRecord[] = [
  {
    id: 't1',
    txn_ref: 'PP-1',
    sender_user_id: 'u1',
    sender_name: 'Rahul Sharma',
    receiver_user_id: 'm1_u',
    receiver_name: 'Sri Lakshmi Stores',
    merchant_id: 'm1',
    amount: 1000,
    type: 'qr_pay',
    category: 'Grocery',
    payment_method: 'upi_qr',
    status: 'successful',
    is_simulated: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 't2',
    txn_ref: 'PP-2',
    sender_user_id: 'u1',
    sender_name: 'Rahul Sharma',
    receiver_user_id: 'm1_u',
    receiver_name: 'Sri Lakshmi Stores',
    merchant_id: 'm1',
    amount: 500,
    type: 'qr_pay',
    category: 'Grocery',
    payment_method: 'card_debit',
    status: 'failed',
    failure_reason: 'Issuer bank timeout',
    is_simulated: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 't3',
    txn_ref: 'PP-3',
    sender_user_id: 'u1',
    sender_name: 'Rahul Sharma',
    receiver_user_id: 'm1_u',
    receiver_name: 'Sri Lakshmi Stores',
    merchant_id: 'm1',
    amount: 600,
    type: 'qr_pay',
    category: 'Grocery',
    payment_method: 'upi_qr',
    status: 'successful',
    is_simulated: true,
    created_at: new Date(Date.now() - 9 * 86_400_000).toISOString(),
  },
];

test('customer spending summary aggregates weekly totals and delta', () => {
  const summary = calculateCustomerSpendingSummary(sampleTxns, 'u1');
  assert.equal(summary.weekSpend, 1000);
  assert.equal(summary.prevWeekSpend, 600);
  assert.equal(summary.successfulCount, 2);
  assert.equal(summary.failedCount, 1);
  assert.equal(summary.topCategories[0].category, 'Grocery');
  assert.ok(summary.weekDeltaPercent > 0);
});

test('merchant acceptance metrics calculate success rate, returning customers, and failure reasons', () => {
  const metrics = calculateMerchantAcceptanceMetrics(sampleTxns, 'm1');
  assert.equal(metrics.totalTransactions, 3);
  assert.equal(metrics.successfulTransactions, 2);
  assert.equal(metrics.failedTransactions, 1);
  assert.equal(metrics.successRatePercent, 66.7);
  assert.equal(metrics.avgTransactionValue, 800);
  assert.equal(metrics.returningCustomerPercent, 100);
  assert.equal(metrics.failureReasons[0].reason, 'Issuer bank timeout');
});

test('multilingual rule-based AI assistant grounds answers in live figures', () => {
  const summary = calculateCustomerSpendingSummary(sampleTxns, 'u1');
  const enReply = buildRuleBasedCustomerReply({
    prompt: 'How much did I spend this week?',
    language: 'en',
    userName: 'Rahul',
    summary,
    walletBalance: 18000,
    rewardPoints: 640,
    activeCampaigns: [],
  });
  const hiReply = buildRuleBasedCustomerReply({
    prompt: 'मेरा इस सप्ताह का खर्च क्या है?',
    language: 'hi',
    userName: 'Rahul',
    summary,
    walletBalance: 18000,
    rewardPoints: 640,
    activeCampaigns: [],
  });
  const knReply = buildRuleBasedCustomerReply({
    prompt: 'ಈ ವಾರ ನನ್ನ ಖರ್ಚು ಎಷ್ಟು?',
    language: 'kn',
    userName: 'Rahul',
    summary,
    walletBalance: 18000,
    rewardPoints: 640,
    activeCampaigns: [],
  });
  assert.ok(enReply.includes('1,000'));
  assert.ok(hiReply.includes('1,000'));
  assert.ok(knReply.includes('1,000'));

  const merchantReply = buildRuleBasedMerchantReply({
    prompt: 'Why are payments failing?',
    merchant: {
      id: 'm1',
      user_id: 'm1_u',
      merchant_code: 'PP-MRC-1',
      store_name: 'Sri Lakshmi Stores',
      owner_name: 'Suresh',
      business_category: 'Grocery',
      business_address: 'Bengaluru',
      upi_id: 'test@paypulse',
      contact_email: 'm@test.demo',
      contact_phone: '9845000000',
      verification_status: 'verified',
      wallet_settlement_balance: 5000,
      store_image_url: '',
      notifications_enabled: true,
      auto_settlement_enabled: true,
      created_at: new Date().toISOString(),
    },
    metrics: calculateMerchantAcceptanceMetrics(sampleTxns, 'm1'),
    activeCampaigns: [],
  });
  assert.ok(merchantReply.includes('Issuer bank timeout'));
});

test('computeExpenseShares handles equal remainder, percent, and custom validation accurately', () => {
  const equalOdd = computeExpenseShares(100, 'equal', [
    { member_id: 'm1', member_name: 'Rahul' },
    { member_id: 'm2', member_name: 'Priya' },
    { member_id: 'm3', member_name: 'Kiran' },
  ]);
  assert.equal(equalOdd.valid, true);
  assert.equal(equalOdd.shares.reduce((s, x) => s + x.amount, 0), 100);
  assert.equal(equalOdd.shares[0].amount, 33.33);
  assert.equal(equalOdd.shares[2].amount, 33.34);

  const validPct = computeExpenseShares(2000, 'percent', [
    { member_id: 'm1', member_name: 'Rahul', percent: 50 },
    { member_id: 'm2', member_name: 'Priya', percent: 30 },
    { member_id: 'm3', member_name: 'Kiran', percent: 20 },
  ]);
  assert.equal(validPct.valid, true);
  assert.equal(validPct.shares[0].amount, 1000);
  assert.equal(validPct.shares[1].amount, 600);
  assert.equal(validPct.shares[2].amount, 400);

  const badPct = computeExpenseShares(2000, 'percent', [
    { member_id: 'm1', member_name: 'Rahul', percent: 60 },
    { member_id: 'm2', member_name: 'Priya', percent: 20 },
  ]);
  assert.equal(badPct.valid, false);

  const validCustom = computeExpenseShares(1500, 'custom', [
    { member_id: 'm1', member_name: 'Rahul', custom_amount: 900 },
    { member_id: 'm2', member_name: 'Priya', custom_amount: 600 },
  ]);
  assert.equal(validCustom.valid, true);

  const badCustom = computeExpenseShares(1500, 'custom', [
    { member_id: 'm1', member_name: 'Rahul', custom_amount: 800 },
    { member_id: 'm2', member_name: 'Priya', custom_amount: 500 },
  ]);
  assert.equal(badCustom.valid, false);
});

test('calculateSplitPaySummary computes owedToYou, youOwe, paidByYou, and yourShare', () => {
  const groups: SplitPayGroup[] = [
    {
      id: 'g1',
      name: 'Dinner Club',
      category: 'Dining',
      created_by_user_id: 'u1',
      members: [
        { id: 'm1', name: 'Rahul Sharma', handle: 'rahul@paypulse', user_id: 'u1' },
        { id: 'm2', name: 'Kiran Rao', handle: 'kiran@paypulse' },
      ],
      created_at: new Date().toISOString(),
    },
  ];
  const expenses: SplitPayExpense[] = [
    {
      id: 'e1',
      group_id: 'g1',
      title: 'Rooftop Dinner',
      total_amount: 1200,
      payer_member_id: 'm1',
      payer_name: 'Rahul Sharma',
      split_mode: 'equal',
      expense_date: new Date().toISOString().slice(0, 10),
      created_by_user_id: 'u1',
      created_at: new Date().toISOString(),
    },
  ];
  const shares: SplitPayShare[] = [
    { id: 's1', expense_id: 'e1', member_id: 'm1', member_name: 'Rahul Sharma', amount: 600, status: 'paid' },
    { id: 's2', expense_id: 'e1', member_id: 'm2', member_name: 'Kiran Rao', amount: 600, status: 'pending' },
  ];
  const requests: SplitPayPaymentRequest[] = [
    {
      id: 'r1',
      group_id: 'g1',
      group_name: 'Dinner Club',
      expense_id: 'e1',
      expense_title: 'Rooftop Dinner',
      from_member_id: 'm2',
      from_name: 'Kiran Rao',
      to_member_id: 'm1',
      to_name: 'Rahul Sharma',
      amount: 600,
      status: 'pending',
      reminder_count: 0,
      created_at: new Date().toISOString(),
    },
    {
      id: 'r2',
      group_id: 'g1',
      group_name: 'Dinner Club',
      expense_id: 'e1',
      expense_title: 'Cab Ride',
      from_member_id: 'm1',
      from_name: 'Rahul Sharma',
      to_member_id: 'm2',
      to_name: 'Kiran Rao',
      amount: 250,
      status: 'pending',
      reminder_count: 0,
      created_at: new Date().toISOString(),
    },
  ];

  const summary = calculateSplitPaySummary({
    groups,
    expenses,
    shares,
    requests,
    userId: 'u1',
    userName: 'Rahul Sharma',
  });
  assert.equal(summary.activeGroups, 1);
  assert.equal(summary.totalGroupExpenses, 1200);
  assert.equal(summary.totalPaidByYou, 1200);
  assert.equal(summary.yourShare, 600);
  assert.equal(summary.owedToYou, 600);
  assert.equal(summary.youOwe, 250);
  assert.equal(summary.pendingRequestsCount, 2);

  const quickSplit = buildSplitPayAiReply({
    prompt: 'Split ₹1,500 equally between five people.',
    summary,
    requests,
    userName: 'Rahul Sharma',
  });
  assert.ok(quickSplit && quickSplit.includes('300'));
});

test('calculateCustomerMissions and buildRewardsAiReply track completion and claimed states', () => {
  const profile = {
    id: 'cp1',
    user_id: 'u1',
    customer_code: 'PP-1',
    upi_id: 'rahul@paypulse',
    wallet_balance: 5000,
    reward_points: 640,
    loyalty_tier: 'Silver' as const,
    consent_ai_offers: true,
    consent_notifications: true,
    biometric_lock_enabled: false,
    privacy_hide_balance: false,
    referral_code: 'RAHUL-26',
    referred_count: 1,
    avatar_initials: 'RS',
  };

  const missions = calculateCustomerMissions({
    transactions: sampleTxns,
    redemptions: [
      {
        id: 'rdm1',
        customer_user_id: 'u1',
        reward_label: '5% Cashback',
        points_spent: 100,
        coupon_code: 'PP-TEST-1',
        status: 'redeemed',
        created_at: new Date().toISOString(),
      },
    ],
    profile,
    claims: [{ id: 'c1', customer_user_id: 'u1', mission_code: 'invite_1_friend', points_awarded: 120, claimed_at: new Date().toISOString() }],
    userId: 'u1',
  });

  const redeemMission = missions.find((m) => m.code === 'redeem_1_reward');
  const inviteMission = missions.find((m) => m.code === 'invite_1_friend');
  assert.equal(redeemMission?.completed, true);
  assert.equal(redeemMission?.claimed, false);
  assert.equal(inviteMission?.claimed, true);

  const reply = buildRewardsAiReply({
    prompt: 'What missions are active and how many points do I have?',
    rewardPoints: 640,
    missions,
    activeCampaigns: [],
  });
  assert.ok(reply && reply.includes('640 points'));
});

