import { GoogleGenAI } from '@google/genai';
import type { CampaignRecord, MerchantProfile, SupportedLanguage } from './types';
import {
  buildRuleBasedCustomerReply,
  buildRuleBasedMerchantReply,
  formatINR,
  type CustomerSpendingSummary,
  type MerchantAcceptanceMetrics,
} from './analytics';

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

const LANG_LABEL: Record<SupportedLanguage, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  kn: 'Kannada (Kannada script)',
};

export async function generateCustomerAiResponse(params: {
  prompt: string;
  language: SupportedLanguage;
  userName: string;
  summary: CustomerSpendingSummary;
  walletBalance: number;
  rewardPoints: number;
  activeCampaigns: CampaignRecord[];
  allowLiveAi: boolean;
}): Promise<{ text: string; source: 'gemini' | 'rules_engine' }> {
  const fallbackText = buildRuleBasedCustomerReply(params);
  if (!params.allowLiveAi) {
    return { text: fallbackText, source: 'rules_engine' };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return { text: fallbackText, source: 'rules_engine' };
  }

  try {
    const context = {
      customer_name: params.userName,
      demo_wallet_balance_inr: params.walletBalance,
      reward_points: params.rewardPoints,
      week_spend_inr: params.summary.weekSpend,
      prev_week_spend_inr: params.summary.prevWeekSpend,
      week_delta_percent: params.summary.weekDeltaPercent,
      month_spend_inr: params.summary.monthSpend,
      top_categories: params.summary.topCategories.slice(0, 4),
      available_offers: params.activeCampaigns.slice(0, 4).map((c) => ({
        title: c.title,
        merchant: c.merchant_name,
        min_spend: formatINR(c.min_spend),
        points_cost: c.points_cost,
      })),
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are PayPulse AI, a warm, concise, trustworthy digital payments assistant for Indian users.
Respond strictly in ${LANG_LABEL[params.language]}.
Always ground every number in the provided JSON demo account snapshot. Do not invent transactions or offers.
Keep replies under 120 words, structured cleanly without markdown tables.
Do not claim to provide regulated financial advice.`,
      input: `Customer question: "${params.prompt}"\n\nLive account snapshot (simulated demo data):\n${JSON.stringify(context)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (text) {
      return { text, source: 'gemini' };
    }
  } catch {
    // Graceful rule-based fallback when API key quota/network unavailable
  }

  return { text: fallbackText, source: 'rules_engine' };
}

export async function generateMerchantAiResponse(params: {
  prompt: string;
  language: SupportedLanguage;
  merchant: MerchantProfile;
  metrics: MerchantAcceptanceMetrics;
  activeCampaigns: CampaignRecord[];
  allowLiveAi: boolean;
}): Promise<{ text: string; source: 'gemini' | 'rules_engine' }> {
  const fallbackText = buildRuleBasedMerchantReply(params);
  if (!params.allowLiveAi) {
    return { text: fallbackText, source: 'rules_engine' };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return { text: fallbackText, source: 'rules_engine' };
  }

  try {
    const context = {
      store_name: params.merchant.store_name,
      category: params.merchant.business_category,
      today_collection_inr: params.metrics.todayCollection,
      month_collection_inr: params.metrics.monthCollection,
      month_growth_percent: params.metrics.monthGrowthPercent,
      success_rate_percent: params.metrics.successRatePercent,
      successful_txns: params.metrics.successfulTransactions,
      failed_txns: params.metrics.failedTransactions,
      avg_ticket_inr: params.metrics.avgTransactionValue,
      returning_customer_percent: params.metrics.returningCustomerPercent,
      peak_hour: params.metrics.peakHourLabel,
      failure_reasons: params.metrics.failureReasons,
      active_campaigns: params.activeCampaigns.map((c) => ({
        title: c.title,
        redemptions: c.redemptions,
        revenue_attributed: c.revenue_attributed,
      })),
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are PayPulse AI Merchant Copilot helping an Indian small business improve payment acceptance and customer engagement.
Respond strictly in ${LANG_LABEL[params.language]}.
Ground every figure in the provided merchant snapshot JSON.
Never claim AI can directly control UPI network routing or guarantee transaction success.
Keep responses crisp, practical, and under 130 words.`,
      input: `Merchant question: "${params.prompt}"\n\nLive merchant metrics (simulated demo data):\n${JSON.stringify(context)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (text) {
      return { text, source: 'gemini' };
    }
  } catch {
    // Graceful rule-based fallback
  }

  return { text: fallbackText, source: 'rules_engine' };
}
