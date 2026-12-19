import { useState, type FormEvent } from 'react';
import { Award, Check, CheckCircle2, Copy, Gift, Landmark, LogOut, MapPin, Plus, Send, ShieldCheck, Target } from 'lucide-react';
import { apiFetch, formatDateTime, formatINR, formatShortDate } from '../../lib/api';
import type { AiConversation, CustomerDashboardData, PublicUser, SupportedLanguage } from '../../types';

const REWARDS_BANNER = '/src/assets/images/rewards_banner_vibrant_1797665834114.jpg';
const AI_AVATAR = '/src/assets/images/ai_assistant_avatar_1797665833809.jpg';

interface RewardsViewProps {
  data: CustomerDashboardData;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const REWARDS_AI_PROMPTS = [
  'What rewards can I redeem?',
  'Which offers are available?',
  'How many points do I have?',
  'Which reward expires soon?',
  'What missions are active?',
];

export function CustomerRewardsView({ data, onRefresh, onNotify }: RewardsViewProps) {
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [claimingCode, setClaimingCode] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [locationLabel, setLocationLabel] = useState('Showing Bengaluru demo participating merchants');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const tierTarget =
    data.profile.loyalty_tier === 'Bronze'
      ? 450
      : data.profile.loyalty_tier === 'Silver'
        ? 1200
        : data.profile.loyalty_tier === 'Gold'
          ? 2500
          : 4000;
  const progressPct = Math.min(100, Math.round((data.profile.reward_points / tierTarget) * 100));
  const missions = data.missions || [];

  const handleRedeem = async (campaignId: string) => {
    setRedeemingId(campaignId);
    try {
      const res = await apiFetch<{ redemption: { coupon_code: string } }>('/rewards/redeem', {
        method: 'POST',
        body: JSON.stringify({ campaign_id: campaignId }),
      });
      await onRefresh();
      onNotify(`Offer claimed! Coupon code: ${res.redemption.coupon_code}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to redeem coupon.');
    } finally {
      setRedeemingId(null);
    }
  };

  const handleClaimMission = async (code: string) => {
    setClaimingCode(code);
    try {
      const res = await apiFetch<{ claim: { points_awarded: number } }>(`/rewards/missions/${code}/claim`, {
        method: 'POST',
      });
      await onRefresh();
      onNotify(`Mission reward claimed! +${res.claim.points_awarded} points added.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to claim mission reward.');
    } finally {
      setClaimingCode(null);
    }
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocationLabel('Location unavailable · Showing Bengaluru demo participating merchants');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationLabel(
          `Demo radius near ${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E · Simulated offers`
        );
      },
      () => {
        setLocationLabel('Location denied · Showing Bengaluru demo participating merchants');
      },
      { timeout: 4000 }
    );
  };

  const handleAskRewardsAi = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAiQuestion(trimmed);
    setAiLoading(true);
    try {
      const res = await apiFetch<{ conversation: AiConversation }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed, language: 'en' }),
      });
      setAiAnswer(res.conversation.response);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Assistant unavailable right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(data.profile.referral_code);
      setCopiedRef(true);
      onNotify(`Copied referral code ${data.profile.referral_code}`);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      onNotify(`Referral code: ${data.profile.referral_code}`);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          PulseRewards AI
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Complete weekly missions, redeem opt-in merchant coupons before expiry, and discover nearby demo offers.
        </p>
      </div>

      {/* Points + Tier + Referral */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_20px_48px_-18px_rgba(40,120,255,0.5)] lg:col-span-7 min-h-[196px] flex flex-col justify-between">
          <img
            src={REWARDS_BANNER}
            alt="PulseRewards 3D gift box, coins, and coupons"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(95deg, rgba(24,36,58,0.88) 0%, rgba(40,120,255,0.80) 48%, rgba(121,85,232,0.18) 100%)' }}
          />
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFBE3D]">
                <Award className="h-4 w-4" />
                Available reward points
              </div>
              <div className="mt-1.5 font-display text-4xl font-extrabold tabular-nums tracking-tight sm:text-5xl">
                {data.profile.reward_points}
              </div>
            </div>
          </div>
          <div className="relative z-10 mt-6 max-w-sm">
            <div className="flex items-center justify-between text-xs text-white/90 font-medium">
              <span>{data.profile.loyalty_tier} tier</span>
              <span className="tabular-nums">
                {data.profile.reward_points} / {tierTarget} pts
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${progressPct}%`, background: 'linear-gradient(90deg, #FFBE3D 0%, #26C99A 100%)' }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-5">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Referral program</div>
            <h2 className="mt-1 font-display text-lg font-bold text-[#071B42] dark:text-white">
              Invite friends, earn bonus points
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {data.profile.referred_count} friends joined using your demo code.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-2 font-mono text-sm font-semibold text-[#071B42] dark:text-white">
              {data.profile.referral_code}
            </div>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedRef ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedRef ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Missions */}
      {missions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#1769FF]" />
              <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
                Weekly missions
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {missions.filter((m) => m.completed && !m.claimed).length} ready to claim
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {missions.map((m) => {
              const pct = Math.min(100, Math.round((m.current / m.target) * 100));
              return (
                <div
                  key={m.code}
                  className="flex flex-col justify-between rounded-xl border border-slate-100 dark:border-slate-800 bg-[#F5F8FF] dark:bg-[#0A1834] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold text-[#071B42] dark:text-white">{m.title}</div>
                      <span className="shrink-0 font-display text-xs font-bold text-[#16A36A] tabular-nums">
                        +{m.reward_points} pts
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{m.description}</p>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">
                        Progress: {m.current} / {m.target}
                      </span>
                      <span>{m.expires_label}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: m.completed
                            ? '#26C99A'
                            : 'linear-gradient(90deg, #2878FF 0%, #7955E8 100%)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    {m.claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A36A]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Claimed
                      </span>
                    ) : m.completed ? (
                      <button
                        type="button"
                        disabled={claimingCode === m.code}
                        onClick={() => void handleClaimMission(m.code)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#16A36A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#128958] disabled:opacity-50 cursor-pointer"
                      >
                        {claimingCode === m.code ? 'Claiming…' : `Claim +${m.reward_points} pts`}
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {m.target - m.current} step(s) remaining
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Available Merchant Opt-in Offers */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h2 className="font-display text-lg font-bold text-[#071B42] dark:text-white">
            Active merchant offers ({data.activeCampaigns.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">Opt-in demo offers with expiry dates</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.activeCampaigns.map((c) => {
            const canAfford = data.profile.reward_points >= c.points_cost;
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1769FF] truncate">{c.merchant_name}</span>
                    <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                      Valid until {formatShortDate(c.valid_until)}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#071B42] dark:text-white">{c.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{c.description}</p>
                  <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                    Min spend {formatINR(c.min_spend)} · {c.points_cost} pts · Opt-in
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford || redeemingId === c.id}
                  onClick={() => handleRedeem(c.id)}
                  className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5" />
                  {redeemingId === c.id ? 'Claiming…' : canAfford ? `Claim for ${c.points_cost} pts` : 'Not enough points'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Nearby Merchant Offers (Demo) + AI Rewards Assistant */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
                Nearby participating offers (Demo)
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{locationLabel}</p>
            </div>
            <button
              type="button"
              onClick={handleUseLocation}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-[#1769FF] hover:bg-[#1769FF]/5 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              Use location
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.merchants.slice(0, 4).map((m, i) => (
              <div key={m.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#071B42] dark:text-white">{m.store_name}</div>
                  <div className="truncate text-slate-500 dark:text-slate-400">
                    {m.business_category} · {['0.4 km', '0.9 km', '1.3 km', '1.8 km'][i % 4]} (demo)
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#1769FF]">{m.upi_id}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={AI_AVATAR}
                alt="PayPulse AI Assistant"
                className="h-10 w-10 shrink-0 rounded-2xl object-cover ring-2 ring-[#7955E8]/25"
              />
              <div>
                <h2 className="font-display text-base font-bold text-[#18243A] dark:text-white">
                  AI Rewards Assistant
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Live points, expiry dates & active missions
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {REWARDS_AI_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAskRewardsAi(p)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-medium text-[#071B42] dark:text-slate-200 hover:border-[#1769FF] hover:text-[#1769FF] transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
            {aiAnswer && (
              <div className="whitespace-pre-line rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3.5 text-xs leading-relaxed text-[#071B42] dark:text-slate-100">
                {aiAnswer}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskRewardsAi(aiQuestion);
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              placeholder="Ask about points, expiry, or missions…"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiQuestion.trim()}
              aria-label="Send Rewards AI question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1769FF] text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Redeemed Coupons & Points Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Redeemed coupons</h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.redemptions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">No coupons redeemed yet.</div>
            ) : (
              data.redemptions.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-semibold text-[#071B42] dark:text-white">{r.reward_label}</div>
                    <div className="font-mono text-xs text-[#1769FF]">{r.coupon_code}</div>
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                    -{r.points_spent} pts · {r.status}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Points history</h2>
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {data.rewards.slice(0, 6).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-semibold text-[#071B42] dark:text-white">{r.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(r.created_at)}</div>
                </div>
                <div className="font-display text-sm font-bold text-[#16A36A] tabular-nums">+{r.points} pts</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface CustomerProfileViewProps {
  user: PublicUser;
  data: CustomerDashboardData;
  onUserUpdated: (u: PublicUser) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export function CustomerProfileView({
  user,
  data,
  onUserUpdated,
  onRefresh,
  onLogout,
  onNotify,
}: CustomerProfileViewProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [mobile, setMobile] = useState(user.mobile);
  const [location, setLocation] = useState(user.location);
  const [lang, setLang] = useState<SupportedLanguage>(user.preferred_language);
  const [consentOffers, setConsentOffers] = useState(data.profile.consent_ai_offers);
  const [consentNotifs, setConsentNotifs] = useState(data.profile.consent_notifications);
  const [biometricLock, setBiometricLock] = useState(data.profile.biometric_lock_enabled);
  const [saving, setSaving] = useState(false);

  const [newBenName, setNewBenName] = useState('');
  const [newBenUpi, setNewBenUpi] = useState('');
  const [addingBen, setAddingBen] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>('/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          mobile,
          location,
          preferred_language: lang,
          consent_ai_offers: consentOffers,
          consent_notifications: consentNotifs,
          biometric_lock_enabled: biometricLock,
        }),
      });
      onUserUpdated(res.user);
      await onRefresh();
      onNotify('Profile and privacy settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBeneficiary = async (e: FormEvent) => {
    e.preventDefault();
    if (!newBenName.trim() || !newBenUpi.includes('@')) return;
    setAddingBen(true);
    try {
      await apiFetch('/customer/beneficiaries', {
        method: 'POST',
        body: JSON.stringify({ name: newBenName.trim(), upi_id: newBenUpi.trim() }),
      });
      setNewBenName('');
      setNewBenUpi('');
      await onRefresh();
      onNotify('Beneficiary added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add beneficiary.');
    } finally {
      setAddingBen(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
            Customer profile
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data.profile.customer_code} · Joined {formatDateTime(user.created_at)} · Status: {user.status}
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
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-7"
        >
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">Personal details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-mobile" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Mobile number
              </label>
              <input
                id="prof-mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location
              </label>
              <input
                id="prof-city"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-lang" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred language
              </label>
              <select
                id="prof-lang"
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLanguage)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-sm font-bold text-[#071B42] dark:text-white">Consent, privacy & security</h3>
            <label className="flex items-center justify-between gap-4 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Allow AI personalized offers based on demo activity</span>
              <input
                type="checkbox"
                checked={consentOffers}
                onChange={(e) => setConsentOffers(e.target.checked)}
                className="h-4 w-4 accent-[#1769FF]"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Receive bill reminder & reward notifications</span>
              <input
                type="checkbox"
                checked={consentNotifs}
                onChange={(e) => setConsentNotifs(e.target.checked)}
                className="h-4 w-4 accent-[#1769FF]"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Require app lock confirmation prompt (demo preference)</span>
              <input
                type="checkbox"
                checked={biometricLock}
                onChange={(e) => setBiometricLock(e.target.checked)}
                className="h-4 w-4 accent-[#1769FF]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] rounded-xl bg-[#1769FF] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </form>

        <div className="space-y-6 lg:col-span-5">
          {/* Masked bank accounts */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
                Linked bank accounts
              </h2>
              <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Masked display only. Full account numbers are never stored or exposed.
            </p>
            <div className="mt-3 space-y-2.5">
              {data.bankAccounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex items-center justify-between rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-3"
                >
                  <div className="flex items-center gap-3">
                    <Landmark className="h-4 w-4 text-[#1769FF]" />
                    <div>
                      <div className="text-xs font-semibold text-[#071B42] dark:text-white">{acct.bank_name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        •••• {acct.account_last4} · {acct.ifsc_masked}
                      </div>
                    </div>
                  </div>
                  {acct.is_primary && <span className="text-[11px] font-semibold text-[#16A36A]">Primary</span>}
                </div>
              ))}
            </div>
          </div>

          {/* Add Beneficiary */}
          <form
            onSubmit={handleAddBeneficiary}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
              Saved beneficiaries ({data.beneficiaries.length})
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Contact name"
                value={newBenName}
                onChange={(e) => setNewBenName(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
              <input
                type="text"
                placeholder="handle@paypulse"
                value={newBenUpi}
                onChange={(e) => setNewBenUpi(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3 py-2 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={addingBen}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-[#1769FF] hover:bg-[#1769FF]/5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingBen ? 'Saving…' : 'Add Beneficiary'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
