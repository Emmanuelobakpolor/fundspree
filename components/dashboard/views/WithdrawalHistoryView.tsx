'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight, Clock, CheckCircle, XCircle, RefreshCw, Loader2, Wallet,
} from 'lucide-react';
import { authFetch } from '../../../lib/api';
import WithdrawModal from './WithdrawModal';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Withdrawal {
  id: number;
  amount: string;
  crypto: string;
  network: string;
  wallet_address: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
  processed_at: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Format like "$50,000.00 USDT" — USD amount suffixed with the crypto symbol. */
function fmtAmount(amount: string, crypto: string): string {
  const n = parseFloat(amount || '0');
  const usd = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `$${usd} ${crypto}`;
}

const STATUS_META: Record<
  Withdrawal['status'],
  { label: string; color: string; ring: string; chip: string }
> = {
  pending: {
    label: 'Pending Review',
    color: 'text-amber-500',
    ring: 'border-amber-400',
    chip: 'bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-400',
  },
  processing: {
    label: 'Processing',
    color: 'text-blue-500',
    ring: 'border-blue-400',
    chip: 'bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-400',
  },
  completed: {
    label: 'Approved',
    color: 'text-emerald-500',
    ring: 'border-emerald-400',
    chip: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-400',
  },
  failed: {
    label: 'Rejected',
    color: 'text-red-500',
    ring: 'border-red-400',
    chip: 'bg-red-50 text-red-600 dark:bg-red-400/10 dark:text-red-400',
  },
};

// ─── Animated status icon ───────────────────────────────────────────────────

function StatusIcon({ status }: { status: Withdrawal['status'] }) {
  if (status === 'processing' || status === 'pending') {
    const Icon = status === 'processing' ? Loader2 : Clock;
    return (
      <div className="relative w-11 h-11 flex-shrink-0">
        {/* Pulsing halo */}
        <motion.span
          className={`absolute inset-0 rounded-full ${status === 'processing' ? 'bg-blue-400/20' : 'bg-amber-400/20'}`}
          animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className={`absolute inset-0 rounded-full flex items-center justify-center ${status === 'processing' ? 'bg-blue-100 dark:bg-blue-500/20' : 'bg-amber-100 dark:bg-amber-500/20'}`}>
          {status === 'processing' ? (
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Icon size={18} className="text-blue-500" />
            </motion.span>
          ) : (
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Icon size={18} className="text-amber-500" />
            </motion.span>
          )}
        </div>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <motion.div
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 16 }}
        className="w-11 h-11 flex-shrink-0 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center"
      >
        <CheckCircle size={20} className="text-emerald-500" />
      </motion.div>
    );
  }

  // failed / rejected
  return (
    <motion.div
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 16 }}
      className="w-11 h-11 flex-shrink-0 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center"
    >
      <XCircle size={20} className="text-red-500" />
    </motion.div>
  );
}

// ─── Main View ────────────────────────────────────────────────────────────────

export default function WithdrawalHistoryView() {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWithdraw, setShowWithdraw] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await authFetch('/api/withdrawals/');
      if (!res.ok) throw new Error('Failed to load transactions.');
      const data = await res.json();
      setWithdrawals(data);
    } catch {
      setError('Could not load your withdrawal history. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Poll every 10s so status animations update when an admin approves/rejects.
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const totalWithdrawn = withdrawals
    .filter(w => w.status === 'completed')
    .reduce((s, w) => s + parseFloat(w.amount || '0'), 0);
  const pendingCount = withdrawals.filter(
    w => w.status === 'pending' || w.status === 'processing',
  ).length;

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-black dark:text-white">Withdrawal History</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Track the status of your withdrawal requests.
          </p>
        </div>
        <button
          onClick={load}
          className="p-2.5 rounded-xl bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20 transition"
          aria-label="Refresh"
        >
          <RefreshCw size={16} />
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Total Withdrawn</p>
          <p className="text-xl font-black text-gray-900 dark:text-white mt-1">
            ${totalWithdrawn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">approved & completed</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Pending</p>
          <p className="text-xl font-black text-amber-500 mt-1">{pendingCount}</p>
          <p className="text-xs text-gray-400 mt-0.5">awaiting approval</p>
        </div>
      </div>

      {/* New withdrawal button */}
      <button
        onClick={() => setShowWithdraw(true)}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-black dark:bg-white text-white dark:text-black font-black text-sm hover:opacity-80 transition"
      >
        <ArrowUpRight size={16} />
        New Withdrawal
      </button>

      {/* List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 size={28} className="text-gold animate-spin" />
          <p className="text-sm text-gray-400">Loading your transactions…</p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 p-4 text-center">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      ) : withdrawals.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-white/10 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-white/5 flex items-center justify-center mx-auto mb-3">
            <Wallet size={22} className="text-gray-400" />
          </div>
          <p className="text-gray-500 font-semibold">No withdrawals yet</p>
          <p className="text-xs text-gray-400 mt-1">Your withdrawal requests will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {withdrawals.map(w => {
              const meta = STATUS_META[w.status];
              return (
                <motion.div
                  key={w.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 p-4"
                >
                  <div className="flex items-center gap-3">
                    <StatusIcon status={w.status} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-base font-black text-gray-900 dark:text-white">
                          {fmtAmount(w.amount, w.crypto)}
                        </p>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${meta.chip}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{w.network}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5 font-mono truncate">
                        {w.wallet_address.slice(0, 10)}…{w.wallet_address.slice(-8)}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <p className="text-xs text-gray-400">
                        {new Date(w.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {new Date(w.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  {/* Processing progress bar */}
                  {(w.status === 'processing' || w.status === 'pending') && (
                    <div className="mt-3 h-1 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${w.status === 'processing' ? 'bg-blue-400' : 'bg-amber-400'}`}
                        initial={{ x: '-100%' }}
                        animate={{ x: ['-100%', '100%'] }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                        style={{ width: '40%' }}
                      />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Withdraw Modal */}
      {showWithdraw && (
        <WithdrawModal
          onClose={() => setShowWithdraw(false)}
          onSuccess={() => { setShowWithdraw(false); load(); }}
        />
      )}
    </div>
  );
}
