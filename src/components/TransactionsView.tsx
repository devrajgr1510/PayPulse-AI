import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Clock, Search, XCircle } from 'lucide-react';
import { apiFetch, formatDateTime, formatINR, formatMethodLabel } from '../lib/api';
import type { TransactionRecord, UserRole } from '../types';

interface TransactionsViewProps {
  currentUserId: string;
  role: UserRole;
  externalSearch?: string;
  onSelectReceipt: (txn: TransactionRecord) => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'successful', label: 'Successful' },
  { id: 'pending', label: 'Pending' },
  { id: 'failed', label: 'Failed' },
];

export function TransactionsView({
  currentUserId,
  role,
  externalSearch = '',
  onSelectReceipt,
}: TransactionsViewProps) {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [direction, setDirection] = useState<'all' | 'sent' | 'received'>('all');
  const [search, setSearch] = useState(externalSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearch(externalSearch);
  }, [externalSearch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (direction !== 'all') params.set('direction', direction);
    if (search.trim()) params.set('search', search.trim());

    apiFetch<{ transactions: TransactionRecord[] }>(`/transactions?${params.toString()}`)
      .then((res) => {
        if (active) {
          setTransactions(res.transactions);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load transactions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, direction, search]);

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#071B42] dark:text-white">
          Transaction history
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Every record reflects simulated sandbox activity synced across customer, merchant, and admin views.
        </p>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusFilter(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === t.id
                    ? 'bg-white dark:bg-[#0D1B38] text-[#071B42] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#071B42] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {role === 'customer' && (
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(['all', 'sent', 'received'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDirection(d)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                    direction === d
                      ? 'bg-white dark:bg-[#0D1B38] text-[#1769FF] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#071B42] dark:hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, merchant, or note…"
            aria-label="Filter transactions"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#081329] py-2 pl-9 pr-3 text-xs text-[#071B42] dark:text-white focus:border-[#1769FF] focus:bg-white dark:focus:bg-[#081329] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1B38]">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-[#E5484D]">{error}</div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center">
            <div className="font-display text-base font-bold text-[#071B42] dark:text-white">
              No matching transactions
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search or switching the status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Date & time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((txn) => {
                  const isReceived = txn.receiver_user_id === currentUserId && role !== 'admin';
                  return (
                    <tr
                      key={txn.id}
                      onClick={() => onSelectReceipt(txn)}
                      className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isReceived
                                ? 'bg-[#16A36A]/10 text-[#16A36A]'
                                : 'bg-[#1769FF]/10 text-[#1769FF]'
                            }`}
                          >
                            {isReceived ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[#071B42] dark:text-white">
                              {role === 'admin'
                                ? `${txn.sender_name} → ${txn.receiver_name}`
                                : role === 'merchant'
                                  ? txn.sender_name
                                  : isReceived
                                    ? txn.sender_name
                                    : txn.receiver_name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {txn.category}
                              {txn.note ? ` · ${txn.note}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {txn.txn_ref}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatMethodLabel(txn.payment_method)}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateTime(txn.created_at)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                            txn.status === 'successful'
                              ? 'text-[#16A36A]'
                              : txn.status === 'failed'
                                ? 'text-[#E5484D]'
                                : 'text-[#D98B0A]'
                          }`}
                        >
                          {txn.status === 'successful' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : txn.status === 'failed' ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {txn.status}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                          isReceived && txn.status === 'successful'
                            ? 'text-[#16A36A]'
                            : 'text-[#071B42] dark:text-white'
                        }`}
                      >
                        {isReceived && txn.status === 'successful' ? '+' : ''}
                        {formatINR(txn.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
