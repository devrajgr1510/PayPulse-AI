import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FileText, Mic, MicOff, Send, Volume2 } from 'lucide-react';
import { apiFetch, formatDateTime, LANGUAGE_LABELS } from '../lib/api';
import type { AiConversation, SupportedLanguage, UserRole } from '../types';

const AI_AVATAR = '/src/assets/images/ai_assistant_avatar_1797665833809.jpg';

interface AiAssistantViewProps {
  role: UserRole;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onNotify: (msg: string) => void;
}

interface WeeklyReport {
  title: string;
  generated_at: string;
  highlights: string[];
  next_action: string;
}

const CUSTOMER_PROMPTS: Record<SupportedLanguage, string[]> = {
  en: [
    'How much did I spend this week?',
    'Show me offers relevant to me.',
    'How can I save more?',
    'Any bill reminders for me?',
  ],
  hi: [
    'इस सप्ताह मैंने कितना खर्च किया?',
    'मेरे लिए कौन से ऑफर उपलब्ध हैं?',
    'मैं अधिक बचत कैसे कर सकता हूँ?',
  ],
  kn: [
    'ಈ ವಾರ ನಾನು ಎಷ್ಟು ಖರ್ಚು ಮಾಡಿದೆ?',
    'ನನಗೆ ಸೂಕ್ತವಾದ ಆಫರ್‌ಗಳನ್ನು ತೋರಿಸಿ.',
    'ನಾನು ಹೆಚ್ಚು ಉಳಿತಾಯ ಮಾಡುವುದು ಹೇಗೆ?',
  ],
};

const MERCHANT_PROMPTS: Record<SupportedLanguage, string[]> = {
  en: [
    'How much did I collect today?',
    'Why are payments failing?',
    'Which hours generate the most revenue?',
    'Which customers are returning?',
    'What offers should I create this week?',
    'Compare this month with last month.',
  ],
  hi: [
    'आज मैंने कितना कलेक्शन किया?',
    'पेमेंट क्यों फेल हो रहे हैं?',
    'इस सप्ताह कौन सा ऑफर बनाना चाहिए?',
  ],
  kn: [
    'ಇಂದು ನನ್ನ ಸಂಗ್ರಹ ಎಷ್ಟು?',
    'ಪಾವತಿಗಳು ಏಕೆ ವಿಫಲವಾಗುತ್ತಿವೆ?',
    'ಈ ವಾರ ಯಾವ ಆಫರ್ ರಚಿಸಬೇಕು?',
  ],
};

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function AiAssistantView({ role, language, onChangeLanguage, onNotify }: AiAssistantViewProps) {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ conversations: AiConversation[] }>('/ai/conversations')
      .then((res) => {
        if (active) setConversations(res.conversations);
      })
      .catch(() => {
        if (active) setError('Could not load conversation history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations.length]);

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? prompt).trim();
    if (!clean || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await apiFetch<{ conversation: AiConversation }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ prompt: clean, language }),
      });
      setConversations((prev) => [...prev, res.conversation]);
      if (!textToSend) setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to get an AI response right now.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleVoiceToggle = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      onNotify('Voice input is not supported in this browser — type your question instead.');
      return;
    }
    const rec = new RecCtor();
    rec.lang = language === 'hi' ? 'hi-IN' : language === 'kn' ? 'kn-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setPrompt(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      onNotify('Microphone permission denied or voice capture failed.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSpeak = (text: string) => {
    if (!('speechSynthesis' in window)) {
      onNotify('Audio playback is unavailable in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'hi' ? 'hi-IN' : language === 'kn' ? 'kn-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const handleGenerateReport = async () => {
    setReportLoading(true);
    try {
      const data = await apiFetch<WeeklyReport>('/ai/weekly-report');
      setReport(data);
    } catch {
      onNotify('Could not generate weekly report.');
    } finally {
      setReportLoading(false);
    }
  };

  const quickPrompts = role === 'merchant' ? MERCHANT_PROMPTS[language] : CUSTOMER_PROMPTS[language];

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex items-center gap-3.5">
          <img
            src={AI_AVATAR}
            alt="PayPulse AI Assistant orb avatar"
            className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-[#7955E8]/25"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#18243A] dark:text-white">
              {role === 'merchant' ? 'AI Merchant Copilot' : 'PayPulse AI Assistant'}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {role === 'merchant'
                ? 'Query live store collections, failure reasons, peak hours, and repeat-buyer trends.'
                : 'Ask about weekly spending, relevant offers, bill reminders, and practical savings tips.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] p-1">
            {(['en', 'hi', 'kn'] as SupportedLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLanguage(code)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  language === code
                    ? 'bg-[#1769FF] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {LANGUAGE_LABELS[code]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={reportLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] px-3.5 py-2 text-xs font-semibold text-[#071B42] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#1769FF]" />
            {reportLoading ? 'Generating…' : 'Weekly Report'}
          </button>
        </div>
      </div>

      {report && (
        <div className="rounded-2xl border border-[#1769FF]/25 bg-white dark:bg-[#0D1B38] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">{report.title}</h2>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Generated {formatDateTime(report.generated_at)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReport(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
            {report.highlights.map((h, i) => (
              <li key={i}>• {h}</li>
            ))}
          </ul>
          <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs font-medium text-[#1769FF]">
            Recommended next step: {report.next_action}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chat Stream */}
        <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] lg:col-span-8 min-h-[500px]">
          <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-[460px]">
            {loading ? (
              <div className="space-y-3">
                <div className="h-14 w-3/4 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="ml-auto h-12 w-1/2 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <img
                  src={AI_AVATAR}
                  alt="PayPulse AI Assistant"
                  className="h-20 w-20 rounded-3xl object-cover shadow-lg ring-4 ring-[#F3F0FF] dark:ring-[#7955E8]/25"
                />
                <h2 className="mt-4 font-display text-base font-bold text-[#18243A] dark:text-white">
                  Ask PayPulse AI anything about your account
                </h2>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Answers read directly from your live sandbox database in English, Hindi, or Kannada.
                </p>
              </div>
            ) : (
              conversations.map((c) => (
                <div key={c.id} className="space-y-2.5">
                  <div className="pp-gradient-btn ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm text-white">
                    {c.prompt}
                  </div>
                  <div className="mr-auto flex max-w-[90%] items-start gap-2.5">
                    <img
                      src={AI_AVATAR}
                      alt=""
                      aria-hidden="true"
                      className="mt-0.5 h-8 w-8 shrink-0 rounded-xl object-cover ring-1 ring-[#7955E8]/20"
                    />
                    <div className="rounded-2xl rounded-tl-sm bg-[#F3F0FF] dark:bg-[#17213E] px-4 py-3 text-sm text-[#18243A] dark:text-slate-100">
                      <div className="whitespace-pre-line leading-relaxed">{c.response}</div>
                    <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {c.source === 'gemini' ? 'Gemini AI' : 'PayPulse Rules Engine'} · {LANGUAGE_LABELS[c.language]}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSpeak(c.response)}
                        aria-label="Read reply aloud"
                        className="inline-flex items-center gap-1 hover:text-[#1769FF] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Listen
                      </button>
                    </div>
                  </div>
                  </div>
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-100 dark:border-slate-800 p-4">
            {error && <div className="mb-2 text-xs text-[#E5484D]">{error}</div>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceToggle}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  listening
                    ? 'border-[#E5484D] bg-[#E5484D]/10 text-[#E5484D]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'अपना प्रश्न यहाँ लिखें…'
                    : language === 'kn'
                      ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ…'
                      : role === 'merchant'
                        ? 'Ask about collections, failures, or campaigns…'
                        : 'Ask about weekly spend, offers, or savings…'
                }
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-4 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:bg-white dark:focus:bg-[#081329] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#1769FF] px-4 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{sending ? 'Thinking…' : 'Send'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Suggested Prompts & Guardrails */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5">
            <h2 className="font-display text-sm font-bold text-[#071B42] dark:text-white">
              Suggested questions
            </h2>
            <div className="mt-3 space-y-2">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(q)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-left text-xs font-medium text-[#071B42] dark:text-slate-200 hover:border-[#1769FF] hover:bg-[#1769FF]/5 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-[#071B42] dark:text-white">Data transparency</div>
            <p className="mt-1.5">
              {role === 'merchant'
                ? 'PayPulse AI analyzes recorded demo transactions to highlight friction patterns and engagement opportunities. It never controls UPI routing or guarantees bank settlement.'
                : 'Insights are generated strictly from consented sandbox transaction history and active offers. They are informational tips, not regulated financial advice.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
