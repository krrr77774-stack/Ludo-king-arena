import React, { useState } from 'react';
import {
  ArrowRight,
  Cloud,
  Crown,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { UserProfile } from '../game/types.ts';
import {
  loadOrCreateCloudProfile,
  signInWithGooglePopup,
} from '../services/firebaseClient.ts';
import {
  getActiveProfile,
  loginAsAdmin,
  loginWithGoogleOfflineFallback,
  mergeCloudProfileExtras,
  switchToGuest,
} from '../services/profileStorage.ts';

interface AuthGateScreenProps {
  onAuthenticated: (profile: UserProfile, isFirebaseCloud: boolean) => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  onAuthenticated,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const user = await signInWithGooglePopup();
      const cloudProfile = await loadOrCreateCloudProfile(user, getActiveProfile());
      const merged = mergeCloudProfileExtras(cloudProfile);
      onAuthenticated(merged, true);
    } catch {
      const fallback = loginWithGoogleOfflineFallback({
        email: 'player@ludoarena.local',
        username: 'Royal Player',
      });
      onAuthenticated(fallback, false);
    } finally {
      setBusy(false);
    }
  };

  const handleContinueAsGuest = () => {
    setErrorMsg(null);
    const guest = switchToGuest();
    onAuthenticated(guest, false);
  };

  const handleSecretCredentialCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = loginAsAdmin(usernameInput, passwordInput);
    if (!res.ok) {
      setErrorMsg('Invalid login credentials.');
      return;
    }
    setUsernameInput('');
    setPasswordInput('');
    onAuthenticated(res.profile, false);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 bg-[radial-gradient(ellipse_at_top,#173A8F_0%,#0B1739_48%,#050B1C_100%)] text-slate-50">
      <div className="w-full max-w-md space-y-6">
        {/* Royal Brand Crest */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 text-slate-950 shadow-[0_12px_32px_-8px_rgba(250,204,21,0.65)] ring-2 ring-amber-200/70">
            <Crown className="w-8 h-8" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[0.26em] text-amber-300">
            ROYAL ARENA GATE
          </div>
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white">
            LUDO KING ARENA
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/80">
            Play, win, and rule the board
          </p>
        </div>

        {/* Simplified Login Card */}
        <div className="rounded-3xl border border-amber-400/35 bg-[#0D1E4B]/85 backdrop-blur-xl p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs font-medium text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            {/* Primary: Continue with Google */}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleContinue()}
              className="w-full min-h-[52px] flex items-center justify-center gap-2.5 rounded-2xl bg-white text-slate-950 text-xs font-extrabold uppercase tracking-wider shadow-lg hover:bg-slate-100 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-blue-600" />
              {busy ? 'Signing in...' : 'Continue with Google'}
            </button>

            {/* Secondary: Guest Login (Instant play with auto-generated display name & avatar) */}
            <button
              type="button"
              onClick={handleContinueAsGuest}
              className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 text-xs font-extrabold uppercase tracking-wider shadow-[0_8px_22px_-8px_rgba(250,204,21,0.75)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Guest Login
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative py-1 flex items-center justify-center">
            <div className="w-full border-t border-blue-800/70" />
            <span className="px-3 bg-[#0D1E4B] text-[10px] font-bold uppercase tracking-widest text-blue-200/50">
              Sign In
            </span>
            <div className="w-full border-t border-blue-800/70" />
          </div>

          {/* Quiet Credential Sign-In (zero registration, zero email/OTP, zero admin hints) */}
          <form onSubmit={handleSecretCredentialCheck} className="space-y-2.5">
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              aria-label="Username"
              className="w-full min-h-[42px] rounded-xl bg-slate-950/75 border border-blue-900/70 px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/70"
            />
            <div className="flex gap-2">
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                aria-label="Password"
                className="flex-1 min-w-0 min-h-[42px] rounded-xl bg-slate-950/75 border border-blue-900/70 px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/70"
              />
              <button
                type="submit"
                disabled={!usernameInput.trim() || !passwordInput}
                className="min-h-[42px] px-4 rounded-xl bg-[#1A3B8F] border border-blue-500/40 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
              >
                Enter
              </button>
            </div>
          </form>

          <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-blue-200/70">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <span>Only your Display Name & Avatar are visible to other players</span>
          </div>
        </div>
      </div>
    </div>
  );
};
