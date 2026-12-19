export type UserRole = 'customer' | 'merchant' | 'admin';
export type SupportedLanguage = 'en' | 'hi' | 'kn';
export type TransactionStatus = 'successful' | 'pending' | 'failed';
export type TransactionType =
  | 'qr_pay'
  | 'p2p_send'
  | 'bank_transfer'
  | 'bill_payment'
  | 'recharge'
  | 'refund';

export type PaymentMethodCode = 'upi_qr' | 'upi_id' | 'wallet' | 'card_debit' | 'net_banking';

export interface User {
  id: string;
  email: string;
  mobile: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  status: 'active' | 'suspended';
  preferred_language: SupportedLanguage;
  location: string;
  created_at: string;
  updated_at: string;
}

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

export interface PaymentMethodRecord {
  id: string;
  code: PaymentMethodCode;
  label: string;
  category: 'instant' | 'wallet' | 'bank';
  is_enabled: boolean;
}

export interface MerchantQrCode {
  id: string;
  merchant_id: string;
  qr_code_ref: string;
  upi_payload: string;
  label: string;
  is_active: boolean;
  scans_count: number;
  created_at: string;
}

export interface TransactionRecord {
  id: string;
  txn_ref: string;
  idempotency_key?: string;
  sender_user_id: string;
  sender_name: string;
  receiver_user_id: string;
  receiver_name: string;
  merchant_id?: string;
  amount: number;
  type: TransactionType;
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
  reward_type: 'transaction_points' | 'cashback' | 'referral' | 'milestone';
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

export interface CustomerSegment {
  id: string;
  merchant_id: string;
  name: string;
  criteria_summary: string;
  estimated_customers: number;
  created_at: string;
}

export interface CampaignRecord {
  id: string;
  merchant_id: string;
  merchant_name: string;
  segment_id?: string;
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

export interface CampaignInteraction {
  id: string;
  campaign_id: string;
  customer_user_id: string;
  interaction_type: 'viewed' | 'claimed' | 'redeemed';
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: 'payment' | 'reward' | 'campaign' | 'bill' | 'insight' | 'security';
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
  dismissed: boolean;
  created_at: string;
}

export interface BillPaymentRecord {
  id: string;
  transaction_id: string;
  customer_user_id: string;
  category: 'mobile' | 'electricity' | 'water' | 'broadband' | 'dth' | 'fastag' | 'insurance' | 'loan';
  provider_name: string;
  account_identifier_masked: string;
  amount: number;
  due_date?: string;
  status: TransactionStatus;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_user_id?: string;
  actor_role?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details: string;
  ip_address?: string;
  created_at: string;
}

export interface PlatformSettings {
  simulated_mode_label: string;
  demo_failure_rate_percent: number;
  points_per_100_inr: number;
  maintenance_mode: boolean;
  ai_live_enabled: boolean;
  updated_at: string;
}

export interface SplitPayGroup {
  id: string;
  name: string;
  category: string;
  created_by_user_id: string;
  members: Array<{ id: string; name: string; handle: string; user_id?: string }>;
  created_at: string;
}

export type SplitMode = 'equal' | 'custom' | 'percent';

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

export interface MissionClaim {
  id: string;
  customer_user_id: string;
  mission_code: string;
  points_awarded: number;
  claimed_at: string;
}

export interface PayPulseDatabase {
  users: User[];
  customer_profiles: CustomerProfile[];
  merchant_profiles: MerchantProfile[];
  bank_accounts_masked: BankAccountMasked[];
  beneficiaries: Beneficiary[];
  payment_methods: PaymentMethodRecord[];
  merchant_qr_codes: MerchantQrCode[];
  transactions: TransactionRecord[];
  rewards: RewardRecord[];
  reward_redemptions: RewardRedemption[];
  customer_segments: CustomerSegment[];
  campaigns: CampaignRecord[];
  campaign_interactions: CampaignInteraction[];
  notifications: NotificationRecord[];
  ai_conversations: AiConversation[];
  ai_recommendations: AiRecommendation[];
  bill_payment_records: BillPaymentRecord[];
  audit_logs: AuditLog[];
  splitpay_groups: SplitPayGroup[];
  splitpay_expenses: SplitPayExpense[];
  splitpay_shares: SplitPayShare[];
  splitpay_payment_requests: SplitPayPaymentRequest[];
  mission_claims: MissionClaim[];
  platform_settings: PlatformSettings;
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
