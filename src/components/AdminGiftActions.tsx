import React, { useMemo, useState } from 'react';
import { Crown, Gift, Send } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS } from './CrunchyCoin.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import type { PublicPlayerDirectoryRecord, UserProfile } from '../game/types.ts';
import {
  getGiftableOptions,
  sendCoinsGift,
  sendCosmeticGift,
} from '../services/mailboxService.ts';

interface AdminGiftActionsProps {
  viewerProfile: UserProfile;
  target: PublicPlayerDirectoryRecord;
  onGiftSent?: () => void;
}

const COIN_PRESETS: Array<{ label: string; value: number }> = [
  { label: '1K', value: 1_000 },
  { label: '10K', value: 10_000 },
  { label: '50K', value: 50_000 },
  { label: '100K', value: 100_000 },
  { label: '1M', value: 1_000_000 },
  { label: '10M', value: 10_000_000 },
];

type GiftGroup = 'rings' | 'banners' | 'avatars' | 'shop';

/**
 * Strictly Admin-only coin & cosmetic gifting controls. Returns null for regular players.
 */
export const AdminGiftActions: React.FC<AdminGiftActionsProps> = ({
  viewerProfile,
  target,
  onGiftSent,
}) => {
  const [adminActionTab, setAdminActionTab] = useState<'coins' | 'cosmetic'>('coins');
  const [coinAmountInput, setCoinAmountInput] = useState('10000');
  const [giftGroup, setGiftGroup] = useState<GiftGroup>('rings');
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [giftNote, setGiftNote] = useState('');
  const [giftFeedback, setGiftFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const giftOptions = useMemo(() => getGiftableOptions(giftGroup), [giftGroup]);
  const activeOption = useMemo(
    () => giftOptions.find((o) => o.id === selectedOptionId) ?? giftOptions[0] ?? null,
    [giftOptions, selectedOptionId]
  );

  if (!viewerProfile.isAdmin) return null;

  const parsedCoinAmount = Math.trunc(Number(coinAmountInput.replace(/[^\d]/g, '')) || 0);

  const handleAdminSendCoins = () => {
    const res = sendCoinsGift({
      sender: viewerProfile,
      recipientUid: target.playerUid,
      amount: parsedCoinAmount,
      note: giftNote,
    });
    if (!res.ok) {
      setGiftFeedback({ ok: false, text: res.error });
      return;
    }
    setGiftNote('');
    setGiftFeedback({
      ok: true,
      text: `Sent +${formatCompactCoins(parsedCoinAmount)} Coins to ${target.username}'s Mailbox.`,
    });
    onGiftSent?.();
    window.setTimeout(() => setGiftFeedback(null), 3200);
  };

  const handleAdminSendCosmetic = () => {
    if (!activeOption) return;
    const res = sendCosmeticGift({
      sender: viewerProfile,
      recipientUid: target.playerUid,
      itemId: activeOption.id,
      slot: activeOption.slot,
      note: giftNote,
    });
    if (!res.ok) {
      setGiftFeedback({ ok: false, text: res.error });
      return;
    }
    setGiftNote('');
    setGiftFeedback({
      ok: true,
      text: `Gifted ${activeOption.name} to ${target.username}'s Mailbox.`,
    });
    onGiftSent?.();
    window.setTimeout(() => setGiftFeedback(null), 3200);
  };

  return (
    <div className="rounded-xl bg-slate-950/90 border border-amber-400/55 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
          <Crown className="w-3.5 h-3.5" />
          Admin Mailbox Actions
        </span>
        <div className="flex gap-1 rounded-lg bg-slate-900 p-0.5 border border-blue-900/70">
          <button
            type="button"
            onClick={() => setAdminActionTab('coins')}
            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase cursor-pointer ${
              adminActionTab === 'coins'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Send Coins
          </button>
          <button
            type="button"
            onClick={() => setAdminActionTab('cosmetic')}
            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase cursor-pointer ${
              adminActionTab === 'cosmetic'
                ? 'bg-fuchsia-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Gift Item
          </button>
        </div>
      </div>

      {adminActionTab === 'coins' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {COIN_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setCoinAmountInput(String(p.value))}
                className={`rounded-md px-2 py-1 font-mono-num text-[10px] font-extrabold cursor-pointer ${
                  parsedCoinAmount === p.value
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-amber-200 hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={coinAmountInput}
              onChange={(e) => setCoinAmountInput(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Custom coin amount..."
              aria-label="Custom coin amount to send"
              className="flex-1 min-w-0 min-h-[36px] rounded-lg bg-slate-900 border border-blue-800/70 px-2.5 font-mono-num text-xs font-bold text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-400"
            />
            <span
              className={`shrink-0 text-xs ${CRUNCHY_COIN_TEXT_CLASS}`}
              title={`${formatExactCoins(parsedCoinAmount)} Coins`}
            >
              {formatCompactCoins(parsedCoinAmount)}
            </span>
          </div>
          <input
            type="text"
            maxLength={140}
            value={giftNote}
            onChange={(e) => setGiftNote(e.target.value)}
            placeholder="Optional note to player..."
            className="w-full min-h-[34px] rounded-lg bg-slate-900 border border-blue-800/70 px-2.5 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
          <button
            type="button"
            disabled={parsedCoinAmount < 1}
            onClick={handleAdminSendCoins}
            className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Send +{formatCompactCoins(parsedCoinAmount)} Coins to Mailbox
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1">
            {(['rings', 'banners', 'avatars', 'shop'] as const).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => {
                  setGiftGroup(grp);
                  setSelectedOptionId('');
                }}
                className={`rounded-md py-1 text-[10px] font-extrabold uppercase cursor-pointer ${
                  giftGroup === grp
                    ? 'bg-fuchsia-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>

          <select
            value={activeOption?.id ?? ''}
            onChange={(e) => setSelectedOptionId(e.target.value)}
            aria-label="Select cosmetic item to gift"
            className="w-full min-h-[36px] rounded-lg bg-slate-900 border border-fuchsia-400/45 px-2.5 text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-fuchsia-400"
          >
            {giftOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name}
                {opt.price ? ` (${formatCompactCoins(opt.price)})` : ''}
              </option>
            ))}
          </select>

          <input
            type="text"
            maxLength={140}
            value={giftNote}
            onChange={(e) => setGiftNote(e.target.value)}
            placeholder="Optional note to player..."
            className="w-full min-h-[34px] rounded-lg bg-slate-900 border border-blue-800/70 px-2.5 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-fuchsia-400"
          />
          <button
            type="button"
            disabled={!activeOption}
            onClick={handleAdminSendCosmetic}
            className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-fuchsia-500 to-amber-400 hover:opacity-95 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 disabled:opacity-40 cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            Gift {activeOption?.name ?? 'Item'} to Mailbox
          </button>
        </div>
      )}

      {giftFeedback && (
        <div
          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-center ${
            giftFeedback.ok
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
              : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
          }`}
        >
          {giftFeedback.text}
        </div>
      )}
    </div>
  );
};
