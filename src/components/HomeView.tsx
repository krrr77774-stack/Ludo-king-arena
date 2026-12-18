import React, { useEffect, useState } from 'react';
import {
  Bot,
  Calendar,
  Check,
  Crown,
  Gift,
  Globe,
  Home,
  LogOut,
  Mail,
  Music,
  Package,
  Settings,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { FREE_DEFAULT_AVATARS, PlayerAvatar, VipBadge } from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import {
  CUSTOM_PHOTO_UNLOCK_ID,
  getVisibleShopCatalog,
  type ShopItem,
} from '../game/shopCatalog.ts';
import type { AppGameMode, UserProfile } from '../game/types.ts';
import { canClaimDailyStreak } from '../services/profileStorage.ts';
import { formatCycleCountdown, getCurrentCycleInfo } from '../services/leaderboardService.ts';

type BottomTab = 'home' | 'event' | 'inventory' | 'social';

interface HomeViewProps {
  profile: UserProfile;
  isCloudUser: boolean;
  bgmEnabled: boolean;
  onToggleBgm: () => void;
  onOpenSettings: () => void;
  onOpenMailbox: () => void;
  unreadGiftsCount: number;
  onOpenProfile: () => void;
  onOpenShop: () => void;
  onOpenDailyReward: () => void;
  onOpenLedger: () => void;
  onOpenLeaderboard: () => void;
  onOpenTournament: () => void;
  onExitApp: () => void;
  onSelectMode: (mode: AppGameMode) => void;
  onEquipShopItem: (item: ShopItem) => void;
  onEquipPresetIcon: (avatarId: string) => void;
  onEquipCustomPhoto: () => void;
  onQuickJoinCode: (code: string) => void;
  activeOnlineCode: string | null;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  isCloudUser,
  bgmEnabled,
  onToggleBgm,
  onOpenSettings,
  onOpenMailbox,
  unreadGiftsCount,
  onOpenProfile,
  onOpenShop,
  onOpenDailyReward,
  onOpenLedger,
  onOpenLeaderboard,
  onOpenTournament,
  onExitApp,
  onSelectMode,
  onEquipShopItem,
  onEquipPresetIcon,
  onEquipCustomPhoto,
  onQuickJoinCode,
  activeOnlineCode,
}) => {
  const [bottomTab, setBottomTab] = useState<BottomTab>('home');
  const [quickCode, setQuickCode] = useState('');
  const [cycleCountdown, setCycleCountdown] = useState(() =>
    formatCycleCountdown(getCurrentCycleInfo().msRemaining)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCycleCountdown(formatCycleCountdown(getCurrentCycleInfo().msRemaining));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const unlockedSet = new Set(profile.unlockedShopItems ?? ['dice_royal', 'classic']);
  const dailyStatus = canClaimDailyStreak(profile);
  const ownedShopItems = getVisibleShopCatalog(Boolean(profile.isAdmin)).filter(
    (item) => item.id !== CUSTOM_PHOTO_UNLOCK_ID && (item.price === 0 || unlockedSet.has(item.id))
  );

  const isShopItemEquipped = (item: ShopItem): boolean => {
    if (item.equipSlot === 'frame') {
      return (profile.equippedShopItems?.frame ?? 'ring_basic') === item.equipValue;
    }
    if (item.equipSlot === 'banner') {
      return (profile.equippedShopItems?.banner ?? 'banner_slate') === item.equipValue;
    }
    if (item.equipSlot === 'diceSkin') {
      return (profile.equippedShopItems?.diceSkin ?? 'dice_royal') === item.equipValue;
    }
    if (item.equipSlot === 'boardTheme') {
      return (profile.equippedShopItems?.boardTheme ?? 'classic') === item.equipValue;
    }
    return false;
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[radial-gradient(ellipse_at_top,#132C6E_0%,#08122E_52%,#04091A_100%)] text-slate-50 pb-[78px]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-[64px] flex items-center justify-between gap-2 px-3 sm:px-6 bg-[#07112B]/90 backdrop-blur-xl border-b border-blue-800/50 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]">
        {/* Left: Avatar Icon + Player Name + ROYAL ARENA */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-2.5 min-h-[46px] rounded-2xl bg-[#0F204D]/80 border border-blue-700/50 hover:border-amber-400/60 px-2.5 py-1 text-left transition-all active:scale-95 cursor-pointer min-w-0"
        >
          <div className="shrink-0">
            <PlayerAvatar
              avatarId={profile.avatarId}
              avatarType={profile.avatarType}
              customPhotoDataUrl={profile.customPhotoDataUrl}
              frameId={profile.equippedShopItems?.frame}
              size={34}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <span
                className={`truncate max-w-[92px] sm:max-w-[144px] text-xs font-display font-extrabold uppercase tracking-wider ${
                  profile.isAdmin && profile.equippedShopItems?.nameGlow
                    ? 'vip-name-glow'
                    : 'text-white'
                }`}
              >
                {profile.username || 'Guest'}
              </span>
              {profile.isAdmin && profile.equippedShopItems?.vipBadge && (
                <VipBadge size={13} />
              )}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">
              UID {profile.playerUid}
            </div>
          </div>
        </button>

        {/* Right: Settings Gear, Gold Coin Pill, Logout / Exit */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMailbox}
            aria-label="Open mailbox inbox"
            className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#0F204D]/90 border border-blue-800/70 text-slate-200 hover:border-amber-400/60 hover:text-white active:scale-95 transition-all cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            {unreadGiftsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-[10px] font-black text-white flex items-center justify-center ring-2 ring-[#07112B] shadow">
                {unreadGiftsCount > 9 ? '9+' : unreadGiftsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open audio and arena settings"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#0F204D]/90 border border-blue-800/70 text-slate-200 hover:border-amber-400/60 hover:text-white active:scale-95 transition-all cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenLedger}
            aria-label="Open coin ledger"
            title={profile.isAdmin ? 'Unlimited Coins' : `${formatExactCoins(profile.coins)} Coins`}
            className="min-h-[40px] flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400/20 via-yellow-500/15 to-amber-500/20 border border-amber-400/75 px-3 text-xs font-mono-num font-extrabold text-amber-300 shadow-[0_0_16px_-4px_rgba(250,204,21,0.4)] hover:bg-amber-400/25 active:scale-95 transition-all cursor-pointer"
          >
            <CrunchyCoinIcon size={22} />
            <span className={`${profile.isAdmin ? 'text-lg leading-none' : 'text-sm sm:text-[15px]'} ${CRUNCHY_COIN_TEXT_CLASS}`}>
              {profile.isAdmin ? '∞' : formatCompactCoins(profile.coins)}
            </span>
          </button>

          <button
            type="button"
            onClick={onExitApp}
            aria-label="Log out and return to login gate"
            className="min-h-[40px] flex items-center gap-1 rounded-xl bg-[#0F204D]/90 border border-blue-800/70 px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-500/50 active:scale-95 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-3.5 sm:px-6 py-4 space-y-4">
        {bottomTab === 'home' && (
          <>
            {/* Hero Banner */}
            <section className="relative overflow-hidden rounded-3xl border-2 border-amber-400/80 bg-gradient-to-br from-[#133380] via-[#1B42A3] to-[#0B1D4D] p-5 shadow-[0_18px_42px_-12px_rgba(15,42,107,0.9),inset_0_1px_0_rgba(255,255,255,0.2)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
                    SEASON ARENA
                  </div>
                  <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white drop-shadow">
                    LUDO KING ARENA
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm font-medium text-blue-100/90">
                    Play, Win & Rule the Board
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-300 shadow-inner">
                  <Crown className="w-6 h-6" />
                </div>
              </div>
            </section>

            {/* 3-Column Mode Grid: ONLINE, TEAM UP, FRIENDS */}
            <section className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectMode('online')}
                className="min-h-[118px] flex flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#163172]/90 to-[#0C1B44]/95 border border-blue-600/50 hover:border-amber-400/80 p-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all active:scale-[0.97] cursor-pointer"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white">
                    ONLINE
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-200/75">
                    {activeOnlineCode ? `Room ${activeOnlineCode}` : '2+ Phones'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode('team')}
                className="min-h-[118px] flex flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#163172]/90 to-[#0C1B44]/95 border border-blue-600/50 hover:border-amber-400/80 p-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all active:scale-[0.97] cursor-pointer"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  <UsersRound className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white">
                    TEAM UP
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-200/75">
                    2v2 Squads
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode('friends')}
                className="min-h-[118px] flex flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#163172]/90 to-[#0C1B44]/95 border border-blue-600/50 hover:border-amber-400/80 p-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all active:scale-[0.97] cursor-pointer"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300 border border-sky-400/30">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white">
                    FRIENDS
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-200/75">
                    Room Code
                  </div>
                </div>
              </button>
            </section>

            {/* 2-Column Mode Grid: COMPUTER, PASS N PLAY */}
            <section className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectMode('computer')}
                className="min-h-[104px] flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#183375]/95 to-[#0D1D48]/95 border border-blue-600/50 hover:border-amber-400/80 px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all active:scale-[0.97] cursor-pointer"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
                    COMPUTER
                  </div>
                  <div className="mt-0.5 text-[11px] text-blue-200/75">
                    Free Play · +50 Win
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode('pass_n_play')}
                className="min-h-[104px] flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#183375]/95 to-[#0D1D48]/95 border border-blue-600/50 hover:border-amber-400/80 px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all active:scale-[0.97] cursor-pointer"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 border border-rose-400/30">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
                    PASS N PLAY
                  </div>
                  <div className="mt-0.5 text-[11px] text-blue-200/75">
                    1 Mobile Offline
                  </div>
                </div>
              </button>
            </section>

            {/* 7-Day Rotating Leaderboard Banner */}
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#163172] via-[#1C3D8D] to-[#0E2257] border border-amber-400/70 hover:border-amber-300 px-4 py-3 text-left shadow-[0_10px_24px_-10px_rgba(250,204,21,0.35),inset_0_1px_0_rgba(255,255,255,0.16)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-400/60 text-amber-300">
                  <Crown className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white truncate">
                    7-DAY LEADERBOARD
                  </div>
                  <div className="text-[11px] font-semibold text-blue-100/80">
                    Coins · Playtime · Wins · Losses
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[9px] font-bold uppercase tracking-wider text-amber-300">
                  Resets In
                </div>
                <div className="font-mono-num text-xs font-black text-amber-200">
                  {cycleCountdown}
                </div>
              </div>
            </button>

            {/* Utility Row: TOURNAMENT, DAILY REWARD, COIN LEDGER, BGM: OFF/ON */}
            <section className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={onOpenTournament}
                className="min-h-[58px] flex flex-col items-center justify-center gap-1 rounded-xl bg-[#0D1D46]/90 border border-blue-800/70 hover:border-amber-400/70 px-1.5 py-2 text-center active:scale-95 transition-all cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-wider text-white">
                  TOURNAMENT
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenDailyReward}
                className={`relative min-h-[58px] flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center active:scale-95 transition-all cursor-pointer ${
                  dailyStatus.canClaim
                    ? 'bg-amber-400/15 border-amber-400/80 text-amber-300 shadow-[0_0_14px_rgba(250,204,21,0.25)]'
                    : 'bg-[#0D1D46]/90 border-blue-800/70 text-white hover:border-amber-400/60'
                }`}
              >
                {dailyStatus.canClaim && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
                <Gift className="w-4 h-4 text-amber-400" />
                <span className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-wider">
                  DAILY REWARD
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenLedger}
                className="min-h-[58px] flex flex-col items-center justify-center gap-1 rounded-xl bg-[#0D1D46]/90 border border-blue-800/70 hover:border-amber-400/70 px-1.5 py-2 text-center active:scale-95 transition-all cursor-pointer"
              >
                <CrunchyCoinIcon size={20} />
                <span className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-wider text-white">
                  COIN LEDGER
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleBgm}
                className={`min-h-[58px] flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center active:scale-95 transition-all cursor-pointer ${
                  bgmEnabled
                    ? 'bg-amber-400/15 border-amber-400/80 text-amber-300'
                    : 'bg-[#0D1D46]/90 border-blue-800/70 text-slate-300 hover:border-blue-600'
                }`}
              >
                <Music className="w-4 h-4" />
                <span className="text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-wider">
                  {bgmEnabled ? 'BGM: ON' : 'BGM: OFF'}
                </span>
              </button>
            </section>
          </>
        )}

        {bottomTab === 'event' && (
          <section className="space-y-3">
            <div className="rounded-2xl border border-amber-400/60 bg-gradient-to-br from-[#0F2A6B] to-[#0A1D4D] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    7-Day Streak Event
                  </div>
                  <h2 className="font-display text-xl font-extrabold uppercase text-white">
                    Daily Royal Chest
                  </h2>
                </div>
                <Sparkles className="w-6 h-6 text-amber-400" />
              </div>
              <p className="text-xs text-blue-100/80">
                Build a 7-day login streak for escalating rewards up to 20K Coins on Day 7.
              </p>
              <button
                type="button"
                onClick={onOpenDailyReward}
                className="w-full min-h-[46px] rounded-xl bg-amber-400 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {dailyStatus.canClaim
                  ? `Claim Day ${dailyStatus.nextDayIndex + 1} (+${formatCompactCoins(dailyStatus.nextReward)} Coins)`
                  : 'View 7-Day Streak Schedule'}
              </button>
            </div>

            <div className="rounded-2xl bg-[#0D1E4B]/90 border border-blue-800/70 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    Knockout Event
                  </div>
                  <h3 className="font-display text-lg font-extrabold uppercase text-white">
                    Royal Arena Cup
                  </h3>
                </div>
                <Trophy className="w-5 h-5 text-amber-400" />
              </div>
              <p className="text-xs text-blue-200/75">
                Enter with 250 Coins, win the 4-player qualifier and 1v1 championship for 1K Coins.
              </p>
              <button
                type="button"
                onClick={onOpenTournament}
                className="w-full min-h-[44px] rounded-xl bg-blue-700/70 hover:bg-blue-600 text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
              >
                Open Tournament Bracket
              </button>
            </div>

            <div className="rounded-2xl bg-[#0D1E4B]/90 border border-amber-400/45 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Resets in {cycleCountdown}
                  </div>
                  <h3 className="font-display text-lg font-extrabold uppercase text-white">
                    7-Day Leaderboard
                  </h3>
                </div>
                <Crown className="w-5 h-5 text-amber-400" />
              </div>
              <p className="text-xs text-blue-200/75">
                Real players only across Coins, Playtime, Wins, and Most Losses. Auto-resets every 7 days.
              </p>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer"
              >
                View Rankings
              </button>
            </div>
          </section>
        )}

        {bottomTab === 'inventory' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                MY INVENTORY
              </h2>
              <button
                type="button"
                onClick={onOpenShop}
                className="min-h-[36px] flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Visit Shop
              </button>
            </div>

            {/* Owned Preset & Custom Icons */}
            <div className="rounded-2xl bg-[#0D1E4B]/90 border border-blue-800/70 p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Avatar Icons
              </div>
              <div className="grid grid-cols-3 gap-2">
                {FREE_DEFAULT_AVATARS.map((av) => {
                  const equipped =
                    profile.avatarType === 'preset' && profile.avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => onEquipPresetIcon(av.id)}
                      className={`min-h-[68px] flex flex-col items-center justify-center gap-1 rounded-xl p-2 border transition-all cursor-pointer ${
                        equipped
                          ? 'bg-blue-900/75 border-amber-400'
                          : 'bg-[#081330]/80 border-blue-800/50 hover:border-blue-500'
                      }`}
                    >
                      <PlayerAvatar avatarId={av.id} avatarType="preset" size={32} />
                      <span className="text-[10px] font-bold uppercase text-white">
                        {equipped ? 'Equipped' : av.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              {unlockedSet.has(CUSTOM_PHOTO_UNLOCK_ID) && profile.customPhotoDataUrl && (
                <button
                  type="button"
                  onClick={onEquipCustomPhoto}
                  className={`w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer ${
                    profile.avatarType === 'custom'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                      : 'bg-slate-800 text-white hover:bg-slate-700'
                  }`}
                >
                  <img
                    src={profile.customPhotoDataUrl}
                    alt="Custom avatar"
                    className="w-6 h-6 rounded-full object-cover"
                  />
                  {profile.avatarType === 'custom'
                    ? 'Custom Photo Equipped'
                    : 'Equip Custom Photo'}
                </button>
              )}
            </div>

            {/* Owned Shop Cosmetics */}
            <div className="space-y-2.5">
              {ownedShopItems.map((item) => {
                const equipped = isShopItemEquipped(item);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      equipped
                        ? 'bg-[#142B66] border-amber-400'
                        : 'bg-[#0D1E4B]/80 border-blue-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br ${item.previewSwatch} border border-white/15`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-bold uppercase text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-blue-200/75 uppercase">
                          {item.category.replace('_', ' ')}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEquipShopItem(item)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold uppercase tracking-wider shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                          : 'bg-blue-700/70 text-white hover:bg-blue-600'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {item.equipSlot === 'frame' ? 'Unequip' : 'Equipped'}
                        </>
                      ) : (
                        'Equip'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {bottomTab === 'social' && (
          <section className="space-y-3">
            <div className="rounded-2xl bg-[#0D1E4B]/90 border border-blue-800/70 p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Join Private Friends Room
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                  placeholder="ROOM CODE"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-slate-950 px-3.5 font-mono-num text-sm font-bold uppercase tracking-[0.2em] text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="button"
                  disabled={quickCode.trim().length < 6}
                  onClick={() => onQuickJoinCode(quickCode.trim())}
                  className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
                >
                  Join
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0D1E4B]/90 border border-blue-800/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-200/80">
                    Account & Cloud Sync
                  </div>
                  <div className="mt-0.5 text-sm font-display font-bold uppercase text-white">
                    {profile.username} · {isCloudUser ? 'Cloud Synced' : profile.isGuest ? 'Guest' : 'Verified'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="min-h-[40px] rounded-xl bg-blue-800/70 hover:bg-blue-700 px-3.5 text-xs font-bold uppercase tracking-wider text-amber-300 cursor-pointer"
                >
                  Manage
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#081330] p-2.5">
                  <div className="text-[10px] uppercase text-blue-200/75">Wins</div>
                  <div className="font-mono-num text-base font-bold text-emerald-400">
                    {profile.wins}
                  </div>
                </div>
                <div className="rounded-xl bg-[#081330] p-2.5">
                  <div className="text-[10px] uppercase text-blue-200/75">Losses</div>
                  <div className="font-mono-num text-base font-bold text-rose-400">
                    {profile.losses}
                  </div>
                </div>
                <div className="rounded-xl bg-[#081330] p-2.5">
                  <div className="text-[10px] uppercase text-blue-200/75">XP</div>
                  <div className="font-mono-num text-base font-bold text-sky-400">
                    {profile.xp}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Fixed Bottom Navigation Bar: HOME, SHOP, EVENT, INVENTORY, SOCIAL */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 h-[68px] bg-[#07112B]/95 backdrop-blur-xl border-t border-blue-800/60">
        <div className="max-w-2xl mx-auto h-full grid grid-cols-5 items-center">
          <button
            type="button"
            onClick={() => setBottomTab('home')}
            className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              bottomTab === 'home' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              HOME
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
          >
            <span className="flex h-9 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-[0_6px_16px_-4px_rgba(250,204,21,0.7)] group-active:scale-95 transition-transform">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-display font-extrabold uppercase tracking-wider text-amber-300">
              SHOP
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('event')}
            className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              bottomTab === 'event' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              EVENT
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('inventory')}
            className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              bottomTab === 'inventory' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Package className="w-5 h-5" />
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              INVENTORY
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBottomTab('social')}
            className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              bottomTab === 'social' ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              SOCIAL
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
