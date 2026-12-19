export type UserRole = 'customer' | 'merchant' | 'admin';
export type SupportedLanguage = 'en' | 'hi' | 'kn';
export type TransactionStatus = 'successful' | 'pending' | 'failed';
export type PaymentMethodCode = 'upi_qr' | 'upi_id' | 'wallet' | 'card_debit' | 'net_banking';

export interface CustomerProfile {
  id: string;
  user_id: string;
  customer_code: string;
  upi_id: string;
  wallet_balance: number;
  reward_points: number;
  loyalty_tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  consent_ai_offers: boolean;
  consent_notifications: boolean;
  biometric_lock_enabled: boolean;
  privacy_hide_balance: boolean;
  referral_code: string;
  referred_count: number;
  avatar_initials: string;
}

export interface MerchantProfile {
  id: string;
  user_id: string;
  merchant_code: string;
  store_name: string;
  owner_name: string;
  business_category: string;
  business_address: string;
  upi_id: string;
  contact_email: string;
  contact_phone: string;
  verification_status: 'verified' | 'pending';
  wallet_settlement_balance: number;
  store_image_url: string;
  notifications_enabled: boolean;
  auto_settlement_enabled: boolean;
  created_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  mobile: string;
  full_name: string;
  role: UserRole;
  status: 'active' | 'suspended';
  preferred_language: SupportedLanguage;
  location: string;
  created_at: string;
  customer_profile?: CustomerProfile;
  merchant_profile?: MerchantProfile;
}

export interface BankAccountMasked {
  id: string;
  user_id: string;
  bank_name: string;
  account_holder: string;
  account_last4: string;
  ifsc_masked: string;
  account_type: 'savings' | 'current';
  is_primary: boolean;
  created_at: string;
}

export interface Beneficiary {
  id: string;
  customer_user_id: string;
  name: string;
  upi_id: string;
  mobile: string;
  bank_label: string;
  is_favorite: boolean;
  last_paid_at: string;
}

export interface TransactionRecord {
  id: string;
  txn_ref: string;
  sender_user_id: string;
  sender_name: string;
  receiver_user_id: string;
  receiver_name: string;
  merchant_id?: string;
  amount: number;
  type: 'qr_pay' | 'p2p_send' | 'bank_transfer' | 'bill_payment' | 'recharge' | 'refund';
  category: string;
  payment_method: PaymentMethodCode;
  status: TransactionStatus;
  failure_reason?: string;
  note?: string;
  is_simulated: true;
  created_at: string;
}

export interface RewardRecord {
  id: string;
  customer_user_id: string;
  transaction_id?: string;
  title: string;
  points: number;
  cashback_amount: number;
  reward_type: string;
  description: string;
  created_at: string;
}

export interface RewardRedemption {
  id: string;
  customer_user_id: string;
  campaign_id?: string;
  reward_label: string;
  points_spent: number;
  coupon_code: string;
  status: 'redeemed' | 'applied';
  created_at: string;
}

export interface CampaignRecord {
  id: string;
  merchant_id: string;
  merchant_name: string;
  title: string;
  description: string;
  discount_type: 'percent' | 'flat_cashback' | 'bonus_points';
  discount_value: number;
  min_spend: number;
  points_cost: number;
  target_segment: string;
  status: 'draft' | 'active' | 'paused' | 'completed';
  approved_by_merchant: boolean;
  opt_in_only: boolean;
  valid_until: string;
  impressions: number;
  redemptions: number;
  revenue_attributed: number;
  created_at: string;
}

export interface AiRecommendation {
  id: string;
  user_id: string;
  audience: 'customer' | 'merchant';
  category: string;
  title: string;
  summary: string;
  action_label: string;
  impact_note: string;
  priority: 'high' | 'medium' | 'low';
  created_at: string;
}

export interface BillPaymentRecord {
  id: string;
  transaction_id: string;
  category: string;
  provider_name: string;
  account_identifier_masked: string;
  amount: number;
  due_date?: string;
  status: TransactionStatus;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

export interface AiConversation {
  id: string;
  user_id: string;
  role_context: UserRole;
  language: SupportedLanguage;
  prompt: string;
  response: string;
  source: 'gemini' | 'rules_engine';
  created_at: string;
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

export interface PublicMerchant {
  id: string;
  store_name: string;
  business_category: string;
  business_address?: string;
  upi_id: string;
  qr_code_ref: string;
  upi_payload: string;
  verification_status: string;
  store_image_url?: string;
}

export type SplitMode = 'equal' | 'custom' | 'percent';

export interface SplitPayGroup {
  id: string;
  name: string;
  category: string;
  created_by_user_id: string;
  members: Array<{ id: string; name: string; handle: string; user_id?: string }>;
  created_at: string;
}

export interface SplitPayShare {
  id: string;
  expense_id: string;
  member_id: string;
  member_name: string;
  amount: number;
  percentage?: number;
  status: 'paid' | 'pending';
}

export interface SplitPayExpense {
  id: string;
  group_id: string;
  title: string;
  total_amount: number;
  payer_member_id: string;
  payer_name: string;
  split_mode: SplitMode;
  expense_date: string;
  note?: string;
  created_by_user_id: string;
  created_at: string;
}

export interface SplitPayPaymentRequest {
  id: string;
  group_id: string;
  group_name: string;
  expense_id: string;
  expense_title: string;
  from_member_id: string;
  from_name: string;
  to_member_id: string;
  to_name: string;
  amount: number;
  status: 'pending' | 'paid';
  reminder_count: number;
  last_reminded_at?: string;
  paid_at?: string;
  transaction_id?: string;
  created_at: string;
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

export interface SplitPayDashboardData {
  groups: SplitPayGroup[];
  expenses: SplitPayExpense[];
  shares: SplitPayShare[];
  requests: SplitPayPaymentRequest[];
  summary: SplitPaySummary;
  contacts: Array<{ name: string; handle: string }>;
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

export interface CustomerDashboardData {
  profile: CustomerProfile;
  summary: CustomerSpendingSummary;
  recentTransactions: TransactionRecord[];
  beneficiaries: Beneficiary[];
  activeCampaigns: CampaignRecord[];
  recommendations: AiRecommendation[];
  bankAccounts: BankAccountMasked[];
  rewards: RewardRecord[];
  redemptions: RewardRedemption[];
  bills: BillPaymentRecord[];
  merchants: PublicMerchant[];
  unreadNotifications: number;
  missions?: MissionProgressItem[];
  splitpaySummary?: SplitPaySummary;
}

export interface MerchantDashboardData {
  merchant: MerchantProfile;
  qrCode: {
    id: string;
    merchant_id: string;
    qr_code_ref: string;
    upi_payload: string;
    label: string;
    is_active: boolean;
    scans_count: number;
    created_at: string;
  } | null;
  metrics: MerchantAcceptanceMetrics;
  recentTransactions: TransactionRecord[];
  campaigns: CampaignRecord[];
  segments: Array<{ id: string; name: string; criteria_summary: string; estimated_customers: number }>;
  bankAccounts: BankAccountMasked[];
  topCustomers: Array<{ name: string; visits: number; spend: number; lastVisit: string }>;
  unreadNotifications: number;
}

export interface AdminOverviewData {
  overview: {
    totalCustomers: number;
    totalMerchants: number;
    totalTxns: number;
    successfulTxns: number;
    failedTxns: number;
    successRate: number;
    failureRate: number;
    totalVolume: number;
    activeCampaigns: number;
    totalCampaignRedemptions: number;
    totalAiConversations: number;
  };
  users: PublicUser[];
  merchants: Array<MerchantProfile & { metrics: MerchantAcceptanceMetrics }>;
  transactions: TransactionRecord[];
  campaigns: CampaignRecord[];
  auditLogs: Array<{
    id: string;
    actor_user_id?: string;
    actor_role?: string;
    action: string;
    entity_type: string;
    entity_id?: string;
    details: string;
    created_at: string;
  }>;
  volumeTrend: Array<{ label: string; volume: number; count: number; failed: number }>;
  settings: {
    simulated_mode_label: string;
    demo_failure_rate_percent: number;
    points_per_100_inr: number;
    maintenance_mode: boolean;
    ai_live_enabled: boolean;
    updated_at: string;
  };
  splitpayStats?: {
    totalGroups: number;
    totalExpenses: number;
    totalSharedVolume: number;
    pendingRequests: number;
    paidRequests: number;
  };
  rewardsStats?: {
    totalPointsCirculating: number;
    totalRewardRecords: number;
    totalRedemptions: number;
    totalMissionsClaimed: number;
  };
  tableCounts: Record<string, number>;
}

