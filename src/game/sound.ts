export type SfxSlot = 'dice' | 'capture' | 'home' | 'step' | 'win' | 'click';

export const DEFAULT_BGM_PATH =
  '/assets/aistudio/LUDO_KING_game_s_BGM_music_extended_06309ad1.mp3';

export const DEFAULT_SFX_PATHS: Record<SfxSlot, string> = {
  dice: '/assets/aistudio/shake-and-roll-dice-soundbible_71e08973.mp3',
  capture: '/assets/aistudio/universfield-video-game-bonus-323603_d5dfb245.mp3',
  home: '/assets/aistudio/freesound_community-game-start-6104_1e95917a.mp3',
  step: '/assets/aistudio/mixkit-arcade-game-jump-coin-216_b4aaa99e.wav',
  win: '/assets/aistudio/mixkit-cheering-crowd-loud-whistle-610_bb1470ac.wav',
  click: '/assets/aistudio/scribblenauts-button-click_f24bae0e.mp3',
};

const STORAGE_KEYS = {
  masterMuted: 'ludo_master_muted_v2',
  sfxMuted: 'ludo_sfx_muted_v2',
  sfxVolume: 'ludo_sfx_vol_v2',
  bgmEnabled: 'ludo_bgm_enabled_v2',
  bgmVolume: 'ludo_bgm_vol_v2',
  bgmUrl: 'ludo_bgm_url_v3',
  customSfxUrls: 'ludo_sfx_urls_v1',
};

export interface AudioSettingsSnapshot {
  masterMuted: boolean;
  sfxMuted: boolean;
  sfxVolume: number;
  bgmEnabled: boolean;
  bgmVolume: number;
  bgmUrl: string;
  screenScope: 'home' | 'game';
  customSfxLabels: Partial<Record<SfxSlot, string>>;
  sfxPaths: Record<SfxSlot, string>;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterMuted = false;
  private sfxMuted = false;
  private sfxVolume = 0.85;

  private bgmEnabled = false;
  private bgmVolume = 0.35;
  private bgmUrl = DEFAULT_BGM_PATH;
  private screenScope: 'home' | 'game' = 'home';

  private bgmAudio: HTMLAudioElement | null = null;
  private bgmObjectUrl: string | null = null;
  private bgmWatchdogTimer: number | null = null;
  private synthLoopTimer: number | null = null;
  private synthStepIndex = 0;

  private sfxSrcs: Record<SfxSlot, string> = { ...DEFAULT_SFX_PATHS };
  private customSfxLabels: Partial<Record<SfxSlot, string>> = {};
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      this.masterMuted = localStorage.getItem(STORAGE_KEYS.masterMuted) === '1';
      this.sfxMuted = localStorage.getItem(STORAGE_KEYS.sfxMuted) === '1';
      this.bgmEnabled = localStorage.getItem(STORAGE_KEYS.bgmEnabled) === '1';

      const sv = Number(localStorage.getItem(STORAGE_KEYS.sfxVolume));
      if (!Number.isNaN(sv) && sv >= 0 && sv <= 1 && localStorage.getItem(STORAGE_KEYS.sfxVolume) !== null) {
        this.sfxVolume = sv;
      }

      const bv = Number(localStorage.getItem(STORAGE_KEYS.bgmVolume));
      if (!Number.isNaN(bv) && bv >= 0 && bv <= 1 && localStorage.getItem(STORAGE_KEYS.bgmVolume) !== null) {
        this.bgmVolume = bv;
      }

      const savedUrl = localStorage.getItem(STORAGE_KEYS.bgmUrl);
      if (savedUrl !== null) {
        this.bgmUrl = savedUrl;
      }

      const savedSfxRaw = localStorage.getItem(STORAGE_KEYS.customSfxUrls);
      if (savedSfxRaw) {
        try {
          const parsed = JSON.parse(savedSfxRaw) as Partial<Record<SfxSlot, string>>;
          (Object.keys(DEFAULT_SFX_PATHS) as SfxSlot[]).forEach((slot) => {
            if (typeof parsed[slot] === 'string' && parsed[slot]!.trim()) {
              this.sfxSrcs[slot] = parsed[slot]!.trim();
              this.customSfxLabels[slot] = parsed[slot]!.trim();
            }
          });
        } catch {
          // ignore malformed saved SFX map
        }
      }

      document.addEventListener('visibilitychange', this.handleVisibilityChange);
      window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public getSnapshot(): AudioSettingsSnapshot {
    return {
      masterMuted: this.masterMuted,
      sfxMuted: this.sfxMuted,
      sfxVolume: this.sfxVolume,
      bgmEnabled: this.bgmEnabled,
      bgmVolume: this.bgmVolume,
      bgmUrl: this.bgmUrl,
      screenScope: this.screenScope,
      customSfxLabels: { ...this.customSfxLabels },
      sfxPaths: { ...this.sfxSrcs },
    };
  }

  public isMuted(): boolean {
    return this.masterMuted || this.sfxMuted;
  }

  private shouldPlayBgmNow(): boolean {
    return (
      this.screenScope === 'home' &&
      this.bgmEnabled &&
      !this.masterMuted &&
      typeof document !== 'undefined' &&
      !document.hidden
    );
  }

  /**
   * Bind BGM strictly to Home/Lobby ('home').
   * Entering 'game' immediately pauses and resets currentTime = 0.
   */
  public setScreenScope(scope: 'home' | 'game'): void {
    if (this.screenScope === scope) {
      if (scope === 'game') this.hardStopBgm();
      return;
    }
    this.screenScope = scope;
    if (scope === 'game') {
      this.hardStopBgm();
    } else {
      this.syncBgmPlayback();
    }
    this.notify();
  }

  private hardStopBgm(): void {
    this.stopWatchdog();
    this.stopSynthLoop();
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      try {
        this.bgmAudio.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata load
      }
    }
  }

  public setMuted(mute: boolean): void {
    this.masterMuted = mute;
    this.sfxMuted = mute;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.masterMuted, mute ? '1' : '0');
      localStorage.setItem(STORAGE_KEYS.sfxMuted, mute ? '1' : '0');
    }
    this.syncBgmPlayback();
    this.notify();
  }

  public setSfxMuted(mute: boolean): void {
    this.sfxMuted = mute;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.sfxMuted, mute ? '1' : '0');
    }
    this.notify();
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, vol));
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.sfxVolume, String(this.sfxVolume));
    }
    this.notify();
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, vol));
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.bgmVolume, String(this.bgmVolume));
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.bgmVolume;
    }
    this.notify();
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.bgmEnabled, enabled ? '1' : '0');
    }
    this.syncBgmPlayback();
    this.notify();
  }

  public toggleBgm(): boolean {
    this.setBgmEnabled(!this.bgmEnabled);
    return this.bgmEnabled;
  }

  public setBgmUrl(url: string): void {
    if (this.bgmObjectUrl) {
      URL.revokeObjectURL(this.bgmObjectUrl);
      this.bgmObjectUrl = null;
    }
    this.bgmUrl = url.trim();
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.bgmUrl, this.bgmUrl);
    }
    this.destroyBgmAudio();
    this.syncBgmPlayback();
    this.notify();
  }

  public resetBgmToDefault(): void {
    this.setBgmUrl(DEFAULT_BGM_PATH);
  }

  public setBgmFile(file: File): void {
    if (this.bgmObjectUrl) {
      URL.revokeObjectURL(this.bgmObjectUrl);
    }
    const objUrl = URL.createObjectURL(file);
    this.bgmObjectUrl = objUrl;
    this.bgmUrl = objUrl;
    this.destroyBgmAudio();
    this.setBgmEnabled(true);
  }

  private persistCustomSfxUrls(): void {
    if (typeof window === 'undefined') return;
    const saved: Partial<Record<SfxSlot, string>> = {};
    (Object.keys(DEFAULT_SFX_PATHS) as SfxSlot[]).forEach((slot) => {
      const current = this.sfxSrcs[slot];
      if (current && current !== DEFAULT_SFX_PATHS[slot] && !current.startsWith('blob:')) {
        saved[slot] = current;
      }
    });
    localStorage.setItem(STORAGE_KEYS.customSfxUrls, JSON.stringify(saved));
  }

  public setCustomSfxUrl(slot: SfxSlot, url: string): void {
    const clean = url.trim();
    if (!clean) {
      this.resetCustomSfx(slot);
      return;
    }
    this.sfxSrcs[slot] = clean;
    this.customSfxLabels[slot] = clean;
    this.persistCustomSfxUrls();
    this.notify();
  }

  public setCustomSfxFile(slot: SfxSlot, file: File): void {
    const objUrl = URL.createObjectURL(file);
    this.sfxSrcs[slot] = objUrl;
    this.customSfxLabels[slot] = file.name;
    this.notify();
  }

  public resetCustomSfx(slot: SfxSlot): void {
    this.sfxSrcs[slot] = DEFAULT_SFX_PATHS[slot];
    delete this.customSfxLabels[slot];
    this.persistCustomSfxUrls();
    this.notify();
  }

  private handleFirstGesture = (): void => {
    const ctx = this.getContext(true);
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (this.shouldPlayBgmNow()) {
      this.syncBgmPlayback();
    }
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      if (this.bgmAudio && !this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
      this.stopSynthLoop();
      return;
    }
    if (this.shouldPlayBgmNow()) {
      this.syncBgmPlayback();
    }
  };

  private destroyBgmAudio(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.src = '';
      this.bgmAudio = null;
    }
  }

  private stopSynthLoop(): void {
    if (this.synthLoopTimer !== null) {
      clearInterval(this.synthLoopTimer);
      this.synthLoopTimer = null;
    }
  }

  private startWatchdog(): void {
    if (this.bgmWatchdogTimer !== null) return;
    this.bgmWatchdogTimer = window.setInterval(() => {
      if (!this.shouldPlayBgmNow()) {
        if (this.bgmAudio && !this.bgmAudio.paused) {
          this.hardStopBgm();
        }
        return;
      }
      if (this.bgmAudio && this.bgmAudio.paused) {
        void this.bgmAudio.play().catch(() => {});
      } else if (!this.bgmUrl && this.synthLoopTimer === null) {
        this.startSynthLoop();
      }
    }, 1200);
  }

  private stopWatchdog(): void {
    if (this.bgmWatchdogTimer !== null) {
      clearInterval(this.bgmWatchdogTimer);
      this.bgmWatchdogTimer = null;
    }
  }

  private startSynthLoop(): void {
    if (this.synthLoopTimer !== null) return;
    const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0];
    const playStep = () => {
      if (!this.shouldPlayBgmNow()) return;
      const ctx = this.getContext(true);
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const freq = notes[this.synthStepIndex % notes.length];
      this.synthStepIndex += 1;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = Math.max(0.004, this.bgmVolume * 0.045);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    };

    playStep();
    this.synthLoopTimer = window.setInterval(playStep, 620);
  }

  private syncBgmPlayback(): void {
    if (typeof window === 'undefined') return;
    if (this.screenScope !== 'home' || !this.bgmEnabled || this.masterMuted) {
      this.hardStopBgm();
      return;
    }

    if (document.hidden) return;

    this.startWatchdog();

    if (this.bgmUrl) {
      this.stopSynthLoop();
      if (!this.bgmAudio || this.bgmAudio.dataset.srcKey !== this.bgmUrl) {
        this.destroyBgmAudio();
        const audio = new Audio(this.bgmUrl);
        audio.dataset.srcKey = this.bgmUrl;
        audio.loop = true;
        audio.volume = this.bgmVolume;
        audio.addEventListener('ended', () => {
          if (this.shouldPlayBgmNow()) {
            audio.currentTime = 0;
            void audio.play().catch(() => {});
          }
        });
        audio.addEventListener('pause', () => {
          if (this.shouldPlayBgmNow()) {
            void audio.play().catch(() => {});
          }
        });
        audio.addEventListener('error', () => {
          // Graceful Web Audio API ambient fallback if file is missing/unavailable
          if (this.shouldPlayBgmNow()) {
            this.destroyBgmAudio();
            this.startSynthLoop();
          }
        });
        this.bgmAudio = audio;
      }
      this.bgmAudio.volume = this.bgmVolume;
      void this.bgmAudio.play().catch(() => {
        // Auto-resumes on first pointer gesture
      });
    } else {
      this.destroyBgmAudio();
      this.startSynthLoop();
    }
  }

  private getContext(allowWhenSfxMuted = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.masterMuted) return null;
    if (!allowWhenSfxMuted && this.sfxMuted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * Cloned HTMLAudio playback so rapid consecutive steps, dice rolls, clicks, or captures overlap cleanly.
   */
  private playClip(
    slot: SfxSlot,
    volumeScale = 1,
    fallback?: () => void,
    maxDurationMs?: number
  ): void {
    if (this.masterMuted || this.sfxMuted || typeof window === 'undefined') return;
    try {
      const clip = new Audio(this.sfxSrcs[slot]);
      clip.volume = Math.min(1, Math.max(0, this.sfxVolume * volumeScale));
      if (fallback) {
        clip.addEventListener('error', fallback, { once: true });
      }
      void clip.play().catch(() => {
        if (fallback) fallback();
      });
      if (maxDurationMs) {
        window.setTimeout(() => {
          clip.pause();
          clip.src = '';
        }, maxDurationMs);
      }
    } catch {
      if (fallback) fallback();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const scaledVol = Math.max(0.002, volume * this.sfxVolume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playFireworkCrackleFallback(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.2, 'triangle', 0.09, idx * 0.08);
    });
    const pops = [180, 260, 420, 310, 520];
    pops.forEach((p, idx) => {
      this.playTone(p, 0.06, 'sawtooth', 0.05, 0.15 + idx * 0.14);
    });
  }

  public playButtonClick(): void {
    this.playClip('click', 0.55, () => {
      this.playTone(620, 0.035, 'triangle', 0.04, 0);
    });
  }

  public playDiceRoll(): void {
    this.playClip('dice', 0.9, () => {
      this.playTone(320, 0.05, 'triangle', 0.06, 0);
      this.playTone(440, 0.05, 'triangle', 0.05, 0.07);
      this.playTone(370, 0.05, 'triangle', 0.05, 0.14);
      this.playTone(510, 0.06, 'triangle', 0.06, 0.21);
    });
  }

  public playDiceLand(value: number): void {
    const base = value === 6 ? 660 : 480;
    this.playTone(base, 0.09, 'sine', 0.08, 0);
    if (value === 6) {
      this.playTone(880, 0.14, 'triangle', 0.08, 0.06);
    }
  }

  public playStep(): void {
    this.playClip('step', 0.65, () => {
      this.playTone(580, 0.05, 'sine', 0.05, 0);
    });
  }

  public playExitYard(): void {
    this.playClip('step', 0.8, () => {
      this.playTone(523.25, 0.09, 'triangle', 0.07, 0);
    });
    this.playTone(659.25, 0.12, 'triangle', 0.07, 0.06);
  }

  public playSafeTile(): void {
    this.playTone(698.46, 0.08, 'sine', 0.06, 0);
    this.playTone(880.0, 0.12, 'sine', 0.06, 0.06);
  }

  public playCapture(): void {
    this.playClip('capture', 0.95, () => {
      this.playTone(440, 0.12, 'square', 0.07, 0);
      this.playTone(660, 0.18, 'triangle', 0.08, 0.07);
    });
  }

  public playHomeGoal(): void {
    this.playClip('home', 0.95, () => {
      this.playTone(523.25, 0.12, 'triangle', 0.08, 0);
      this.playTone(783.99, 0.16, 'triangle', 0.08, 0.09);
    });
  }

  public playThreeSixes(): void {
    this.playTone(300, 0.12, 'sawtooth', 0.06, 0);
    this.playTone(220, 0.22, 'sawtooth', 0.06, 0.11);
  }

  public playVictory(): void {
    this.playWinFireworks();
  }

  public playWinFireworks(): void {
    this.playClip('win', 0.95, () => {
      this.playFireworkCrackleFallback();
    });
  }

  public playReaction(): void {
    this.playTone(740, 0.07, 'sine', 0.05, 0);
    this.playTone(920, 0.09, 'sine', 0.05, 0.05);
  }
}

export const soundEngine = new SoundEngine();
