import { CheckCircle2, Clock, Download, Printer, X, XCircle } from 'lucide-react';
import type { TransactionRecord } from '../types';
import { formatDateTime, formatINR, formatMethodLabel } from '../lib/api';

interface ReceiptModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  if (!transaction) return null;

  const isSuccess = transaction.status === 'successful';
  const isFailed = transaction.status === 'failed';

  const handleDownload = () => {
    const lines = [
      'PAYPULSE AI — SIMULATED DEMO PAYMENT RECEIPT',
      '=============================================',
      `Transaction ID : ${transaction.txn_ref}`,
      `Status         : ${transaction.status.toUpperCase()}`,
      `Amount         : ${formatINR(transaction.amount)}`,
      `From           : ${transaction.sender_name}`,
      `To             : ${transaction.receiver_name}`,
      `Method         : ${formatMethodLabel(transaction.payment_method)}`,
      `Category       : ${transaction.category}`,
      `Date & Time    : ${formatDateTime(transaction.created_at)}`,
      transaction.note ? `Note           : ${transaction.note}` : '',
      transaction.failure_reason ? `Failure Reason : ${transaction.failure_reason}` : '',
      '',
      'NOTICE: This is a clearly labelled sandbox demonstration receipt.',
      'No real bank account was debited or credited.',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${transaction.txn_ref}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071B42]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction receipt"
    >
      <div className="animate-fade-in w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1B38] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Simulated Demo Receipt
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-[#071B42] dark:text-white">
              {transaction.receiver_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="no-print flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-5 flex flex-col items-center border-y border-slate-100 dark:border-slate-800 py-5 text-center">
          {isSuccess ? (
            <CheckCircle2 className="h-11 w-11 text-[#16A36A]" />
          ) : isFailed ? (
            <XCircle className="h-11 w-11 text-[#E5484D]" />
          ) : (
            <Clock className="h-11 w-11 text-[#F4A62A]" />
          )}
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#071B42] dark:text-white">
            {formatINR(transaction.amount)}
          </div>
          <div
            className={`mt-1 text-xs font-semibold capitalize ${
              isSuccess
                ? 'text-[#16A36A]'
                : isFailed
                  ? 'text-[#E5484D]'
                  : 'text-[#D98B0A]'
            }`}
          >
            {transaction.status} · Sandbox Simulation
          </div>
        </div>

        <dl className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Transaction ID</dt>
            <dd className="font-mono text-xs font-medium text-[#071B42] dark:text-slate-100">{transaction.txn_ref}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">From</dt>
            <dd className="font-medium text-[#071B42] dark:text-slate-100">{transaction.sender_name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Method</dt>
            <dd className="text-[#071B42] dark:text-slate-100">{formatMethodLabel(transaction.payment_method)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Category</dt>
            <dd className="text-[#071B42] dark:text-slate-100">{transaction.category}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Date & Time</dt>
            <dd className="tabular-nums text-xs text-[#071B42] dark:text-slate-100">{formatDateTime(transaction.created_at)}</dd>
          </div>
          {transaction.note && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Note</dt>
              <dd className="truncate text-right text-[#071B42] dark:text-slate-100">{transaction.note}</dd>
            </div>
          )}
          {transaction.failure_reason && (
            <div className="rounded-lg bg-[#E5484D]/10 px-3 py-2 text-xs text-[#E5484D]">
              Reason: {transaction.failure_reason}
            </div>
          )}
        </dl>

        <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Demonstration only: no real bank funds were transferred. Production payments require an authorized regulated payment provider.
        </p>

        <div className="no-print mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1769FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E56DB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download Receipt
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>
    </div>
  );
}
