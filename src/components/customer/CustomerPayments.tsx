import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Receipt,
  Search,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatINR } from '../../lib/api';
import { QrCodeView } from '../QrCodeView';
import type {
  CustomerDashboardData,
  PaymentMethodCode,
  PublicUser,
  TransactionRecord,
} from '../../types';

interface ScanPayViewProps {
  data: CustomerDashboardData;
  initialMerchantId?: string;
  onPaymentComplete: (txn: TransactionRecord) => Promise<void>;
  onOpenReceipt: (txn: TransactionRecord) => void;
}

export function ScanPayView({
  data,
  initialMerchantId,
  onPaymentComplete,
  onOpenReceipt,
}: ScanPayViewProps) {
  const [selectedMerchantId, setSelectedMerchantId] = useState(
    initialMerchantId || data.merchants[0]?.id || ''
  );
  const [amount, setAmount] = useState('450');
  const [note, setNote] = useState('Store QR purchase');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>('upi_qr');
  const [demoPin, setDemoPin] = useState('1234');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMsg, setCameraMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ txn: TransactionRecord; rewardEarned: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const selectedMerchant = data.merchants.find((m) => m.id === selectedMerchantId) || data.merchants[0];

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const toggleCamera = async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }
    setCameraMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMsg('Camera unavailable in this browser. Pick a demo merchant QR below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraMsg('Camera permission denied. Select any verified sandbox merchant below to simulate scanning.');
    }
  };

  const handlePay = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMerchant) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        transaction: TransactionRecord;
        reward_earned: number;
      }>('/payments/simulate', {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: `qr_${Date.now()}_${selectedMerchant.id}`,
          merchant_id: selectedMerchant.id,
          amount: Number(amount),
          type: 'qr_pay',
          payment_method: paymentMethod,
          note,
          demo_pin: demoPin,
          simulate_failure: simulateFailure,
        }),
      });
      setResult({ txn: res.transaction, rewardEarned: res.reward_earned || 0 });
      await onPaymentComplete(res.transaction);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment simulation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const ok = result.txn.status === 'successful';
    return (
      <div className="animate-fade-in mx-auto max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-8 text-center">
        {ok ? (
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#16A36A]" />
        ) : (
          <XCircle className="mx-auto h-14 w-14 text-[#E5484D]" />
        )}
        <h1 className="mt-4 font-display text-2xl font-bold text-[#071B42] dark:text-white">
          {ok ? 'Simulated payment completed' : 'Simulated payment failed'}
        </h1>
        <div className="mt-2 font-mono text-4xl font-bold tabular-nums text-[#071B42] dark:text-white">
          {formatINR(result.txn.amount)}
        </div>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {result.txn.receiver_name} · {result.txn.txn_ref}
        </p>
        {ok && result.rewardEarned > 0 && (
          <div className="mt-4 rounded-xl bg-[#16A36A]/10 px-4 py-2.5 text-sm font-semibold text-[#16A36A]">
            Earned +{result.rewardEarned} loyalty reward points
          </div>
        )}
        {!ok && result.txn.failure_reason && (
          <div className="mt-4 rounded-xl bg-[#E5484D]/10 px-4 py-2.5 text-sm text-[#E5484D]">
            {result.txn.failure_reason}. Recorded for merchant AI Acceptance diagnostics.
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenReceipt(result.txn)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#1769FF] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0E56DB] cursor-pointer"
          >
            <Receipt className="h-4 w-4" />
            View Receipt
          </button>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-200 dark:border-slate-700 px-5 py-2 text-sm font-semibold text-[#071B42] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Make Another Payment
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">Scan & pay</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Sandbox simulation — clearly labelled demo mode with zero real bank connectivity required.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scanner + QR preview */}
        <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">QR Scanner</h2>
            <button
              type="button"
              onClick={toggleCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1769FF] hover:bg-[#1769FF]/5 cursor-pointer"
            >
              {cameraActive ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
              {cameraActive ? 'Stop Camera' : 'Enable Camera'}
            </button>
          </div>

          {cameraActive ? (
            <div className="relative overflow-hidden rounded-2xl bg-[#071B42] aspect-square">
              <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-10 rounded-2xl border-2 border-[#4D8DFF]" />
            </div>
          ) : selectedMerchant ? (
            <div className="py-2">
              <QrCodeView
                payload={selectedMerchant.upi_payload}
                label={selectedMerchant.store_name}
                sublabel={selectedMerchant.qr_code_ref}
                upiId={selectedMerchant.upi_id}
                size={180}
                showActions={false}
              />
            </div>
          ) : null}

          {cameraMsg && <div className="text-xs text-slate-500 dark:text-slate-400">{cameraMsg}</div>}

          <div>
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select demo merchant QR
            </div>
            <div className="space-y-2">
              {data.merchants.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMerchantId(m.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    m.id === selectedMerchant?.id
                      ? 'border-[#1769FF] bg-[#1769FF]/5'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#071B42] dark:text-white">{m.store_name}</div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">{m.business_category}</div>
                  </div>
                  <QrCode className="h-4 w-4 shrink-0 text-[#1769FF]" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Payment Form */}
        <form
          onSubmit={handlePay}
          className="space-y-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-7"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Paying merchant</div>
              <div className="mt-0.5 font-display text-lg font-bold text-[#071B42] dark:text-white">
                {selectedMerchant?.store_name || 'Select a merchant'}
              </div>
              <div className="font-mono text-xs text-[#1769FF]">{selectedMerchant?.upi_id}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Demo wallet</div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#071B42] dark:text-white">
                {formatINR(data.profile.wallet_balance)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="qr-amount" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Amount (INR)
              </label>
              <input
                id="qr-amount"
                type="number"
                min={1}
                max={100000}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-4 py-3 font-mono text-lg font-semibold text-[#071B42] dark:text-white focus:border-[#1769FF] focus:bg-white dark:focus:bg-[#081329] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="qr-method" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Payment method
              </label>
              <select
                id="qr-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodCode)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-3 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              >
                <option value="upi_qr">UPI QR (Simulated)</option>
                <option value="wallet">PayPulse Wallet (Simulated)</option>
                <option value="upi_id">UPI ID (Simulated)</option>
                <option value="card_debit">Debit Card (Simulated)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[150, 450, 750, 1200].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] cursor-pointer"
              >
                {formatINR(preset)}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="qr-note" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Note (optional)
            </label>
            <input
              id="qr-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add payment note"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#1769FF] mt-0.5" />
              <span>
                Demo PIN simulation only. Enter any 4 digits (e.g., <strong>1234</strong>) — never enter your real bank or UPI PIN.
              </span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="password"
                maxLength={4}
                pattern="\d{4}"
                required
                aria-label="4-digit simulated demo PIN"
                value={demoPin}
                onChange={(e) => setDemoPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit demo PIN"
                className="w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#081329] px-3.5 py-2 font-mono text-sm tracking-widest text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#E5484D]"
                />
                Simulate bank timeout failure
              </label>
            </div>
          </div>

          {error && <div className="rounded-xl bg-[#E5484D]/10 px-3.5 py-2.5 text-xs text-[#E5484D]">{error}</div>}

          <button
            type="submit"
            disabled={submitting || !selectedMerchant}
            className="w-full min-h-[48px] rounded-xl bg-[#1769FF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Processing demo payment…' : `Confirm Demo Payment ${formatINR(Number(amount) || 0)}`}
          </button>
        </form>
      </div>
    </div>
  );
}

interface SendMoneyViewProps {
  data: CustomerDashboardData;
  initialUpi?: string;
  initialName?: string;
  onPaymentComplete: (txn: TransactionRecord) => Promise<void>;
  onOpenReceipt: (txn: TransactionRecord) => void;
}

export function SendMoneyView({
  data,
  initialUpi = '',
  initialName = '',
  onPaymentComplete,
  onOpenReceipt,
}: SendMoneyViewProps) {
  const [search, setSearch] = useState('');
  const [recipientUpi, setRecipientUpi] = useState(initialUpi);
  const [recipientName, setRecipientName] = useState(initialName);
  const [amount, setAmount] = useState('250');
  const [note, setNote] = useState('');
  const [demoPin, setDemoPin] = useState('1234');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneTxn, setDoneTxn] = useState<TransactionRecord | null>(null);

  const filteredContacts = data.beneficiaries.filter(
    (b) =>
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.upi_id.toLowerCase().includes(search.toLowerCase()) ||
      b.mobile.includes(search)
  );

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!recipientUpi.trim()) {
      setError('Enter a recipient UPI ID or mobile handle.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ transaction: TransactionRecord }>('/payments/simulate', {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: `p2p_${Date.now()}`,
          recipient_upi: recipientUpi.trim(),
          recipient_name: recipientName.trim() || recipientUpi.trim(),
          amount: Number(amount),
          type: 'p2p_send',
          payment_method: 'upi_id',
          note,
          demo_pin: demoPin,
        }),
      });
      setDoneTxn(res.transaction);
      await onPaymentComplete(res.transaction);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer simulation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">Send money</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Transfer simulated demo balance to contacts, UPI IDs, or mobile numbers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-5 lg:col-span-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts or UPI ID…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] py-2 pl-9 pr-3 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div className="mt-4 space-y-2">
            {filteredContacts.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setRecipientUpi(b.upi_id);
                  setRecipientName(b.name);
                  setDoneTxn(null);
                }}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  recipientUpi === b.upi_id
                    ? 'border-[#1769FF] bg-[#1769FF]/5'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1769FF]/10 text-xs font-bold text-[#1769FF]">
                  {b.name.split(/\s+/).slice(0, 2).map((s) => s[0]).join('')}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#071B42] dark:text-white">{b.name}</div>
                  <div className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">{b.upi_id}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-7">
          {doneTxn ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#16A36A]" />
              <h2 className="mt-3 font-display text-xl font-bold text-[#071B42] dark:text-white">
                Sent {formatINR(doneTxn.amount)} (Demo)
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                To {doneTxn.receiver_name} · {doneTxn.txn_ref}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenReceipt(doneTxn)}
                  className="rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Open Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setDoneTxn(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Send Again
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSend} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="send-upi" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    UPI ID or mobile
                  </label>
                  <input
                    id="send-upi"
                    type="text"
                    required
                    value={recipientUpi}
                    onChange={(e) => setRecipientUpi(e.target.value)}
                    placeholder="priya.nair@paypulse"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="send-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Recipient name
                  </label>
                  <input
                    id="send-name"
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Optional display name"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="send-amt" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Amount (INR)
                  </label>
                  <input
                    id="send-amt"
                    type="number"
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-base font-semibold text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="send-pin" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Demo PIN (4 digits)
                  </label>
                  <input
                    id="send-pin"
                    type="password"
                    maxLength={4}
                    required
                    value={demoPin}
                    onChange={(e) => setDemoPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-sm tracking-widest text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="send-note" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Note
                </label>
                <input
                  id="send-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Dinner split"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
                />
              </div>
              {error && <div className="text-xs text-[#E5484D]">{error}</div>}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1769FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending…' : `Send ${formatINR(Number(amount) || 0)} (Demo)`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReceiveMoneyView({
  user,
  data,
  onNotify,
}: {
  user: PublicUser;
  data: CustomerDashboardData;
  onNotify: (msg: string) => void;
}) {
  const [requestAmount, setRequestAmount] = useState('500');
  const payload = `upi://pay?pa=${data.profile.upi_id}&pn=${encodeURIComponent(user.full_name)}&am=${Number(requestAmount) || 0}&cu=INR`;

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">Receive money</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Share your personal PayPulse QR code or UPI ID to receive simulated payments.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-8 lg:col-span-6">
          <QrCodeView
            payload={payload}
            label={user.full_name}
            sublabel={data.profile.customer_code}
            upiId={data.profile.upi_id}
            size={210}
            onNotify={onNotify}
          />
        </div>
        <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-6">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Create payment request QR
          </h2>
          <div>
            <label htmlFor="req-amt" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Requested amount (optional)
            </label>
            <input
              id="req-amt"
              type="number"
              min={0}
              value={requestAmount}
              onChange={(e) => setRequestAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-4 py-2.5 font-mono text-base font-semibold text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div className="rounded-xl bg-[#F5F8FF] dark:bg-[#0A1834] p-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-[#071B42] dark:text-white">Request payload preview</div>
            <div className="mt-1 break-all font-mono text-[11px]">{payload}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const BILL_CATEGORIES = [
  { id: 'mobile', label: 'Mobile Recharge', providers: ['Jio Prepaid', 'Airtel Prepaid', 'Vi Prepaid'] },
  { id: 'electricity', label: 'Electricity Bill', providers: ['BESCOM Bengaluru', 'HESCOM', 'Tata Power'] },
  { id: 'water', label: 'Water Bill', providers: ['BWSSB Bengaluru', 'Municipal Water Board'] },
  { id: 'broadband', label: 'Broadband', providers: ['ACT Fibernet', 'JioFiber', 'Airtel Xstream'] },
  { id: 'dth', label: 'DTH Recharge', providers: ['Tata Play', 'Airtel Digital TV', 'Dish TV'] },
  { id: 'fastag', label: 'FASTag Recharge', providers: ['ICICI FASTag', 'HDFC FASTag', 'SBI FASTag'] },
  { id: 'loan', label: 'Loan Repayment', providers: ['Demo Personal EMI', 'Home Loan Demo'] },
  { id: 'insurance', label: 'Insurance', providers: ['Star Health Demo', 'HDFC Ergo Demo'] },
];

export function BillsView({
  data,
  initialCategory = 'electricity',
  onPaymentComplete,
  onOpenReceipt,
}: {
  data: CustomerDashboardData;
  initialCategory?: string;
  onPaymentComplete: (txn: TransactionRecord) => Promise<void>;
  onOpenReceipt: (txn: TransactionRecord) => void;
}) {
  const [category, setCategory] = useState(initialCategory);
  const currentCat = BILL_CATEGORIES.find((c) => c.id === category) || BILL_CATEGORIES[0];
  const [provider, setProvider] = useState(currentCat.providers[0]);
  const [accountNumber, setAccountNumber] = useState('1234567890');
  const [amount, setAmount] = useState('499');
  const [demoPin, setDemoPin] = useState('1234');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setProvider(currentCat.providers[0]);
  }, [category]);

  const handlePayBill = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ transaction: TransactionRecord }>('/payments/simulate', {
        method: 'POST',
        body: JSON.stringify({
          idempotency_key: `bill_${Date.now()}`,
          type: category === 'mobile' || category === 'dth' || category === 'fastag' ? 'recharge' : 'bill_payment',
          bill_category: category,
          provider_name: provider,
          account_identifier: accountNumber,
          amount: Number(amount),
          payment_method: 'wallet',
          note: `${currentCat.label} — ${provider}`,
          demo_pin: demoPin,
        }),
      });
      await onPaymentComplete(res.transaction);
      onOpenReceipt(res.transaction);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete simulated bill payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Recharge & bill payments
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Simulated biller flow for demonstration. No live utility payment is dispatched.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {BILL_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              category === c.id
                ? 'bg-[#1769FF] text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handlePayBill}
          className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-6"
        >
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            {currentCat.label}
          </h2>
          <div>
            <label htmlFor="bill-provider" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Provider (Demo)
            </label>
            <select
              id="bill-provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            >
              {currentCat.providers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bill-acc" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Consumer ID / mobile number
            </label>
            <input
              id="bill-acc"
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 text-sm text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bill-amt" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Amount (INR)
              </label>
              <input
                id="bill-amt"
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-base font-semibold text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="bill-pin" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Demo PIN
              </label>
              <input
                id="bill-pin"
                type="password"
                maxLength={4}
                required
                value={demoPin}
                onChange={(e) => setDemoPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] px-3.5 py-2.5 font-mono text-sm tracking-widest text-[#071B42] dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
          </div>
          {error && <div className="text-xs text-[#E5484D]">{error}</div>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#1769FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E56DB] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Simulating biller…' : `Pay Simulated Bill ${formatINR(Number(amount) || 0)}`}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-6 lg:col-span-6">
          <h2 className="font-display text-base font-bold text-[#071B42] dark:text-white">
            Recent bill records
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {data.bills.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No simulated bill payments yet.</div>
            ) : (
              data.bills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-semibold text-[#071B42] dark:text-white">{bill.provider_name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {bill.category} · {bill.account_identifier_masked} · {bill.status}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#071B42] dark:text-white">
                    {formatINR(bill.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
