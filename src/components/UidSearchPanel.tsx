import React, { useState } from 'react';
import { Search, UserX } from 'lucide-react';
import { PublicProfileModal } from './PublicProfileModal.tsx';
import type { PublicPlayerDirectoryRecord, UserProfile } from '../game/types.ts';
import { lookupPlayerByUid } from '../services/uidDirectoryService.ts';

interface UidSearchPanelProps {
  compact?: boolean;
  /** Optional current user profile. Admin actions inside the modal only render when isAdmin is true. */
  viewerProfile?: UserProfile;
  /** Triggered after Admin sends coins or gifts a cosmetic so unread badges refresh immediately. */
  onGiftSent?: () => void;
}

export const UidSearchPanel: React.FC<UidSearchPanelProps> = ({
  compact = false,
  viewerProfile,
  onGiftSent,
}) => {
  const [queryUid, setQueryUid] = useState('');
  const [searching, setSearching] = useState(false);
  const [notFoundUid, setNotFoundUid] = useState<string | null>(null);
  const [foundProfile, setFoundProfile] = useState<PublicPlayerDirectoryRecord | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = queryUid.trim();
    if (!cleaned) return;
    setSearching(true);
    setNotFoundUid(null);
    try {
      const res = await lookupPlayerByUid(cleaned);
      if (res.record) {
        setFoundProfile(res.record);
      } else {
        setFoundProfile(null);
        setNotFoundUid(cleaned);
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-blue-300/75" />
          <input
            type="text"
            maxLength={16}
            value={queryUid}
            onChange={(e) => {
              setQueryUid(e.target.value);
              if (!e.target.value.trim()) {
                setNotFoundUid(null);
              }
            }}
            placeholder="Search by UID (e.g. 81234567)"
            aria-label="Search player by UID"
            className="w-full min-h-[38px] rounded-xl bg-slate-950/90 border border-blue-800/70 pl-8 pr-3 text-xs font-mono-num font-bold text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <button
          type="submit"
          disabled={searching || !queryUid.trim()}
          className="min-h-[38px] shrink-0 rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-slate-950 disabled:opacity-45 cursor-pointer"
        >
          {searching ? '...' : 'Find'}
        </button>
      </form>

      {notFoundUid && !searching && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-950/80 border border-blue-900/60 px-3 py-2 text-xs text-blue-200/80">
          <UserX className="w-4 h-4 shrink-0 text-slate-400" />
          <span>No public profile found for UID "{notFoundUid}".</span>
        </div>
      )}

      <PublicProfileModal
        isOpen={Boolean(foundProfile)}
        onClose={() => setFoundProfile(null)}
        target={foundProfile}
        viewerProfile={viewerProfile}
        onGiftSent={onGiftSent}
      />
    </div>
  );
};
