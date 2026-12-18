import React from 'react';
import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import type { CoinLedgerEntry } from '../game/types.ts';

interface CoinLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  coins: number;
  isAdmin?: boolean;
  ledger: CoinLedgerEntry[];
}

export const CoinLedgerModal: React.FC<CoinLedgerModalProps> = ({
  isOpen,
  onClose,
  coins,
  isAdmin = false,
  ledger,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-800">
          <div>
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
              Coin Ledger
            </h2>
            <p className="text-xs text-slate-400">
              Match entry fees, winnings, and bonuses
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close coin ledger"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Current Balance
          </span>
          <div className="flex items-center gap-2" title={isAdmin ? 'Unlimited Coins' : `${formatExactCoins(coins)} Coins`}>
            <CrunchyCoinIcon size={24} />
            <span className={`${isAdmin ? 'text-3xl' : 'text-2xl'} leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}>
              {isAdmin ? '∞' : formatCompactCoins(coins)}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {ledger.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No transactions yet. Play a Computer or Tournament match to log entries.
            </div>
          ) : (
            ledger.map((tx) => {
              const positive = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/50 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        positive
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {positive ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {tx.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(tx.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · Bal {formatCompactCoins(tx.balanceAfter)}
                      </div>
                    </div>
                  </div>
                  <span
                    title={`${formatExactCoins(tx.amount)} Coins`}
                    className={`font-mono-num text-sm font-bold shrink-0 ${
                      positive ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {positive ? `+${formatCompactCoins(tx.amount)}` : formatCompactCoins(tx.amount)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
