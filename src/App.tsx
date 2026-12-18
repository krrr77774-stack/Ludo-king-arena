import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  HelpCircle,
  Mic,
  MicOff,
  Radio,
  RotateCw,
  Settings,
  SlidersHorizontal,
  Smile,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen.tsx';
import { CoinLedgerModal } from './components/CoinLedgerModal.tsx';
import { ComputerSetupModal } from './components/ComputerSetupModal.tsx';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './components/CrunchyCoin.tsx';
import { DailyRewardModal } from './components/DailyRewardModal.tsx';
import { Dice3D } from './components/Dice3D.tsx';
import { HomeView } from './components/HomeView.tsx';
import { LeaderboardModal } from './components/LeaderboardModal.tsx';
import { LudoBoard } from './components/LudoBoard.tsx';
import { MailboxModal } from './components/MailboxModal.tsx';
import { MultiplayerSetupModal } from './components/MultiplayerSetupModal.tsx';
import { PassNPlaySetupModal } from './components/PassNPlaySetupModal.tsx';
import { PlayerSeatCard } from './components/PlayerSeatCard.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { ShopModal } from './components/ShopModal.tsx';
import { TournamentModal } from './components/TournamentModal.tsx';
import { VictoryPodiumModal } from './components/VictoryPodiumModal.tsx';
import { PlayerAvatar } from './game/avatars.tsx';
import {
  applyDiceRoll,
  applyTokenMove,
  chooseBotTokenMove,
  COLOR_THEMES,
  createInitialGameState,
  getSeatOrderForCount,
  rollDiceValue,
} from './game/ludoEngine.ts';
import { formatCompactCoins, formatExactCoins } from './game/formatNumber.ts';
import type { ShopItem } from './game/shopCatalog.ts';
import { type AudioSettingsSnapshot, soundEngine } from './game/sound.ts';
import type {
  AppGameMode,
  BotDifficulty,
  LudoGameState,
  MailboxGiftItem,
  MoveResult,
  OnlineRoomSnapshot,
  PlayerColor,
  ReactionPayload,
  UserProfile,
} from './game/types.ts';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  loadOrCreateCloudProfile,
  recordCloudMatchOutcome,
  signOutFirebaseUser,
  updateCloudProfileDetails,
} from './services/firebaseClient.ts';
import {
  applyCoinTransaction,
  claimDailyBonus,
  equipCustomPhoto,
  getActiveProfile,
  getPersistentSessionId,
  grantGiftedCosmetic,
  mergeCloudProfileExtras,
  purchaseOrEquipShopItem,
  recordMatchOutcome,
  selectPresetAvatar,
} from './services/profileStorage.ts';
import {
  recordWeeklyActivity,
  syncLeaderboardProfileMeta,
} from './services/leaderboardService.ts';
import {
  getUnreadMailboxCount,
  markMailboxGiftClaimed,
} from './services/mailboxService.ts';
import { indexPlayerInUidDirectory } from './services/uidDirectoryService.ts';
import {
  type MicMode,
  type VoicePermissionState,
  WebRTCVoiceManager,
} from './services/webrtcVoice.ts';

const QUICK_REACTIONS = [
  { emoji: '🔥', text: 'Nice!' },
  { emoji: '😂', text: 'Haha' },
  { emoji: '👏', text: 'GG' },
  { emoji: '😱', text: 'Whoa!' },
  { emoji: '⚡', text: 'Hurry!' },
  { emoji: '🎯', text: 'Gotcha' },
];

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(() => getActiveProfile());
  const [authGatePassed, setAuthGatePassed] = useState(false);
  const [cloudUid, setCloudUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const sessionId = useMemo(() => getPersistentSessionId(), []);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Local / Active Game State
  const [gameState, setGameState] = useState<LudoGameState>(() =>
    createInitialGameState({
      id: `init_${Date.now()}`,
      mode: 'vs_bot',
      teamMode: false,
      seats: [
        { color: 'red', name: getActiveProfile().username, avatarId: getActiveProfile().avatarId, playerUid: getActiveProfile().playerUid, isBot: false },
        { color: 'green', name: 'Bot Nova', avatarId: 'robot', isBot: true, botDifficulty: 'normal' },
        { color: 'yellow', name: 'Bot Ace', avatarId: 'bolt', isBot: true, botDifficulty: 'normal' },
        { color: 'blue', name: 'Bot Rex', avatarId: 'owl', isBot: true, botDifficulty: 'normal' },
      ],
    })
  );

  // Visual animation state
  const [diceRolling, setDiceRolling] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animatingTokenKey, setAnimatingTokenKey] = useState<string | null>(null);
  const [animatedCoordOverride, setAnimatedCoordOverride] = useState<{ row: number; col: number } | null>(null);
  const [captureBurstSquare, setCaptureBurstSquare] = useState<{ row: number; col: number; key: number } | null>(null);

  // Navigation & UI Preferences & Isolated Mode Modals
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [activeSetupMode, setActiveSetupMode] = useState<AppGameMode | null>(null);
  const [audioSnap, setAudioSnap] = useState<AudioSettingsSnapshot>(() =>
    soundEngine.getSnapshot()
  );
  const [autoMoveSingle, setAutoMoveSingle] = useState(false);
  const [autoRotateBoard, setAutoRotateBoard] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [dailyRewardOpen, setDailyRewardOpen] = useState(false);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [unreadGiftsCount, setUnreadGiftsCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [tournamentStage, setTournamentStage] = useState<1 | 2>(1);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [matchRewards, setMatchRewards] = useState<{ coinsEarned: number; xpEarned: number } | null>(null);

  const muted = audioSnap.masterMuted || audioSnap.sfxMuted;

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setAudioSnap(soundEngine.getSnapshot());
    });
  }, []);

  // Strict Screen-Scoped BGM: AuthGate/Home/Lobby only, immediately stops + resets in Game
  useEffect(() => {
    soundEngine.setScreenScope(authGatePassed && screen === 'game' ? 'game' : 'home');
  }, [authGatePassed, screen]);

  // Global delegated UI click SFX across Home, Bottom Nav, Mode cards, Modals, and Board controls
  useEffect(() => {
    const onGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const btn = target.closest('button, [role="button"], label[for]') as HTMLElement | null;
      if (!btn) return;
      if ((btn as HTMLButtonElement).disabled) return;
      if (btn.dataset.noClickSfx === 'true') return;
      soundEngine.playButtonClick();
    };
    document.addEventListener('click', onGlobalClick, true);
    return () => document.removeEventListener('click', onGlobalClick, true);
  }, []);

  // Reactions map keyed by seat color
  const [seatReactions, setSeatReactions] = useState<Partial<Record<PlayerColor, ReactionPayload>>>({});

  // Online WebSocket & Room State
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);

  // WebRTC Voice Chat State
  const voiceRef = useRef<WebRTCVoiceManager | null>(null);
  const [voicePermission, setVoicePermission] = useState<VoicePermissionState>('idle');
  const [micMuted, setMicMuted] = useState(true);
  const [micMode, setMicMode] = useState<MicMode>('open');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});

  // Guards & Refs
  const animCancelRef = useRef<number>(0);
  const recordedGameIdRef = useRef<string | null>(null);
  const deductedStakeGameIdsRef = useRef<Set<string>>(new Set());
  const matchStartMsRef = useRef<number | null>(null);

  const flushActiveMatchPlaytime = useCallback((resetTimer = false): number => {
    const start = matchStartMsRef.current;
    if (!start) return 0;
    const elapsedSec = Math.max(0, Math.floor((Date.now() - start) / 1000));
    matchStartMsRef.current = resetTimer ? Date.now() : null;
    return elapsedSec;
  }, []);

  const triggerReactionBubble = useCallback((reaction: ReactionPayload) => {
    soundEngine.playReaction();
    setSeatReactions((prev) => ({ ...prev, [reaction.color]: reaction }));
    setTimeout(() => {
      setSeatReactions((prev) => {
        if (prev[reaction.color]?.id !== reaction.id) return prev;
        const copy = { ...prev };
        delete copy[reaction.color];
        return copy;
      });
    }, 2400);
  }, []);

  // Animate a completed move step-by-step then commit final state
  const executeAnimatedMove = useCallback(
    (moveRes: MoveResult, controlColor: PlayerColor, tokenId: number) => {
      const animId = ++animCancelRef.current;
      const tokenKey = `${controlColor}-${tokenId}`;
      const path = moveRes.stepsPath;

      setIsAnimating(true);
      setAnimatingTokenKey(tokenKey);

      let stepIdx = 0;
      const runNextStep = () => {
        if (animCancelRef.current !== animId) return;
        if (stepIdx < path.length) {
          setAnimatedCoordOverride(path[stepIdx]);
          if (stepIdx === 0 && path.length === 1) {
            soundEngine.playExitYard();
          } else {
            soundEngine.playStep();
          }
          stepIdx += 1;
          setTimeout(runNextStep, 110);
          return;
        }

        // Step sequence complete
        setAnimatingTokenKey(null);
        setAnimatedCoordOverride(null);
        setIsAnimating(false);
        setGameState(moveRes.nextState);

        if (moveRes.capturedTokens.length > 0) {
          soundEngine.playCapture();
          setCaptureBurstSquare({
            ...moveRes.capturedTokens[0].square,
            key: Date.now(),
          });
          setTimeout(() => setCaptureBurstSquare(null), 500);
        } else if (moveRes.reachedHome) {
          soundEngine.playHomeGoal();
        } else if (moveRes.landedSafeTile) {
          soundEngine.playSafeTile();
        }

        if (moveRes.gameEnded) {
          soundEngine.playVictory();
        }
      };

      runNextStep();
    },
    []
  );

  // Initialize WebSocket connection with automatic reconnect
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setOnlineError(null);
        if (activeRoomCodeRef.current) {
          const cur = profileRef.current;
          ws.send(
            JSON.stringify({
              type: 'join_room',
              code: activeRoomCodeRef.current,
              sessionId,
              name: cur.username,
              avatarId: cur.avatarId,
              avatarType: cur.avatarType,
              customPhotoDataUrl: cur.customPhotoDataUrl,
              frameId: cur.equippedShopItems?.frame,
              nameGlow: cur.isAdmin ? Boolean(cur.equippedShopItems?.nameGlow) : false,
              vipBadge: cur.isAdmin ? Boolean(cur.equippedShopItems?.vipBadge) : false,
              playerUid: cur.playerUid,
            })
          );
        }
      };

      ws.onmessage = (evt) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(evt.data as string);
        } catch {
          return;
        }

        const type = String(data.type ?? '');
        if (type === 'error') {
          setOnlineError(String(data.message ?? 'Connection error'));
          return;
        }

        if (type === 'kicked') {
          activeRoomCodeRef.current = null;
          setOnlineRoom(null);
          setOnlineError(String(data.message ?? 'Removed from room.'));
          setActiveSetupMode((prev) => prev ?? 'online');
          return;
        }

        if (type === 'room_joined' || type === 'room_state') {
          const room = data.room as OnlineRoomSnapshot;
          activeRoomCodeRef.current = room.code;
          setOnlineRoom(room);
          setOnlineError(null);
          if (room.status === 'playing' && room.gameState) {
            const stake = room.gameState.entryStake ?? 0;
            if (
              stake > 0 &&
              !deductedStakeGameIdsRef.current.has(room.gameState.id) &&
              room.gameState.seats.some((s) => s.sessionId === sessionId)
            ) {
              deductedStakeGameIdsRef.current.add(room.gameState.id);
              const modeLabel = (room.roomKind ?? 'online').toUpperCase();
              const updated = applyCoinTransaction(profileRef.current.id, {
                title: `${modeLabel} Match Stake`,
                amount: -stake,
                type: 'entry',
              });
              setProfile(updated);
            }
            soundEngine.setScreenScope('game');
            setActiveSetupMode(null);
            setScreen('game');
            setGameState(room.gameState);
          } else if (room.status === 'finished' && room.gameState) {
            setGameState(room.gameState);
          }
          return;
        }

        if (type === 'dice_rolled') {
          const room = data.room as OnlineRoomSnapshot;
          const rolledVal = Number(data.value ?? 1);
          const outcome = String(data.outcome ?? '');
          setOnlineRoom(room);
          setDiceRolling(true);
          soundEngine.playDiceRoll();
          setTimeout(() => {
            setDiceRolling(false);
            if (outcome === 'three_sixes') soundEngine.playThreeSixes();
            else soundEngine.playDiceLand(rolledVal);
            if (room.gameState) {
              setGameState(room.gameState);
            }
          }, 420);
          return;
        }

        if (type === 'token_moved') {
          const room = data.room as OnlineRoomSnapshot;
          const moveResult = data.moveResult as MoveResult;
          const tokenId = Number(data.tokenId);
          const controlColor = (data.controlColor as PlayerColor) ?? moveResult.nextState.activeControlColor;
          setOnlineRoom(room);
          if (room.gameState) {
            executeAnimatedMove(moveResult, controlColor, tokenId);
          }
          return;
        }

        if (type === 'reaction') {
          triggerReactionBubble(data.reaction as ReactionPayload);
          return;
        }

        if (type === 'rtc_signal') {
          void voiceRef.current?.handleSignal(
            String(data.fromSessionId ?? ''),
            data.signal
          );
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [sessionId, executeAnimatedMove, triggerReactionBubble]);

  // Initialize & Sync WebRTC Voice Manager when in an Online Room
  useEffect(() => {
    if (!onlineRoom) {
      if (voiceRef.current) {
        voiceRef.current.destroy();
        voiceRef.current = null;
        setVoicePermission('idle');
        setMicMuted(true);
        setVoiceError(null);
        setSpeakingMap({});
      }
      return;
    }

    if (!voiceRef.current) {
      voiceRef.current = new WebRTCVoiceManager({
        mySessionId: sessionId,
        onSignalSend: (targetSessionId, signal) => {
          wsRef.current?.send(
            JSON.stringify({ type: 'rtc_signal', targetSessionId, signal })
          );
        },
        onSpeakingChange: (map) => setSpeakingMap(map),
        onStateChange: (info) => {
          setVoicePermission(info.permission);
          setMicMuted(info.muted);
          setMicMode(info.micMode);
          setVoiceError(info.error ?? null);
          wsRef.current?.send(
            JSON.stringify({
              type: 'voice_status',
              micMuted: info.muted,
              voiceReady: info.permission === 'granted',
            })
          );
        },
      });
    }

    voiceRef.current.syncPeers(
      onlineRoom.members.filter((m) => m.connected).map((m) => m.sessionId)
    );
  }, [onlineRoom, sessionId]);

  const authGatePassedRef = useRef(authGatePassed);
  authGatePassedRef.current = authGatePassed;

  // Firebase Auth Readiness Gate & Cloud Profile Sync (after gate or Guest->Google upgrade)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setCloudUid(null);
        setAuthReady(true);
        return;
      }
      setAuthReady(true);
      if (!authGatePassedRef.current) {
        return;
      }
      setCloudUid(user.uid);
      void loadOrCreateCloudProfile(user, profileRef.current)
        .then((cloudProfile) => {
          const merged = mergeCloudProfileExtras(cloudProfile);
          setProfile(merged);
          indexPlayerInUidDirectory(merged);
        })
        .catch(() => {
          // Non-fatal fallback
        });
    });
    return unsubscribe;
  }, []);

  // Index player in the non-PII UID directory whenever auth gate passes
  useEffect(() => {
    if (!authGatePassed) return;
    indexPlayerInUidDirectory(profileRef.current);
  }, [authGatePassed]);

  const refreshUnreadGifts = useCallback(() => {
    setUnreadGiftsCount(getUnreadMailboxCount(profileRef.current.playerUid));
  }, []);

  useEffect(() => {
    refreshUnreadGifts();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'ludo_mailbox_v1') refreshUnreadGifts();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [profile.playerUid, authGatePassed, refreshUnreadGifts]);

  const handleClaimMailboxGift = useCallback(
    (gift: MailboxGiftItem, equipNow: boolean): { ok: boolean; message: string } => {
      const claimRes = markMailboxGiftClaimed(profile.playerUid, gift.id);
      if (!claimRes.ok) {
        return { ok: false, message: claimRes.error };
      }

      if (gift.type === 'coins' && gift.coinAmount && gift.coinAmount > 0) {
        const updated = applyCoinTransaction(profile.id, {
          title: `Gift from ${gift.senderName}`,
          amount: gift.coinAmount,
          type: 'bonus',
        });
        setProfile(updated);
        recordWeeklyActivity(updated, { coinsEarned: gift.coinAmount });
        indexPlayerInUidDirectory(updated);
        refreshUnreadGifts();
        return {
          ok: true,
          message: `Claimed +${formatCompactCoins(gift.coinAmount)} Coins!`,
        };
      }

      if (gift.type === 'cosmetic' && gift.cosmeticItemId && gift.cosmeticSlot) {
        const res = grantGiftedCosmetic(profile.id, {
          itemId: gift.cosmeticItemId,
          slot: gift.cosmeticSlot,
          equipNow,
        });
        if (!res.ok) {
          return { ok: false, message: res.error };
        }
        setProfile(res.profile);
        syncLeaderboardProfileMeta(res.profile);
        indexPlayerInUidDirectory(res.profile);
        refreshUnreadGifts();
        return {
          ok: true,
          message: equipNow
            ? `${gift.cosmeticName ?? 'Gift'} claimed & equipped!`
            : `${gift.cosmeticName ?? 'Gift'} added to your Inventory!`,
        };
      }

      refreshUnreadGifts();
      return { ok: true, message: 'Gift claimed!' };
    },
    [profile.id, profile.playerUid, refreshUnreadGifts]
  );

  // Start/reset active match playtime timer when entering live gameplay
  useEffect(() => {
    if (screen === 'game' && gameState.phase !== 'GAME_OVER') {
      if (matchStartMsRef.current === null) {
        matchStartMsRef.current = Date.now();
      }
    }
  }, [screen, gameState.id, gameState.phase]);

  // Record XP/Coins rewards & Tournament progression when match finishes
  useEffect(() => {
    if (gameState.phase !== 'GAME_OVER') {
      setMatchRewards(null);
      return;
    }
    if (recordedGameIdRef.current === gameState.id) return;
    recordedGameIdRef.current = gameState.id;

    let mySeat =
      gameState.mode === 'online'
        ? gameState.seats.find((s) => s.sessionId === sessionId)
        : gameState.mode === 'vs_bot'
          ? gameState.seats.find((s) => !s.isBot)
          : gameState.seats[0];

    if (!mySeat) mySeat = gameState.seats[0];
    const rank = mySeat.finishedRank ?? gameState.seats.length;
    const won = gameState.winningTeam
      ? mySeat.team === gameState.winningTeam
      : rank === 1;

    let customPayout = won ? 50 : 0;
    let ledgerLabel = `${gameState.mode.replace('_', ' ').toUpperCase()} ${won ? 'Victory' : 'Match'}`;

    if (gameState.isTournament) {
      if (gameState.tournamentRound === 1) {
        if (won) {
          setTournamentStage(2);
          customPayout = 0;
          ledgerLabel = 'Royal Cup Qualifier Won';
        } else {
          setTournamentStage(1);
          customPayout = 0;
          ledgerLabel = 'Royal Cup Eliminated';
        }
      } else {
        setTournamentStage(1);
        customPayout = won ? 1000 : 100;
        ledgerLabel = won ? 'Royal Arena Cup Champion' : 'Royal Arena Cup Runner-Up';
      }
    } else if (gameState.mode === 'vs_bot') {
      // COMPUTER mode is strictly Free Play Only: +50 Coins on win, 0 deduction on loss
      customPayout = won ? 50 : 0;
      ledgerLabel = won ? 'Bot Practice Win' : 'Bot Practice Loss';
    } else if (gameState.mode === 'online') {
      const stake = gameState.entryStake ?? 0;
      const modeTitle = (gameState.appMode ?? 'online').toUpperCase();
      if (stake > 0) {
        const pot = stake * gameState.seats.length;
        customPayout = won ? pot : 0;
        ledgerLabel = won ? `${modeTitle} Pot Won` : `${modeTitle} Stake Lost`;
      } else {
        customPayout = won ? 100 : 0;
        ledgerLabel = won ? `${modeTitle} Victory Bonus` : `${modeTitle} Match Completed`;
      }
    }

    const elapsedPlaytimeSec = flushActiveMatchPlaytime(false);

    if (authReady && cloudUid) {
      void recordCloudMatchOutcome(cloudUid, profile, {
        mode: gameState.mode,
        rank,
        playerCount: gameState.seats.length,
        won,
      }).then((outcome) => {
        let updated = mergeCloudProfileExtras(outcome.profile);
        if (customPayout > 0) {
          updated = applyCoinTransaction(updated.id, {
            title: ledgerLabel,
            amount: customPayout,
            type: 'reward',
          });
        }
        setProfile(updated);
        recordWeeklyActivity(updated, {
          coinsEarned: customPayout,
          playtimeSec: elapsedPlaytimeSec,
          won,
          lost: !won,
        });
        indexPlayerInUidDirectory(updated);
        setMatchRewards({ coinsEarned: customPayout, xpEarned: outcome.xpEarned });
      });
    } else {
      const outcome = recordMatchOutcome(profile.id, {
        mode: gameState.mode,
        rank,
        playerCount: gameState.seats.length,
        won,
        customPayout,
        label: ledgerLabel,
      });
      setProfile(outcome.profile);
      recordWeeklyActivity(outcome.profile, {
        coinsEarned: outcome.coinsEarned,
        playtimeSec: elapsedPlaytimeSec,
        won,
        lost: !won,
      });
      indexPlayerInUidDirectory(outcome.profile);
      setMatchRewards({ coinsEarned: outcome.coinsEarned, xpEarned: outcome.xpEarned });
    }
  }, [gameState, profile, authReady, cloudUid, sessionId, flushActiveMatchPlaytime]);

  const currentSeat = gameState.seats[gameState.currentTurnIndex];

  const isLocalHumanTurn = useMemo(() => {
    if (!currentSeat) return false;
    if (gameState.mode === 'online') {
      return currentSeat.sessionId === sessionId;
    }
    return !currentSeat.isBot;
  }, [currentSeat, gameState.mode, sessionId]);

  // Local Roll Action
  const handleRollDice = useCallback(() => {
    if (diceRolling || isAnimating || gameState.phase !== 'WAIT_ROLL') return;
    if (!isLocalHumanTurn) return;

    if (gameState.mode === 'online') {
      wsRef.current?.send(JSON.stringify({ type: 'roll_dice' }));
      return;
    }

    setDiceRolling(true);
    soundEngine.playDiceRoll();

    setTimeout(() => {
      const rolled = rollDiceValue();
      const res = applyDiceRoll(gameState, rolled);
      setDiceRolling(false);
      if (res.outcome === 'three_sixes') {
        soundEngine.playThreeSixes();
      } else {
        soundEngine.playDiceLand(rolled);
      }
      setGameState(res.nextState);
    }, 440);
  }, [diceRolling, isAnimating, gameState, isLocalHumanTurn]);

  // Local or Online Token Move Action
  const handleTokenClick = useCallback(
    (tokenId: number) => {
      if (diceRolling || isAnimating || gameState.phase !== 'WAIT_MOVE') return;
      if (!isLocalHumanTurn) return;
      if (!gameState.legalTokenIds.includes(tokenId)) return;

      if (gameState.mode === 'online') {
        wsRef.current?.send(JSON.stringify({ type: 'move_token', tokenId }));
        return;
      }

      const moveRes = applyTokenMove(gameState, tokenId);
      executeAnimatedMove(moveRes, gameState.activeControlColor, tokenId);
    },
    [diceRolling, isAnimating, gameState, isLocalHumanTurn, executeAnimatedMove]
  );

  // Optional Auto-Move Single Legal Option for Human Players
  useEffect(() => {
    if (!autoMoveSingle || gameState.mode === 'online') return;
    if (!isLocalHumanTurn || diceRolling || isAnimating) return;
    if (gameState.phase !== 'WAIT_MOVE') return;
    if (gameState.legalTokenIds.length === 1) {
      const timer = window.setTimeout(() => {
        handleTokenClick(gameState.legalTokenIds[0]);
      }, 260);
      return () => clearTimeout(timer);
    }
  }, [autoMoveSingle, gameState, isLocalHumanTurn, diceRolling, isAnimating, handleTokenClick]);

  // AI Bot Turn Driver (for vs_bot local mode)
  useEffect(() => {
    if (gameState.mode !== 'vs_bot') return;
    if (!currentSeat || !currentSeat.isBot) return;
    if (diceRolling || isAnimating) return;

    if (gameState.phase === 'WAIT_ROLL') {
      const timer = window.setTimeout(() => {
        setDiceRolling(true);
        soundEngine.playDiceRoll();
        setTimeout(() => {
          const rolled = rollDiceValue();
          const res = applyDiceRoll(gameState, rolled);
          setDiceRolling(false);
          if (res.outcome === 'three_sixes') soundEngine.playThreeSixes();
          else soundEngine.playDiceLand(rolled);
          setGameState(res.nextState);
        }, 440);
      }, 520);
      return () => clearTimeout(timer);
    }

    if (gameState.phase === 'WAIT_MOVE') {
      const timer = window.setTimeout(() => {
        const chosenId = chooseBotTokenMove(
          gameState,
          currentSeat.botDifficulty ?? 'normal'
        );
        const moveRes = applyTokenMove(gameState, chosenId);
        executeAnimatedMove(moveRes, gameState.activeControlColor, chosenId);
      }, 480);
      return () => clearTimeout(timer);
    }
  }, [gameState, currentSeat, diceRolling, isAnimating, executeAnimatedMove]);

  // Keyboard Spacebar support for Desktop Roll
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen === 'game' &&
        e.code === 'Space' &&
        activeSetupMode === null &&
        !profileOpen &&
        !rulesOpen &&
        !settingsOpen &&
        !ledgerOpen &&
        !leaderboardOpen &&
        !tournamentOpen
      ) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleRollDice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    handleRollDice,
    activeSetupMode,
    profileOpen,
    rulesOpen,
    settingsOpen,
    ledgerOpen,
    leaderboardOpen,
    tournamentOpen,
  ]);

  // Isolated Launch Match Handlers
  const startPassAndPlay = (config: {
    playerCount: 2 | 3 | 4;
    teamMode: boolean;
    autoRotate: boolean;
    players: Array<{ color: PlayerColor; name: string; avatarId: string }>;
  }) => {
    soundEngine.setScreenScope('game');
    animCancelRef.current += 1;
    setIsAnimating(false);
    setAnimatingTokenKey(null);
    setAnimatedCoordOverride(null);
    setDiceRolling(false);
    setAutoRotateBoard(config.autoRotate);
    if (onlineRoom) {
      wsRef.current?.send(JSON.stringify({ type: 'leave_room' }));
      activeRoomCodeRef.current = null;
      setOnlineRoom(null);
    }
    const baseState = createInitialGameState({
      id: `pp_${Date.now()}`,
      mode: 'pass_play',
      teamMode: config.teamMode,
      seats: config.players.map((p, idx) => ({
        color: p.color,
        name: p.name,
        avatarId: p.avatarId,
        avatarType: idx === 0 && p.avatarId === profile.avatarId ? profile.avatarType : 'preset',
        customPhotoDataUrl:
          idx === 0 && p.avatarId === profile.avatarId ? profile.customPhotoDataUrl : undefined,
        frameId:
          idx === 0 && p.avatarId === profile.avatarId
            ? profile.equippedShopItems?.frame
            : undefined,
        nameGlow:
          idx === 0 && p.avatarId === profile.avatarId && profile.isAdmin
            ? Boolean(profile.equippedShopItems?.nameGlow)
            : false,
        vipBadge:
          idx === 0 && p.avatarId === profile.avatarId && profile.isAdmin
            ? Boolean(profile.equippedShopItems?.vipBadge)
            : false,
        playerUid: idx === 0 && p.avatarId === profile.avatarId ? profile.playerUid : undefined,
        isBot: false,
      })),
    });
    setGameState({
      ...baseState,
      appMode: 'pass_n_play',
    });
    setActiveSetupMode(null);
    setScreen('game');
  };

  const startVsBot = (config: {
    playerCount: 2 | 3 | 4;
    coopHumans: boolean;
    teamMode: boolean;
    difficulty: BotDifficulty;
    humanColor: PlayerColor;
  }) => {
    soundEngine.setScreenScope('game');
    animCancelRef.current += 1;
    setIsAnimating(false);
    setAnimatingTokenKey(null);
    setAnimatedCoordOverride(null);
    setDiceRolling(false);
    setAutoRotateBoard(false);
    if (onlineRoom) {
      wsRef.current?.send(JSON.stringify({ type: 'leave_room' }));
      activeRoomCodeRef.current = null;
      setOnlineRoom(null);
    }
    const order = getSeatOrderForCount(config.playerCount);
    const botNames = ['Bot Nova', 'Bot Ace', 'Bot Rex', 'Bot Zara'];
    const botAvatars = ['robot', 'bolt', 'owl', 'tiger'];

    const nextState = createInitialGameState({
      id: `bot_${Date.now()}`,
      mode: 'vs_bot',
      teamMode: config.teamMode,
      seats: order.map((color, idx) => {
        if (config.coopHumans) {
          if (color === 'red') {
            return {
              color,
              name: profile.username,
              avatarId: profile.avatarId,
              avatarType: profile.avatarType,
              customPhotoDataUrl: profile.customPhotoDataUrl,
              frameId: profile.equippedShopItems?.frame,
              nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
              vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
              playerUid: profile.playerUid,
              isBot: false,
            };
          }
          if (color === 'yellow') {
            return {
              color,
              name: 'Partner P2',
              avatarId: 'emerald',
              isBot: false,
            };
          }
          return {
            color,
            name: botNames[idx],
            avatarId: botAvatars[idx],
            isBot: true,
            botDifficulty: config.difficulty,
          };
        }

        const isHuman = color === config.humanColor;
        return {
          color,
          name: isHuman ? profile.username : botNames[idx],
          avatarId: isHuman ? profile.avatarId : botAvatars[idx],
          avatarType: isHuman ? profile.avatarType : 'preset',
          customPhotoDataUrl: isHuman ? profile.customPhotoDataUrl : undefined,
          frameId: isHuman ? profile.equippedShopItems?.frame : undefined,
          nameGlow: isHuman && profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
          vipBadge: isHuman && profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
          playerUid: isHuman ? profile.playerUid : undefined,
          isBot: !isHuman,
          botDifficulty: isHuman ? undefined : config.difficulty,
        };
      }),
    });

    setGameState({
      ...nextState,
      appMode: 'computer',
      entryStake: 0,
    });
    setActiveSetupMode(null);
    setScreen('game');
  };

  const startTournamentMatch = (round: 1 | 2, entryFee: number) => {
    if (entryFee > 0 && !profile.isAdmin) {
      if (profile.coins < entryFee) return;
      const updated = applyCoinTransaction(profile.id, {
        title: 'Royal Arena Cup Entry',
        amount: -entryFee,
        type: 'entry',
      });
      setProfile(updated);
    }

    soundEngine.setScreenScope('game');
    animCancelRef.current += 1;
    setIsAnimating(false);
    setAnimatingTokenKey(null);
    setAnimatedCoordOverride(null);
    setDiceRolling(false);
    setAutoRotateBoard(false);
    if (onlineRoom) {
      wsRef.current?.send(JSON.stringify({ type: 'leave_room' }));
      activeRoomCodeRef.current = null;
      setOnlineRoom(null);
    }

    const humanSeat = {
      color: 'red' as PlayerColor,
      name: profile.username,
      avatarId: profile.avatarId,
      avatarType: profile.avatarType,
      customPhotoDataUrl: profile.customPhotoDataUrl,
      frameId: profile.equippedShopItems?.frame,
      nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
      vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
      playerUid: profile.playerUid,
      isBot: false,
    };

    const seats =
      round === 1
        ? [
            humanSeat,
            { color: 'green' as PlayerColor, name: 'Bot Nova', avatarId: 'robot', isBot: true, botDifficulty: 'normal' as BotDifficulty },
            { color: 'yellow' as PlayerColor, name: 'Bot Ace', avatarId: 'bolt', isBot: true, botDifficulty: 'normal' as BotDifficulty },
            { color: 'blue' as PlayerColor, name: 'Bot Rex', avatarId: 'owl', isBot: true, botDifficulty: 'normal' as BotDifficulty },
          ]
        : [
            humanSeat,
            { color: 'yellow' as PlayerColor, name: 'Champion Bot', avatarId: 'tiger', isBot: true, botDifficulty: 'normal' as BotDifficulty },
          ];

    const nextState = createInitialGameState({
      id: `tour_${round}_${Date.now()}`,
      mode: 'vs_bot',
      teamMode: false,
      seats,
    });

    setGameState({
      ...nextState,
      appMode: 'computer',
      entryStake: entryFee,
      isTournament: true,
      tournamentRound: round,
    });
    setTournamentOpen(false);
    setActiveSetupMode(null);
    setScreen('game');
  };

  const handlePlayAgain = () => {
    if (gameState.isTournament) {
      if (gameState.tournamentRound === 1 && tournamentStage === 2) {
        startTournamentMatch(2, 0);
      } else {
        setTournamentOpen(true);
      }
      return;
    }
    if (gameState.mode === 'online') {
      const stake = gameState.entryStake ?? 0;
      if (stake > 0 && !profile.isAdmin && profile.coins < stake) {
        setActiveSetupMode(onlineRoom?.roomKind ?? 'online');
        return;
      }
      wsRef.current?.send(JSON.stringify({ type: 'rematch' }));
      return;
    }

    animCancelRef.current += 1;
    setIsAnimating(false);
    setAnimatingTokenKey(null);
    setAnimatedCoordOverride(null);
    setDiceRolling(false);
    const nextState = createInitialGameState({
      id: `${gameState.mode}_${Date.now()}`,
      mode: gameState.mode,
      teamMode: gameState.teamMode,
      seats: gameState.seats.map((s) => ({
        color: s.color,
        name: s.name,
        avatarId: s.avatarId,
        avatarType: s.avatarType,
        customPhotoDataUrl: s.customPhotoDataUrl,
        frameId: s.frameId,
        nameGlow: s.nameGlow,
        vipBadge: s.vipBadge,
        playerUid: s.playerUid,
        isBot: s.isBot,
        botDifficulty: s.botDifficulty,
      })),
    });
    setGameState({
      ...nextState,
      appMode: gameState.appMode,
      entryStake: 0,
    });
  };

  const handleSendReaction = (emoji: string, text: string) => {
    setReactionsOpen(false);
    if (gameState.mode === 'online') {
      wsRef.current?.send(JSON.stringify({ type: 'send_reaction', emoji, text }));
    } else {
      const targetColor = currentSeat?.color ?? 'red';
      triggerReactionBubble({
        id: `rx_${Date.now()}`,
        color: targetColor,
        senderName: currentSeat?.name ?? 'Player',
        emoji,
        text,
        timestamp: Date.now(),
      });
    }
  };

  const handleToggleMic = async () => {
    const vm = voiceRef.current;
    if (!vm) return;
    if (voicePermission === 'idle') {
      await vm.enableMic();
      return;
    }
    if (voicePermission === 'granted') {
      vm.setMuted(!micMuted);
    }
  };

  const toggleSound = () => {
    soundEngine.setMuted(!muted);
  };

  const handleClaimDailyBonus = () => {
    const res = claimDailyBonus(profile.id);
    if (res.ok) {
      setProfile(res.profile);
      recordWeeklyActivity(res.profile, { coinsEarned: res.rewardAmount });
    }
    return {
      ok: res.ok,
      rewardAmount: res.rewardAmount,
      dayNumber: res.dayNumber,
    };
  };

  const handleEquipShopItem = (item: ShopItem) => {
    const res = purchaseOrEquipShopItem(profile.id, item);
    if (res.ok) {
      setProfile(res.profile);
      syncLeaderboardProfileMeta(res.profile);
      indexPlayerInUidDirectory(res.profile);
    }
  };

  const handleEquipPresetIcon = (avatarId: string) => {
    const next = selectPresetAvatar(profile.id, avatarId);
    setProfile(next);
    syncLeaderboardProfileMeta(next);
    indexPlayerInUidDirectory(next);
    if (cloudUid) {
      void updateCloudProfileDetails(cloudUid, {
        username: next.username,
        avatarId,
      }).catch(() => {});
    }
  };

  const handleEquipCustomPhoto = () => {
    if (profile.customPhotoDataUrl) {
      setProfile(equipCustomPhoto(profile.id, profile.customPhotoDataUrl));
    }
  };

  const handleQuickJoinCode = (code: string) => {
    setActiveSetupMode('friends');
    wsRef.current?.send(
      JSON.stringify({
        type: 'join_room',
        code,
        sessionId,
        name: profile.username,
        avatarId: profile.avatarId,
        avatarType: profile.avatarType,
        customPhotoDataUrl: profile.customPhotoDataUrl,
        frameId: profile.equippedShopItems?.frame,
        nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
        vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
        playerUid: profile.playerUid,
      })
    );
  };

  const handleReturnHome = useCallback(() => {
    if (gameState.phase !== 'GAME_OVER') {
      const elapsed = flushActiveMatchPlaytime(false);
      if (elapsed >= 5) {
        recordWeeklyActivity(profileRef.current, { playtimeSec: elapsed });
      }
    }
    setScreen('home');
  }, [gameState.phase, flushActiveMatchPlaytime]);

  const handleExitApp = async () => {
    if (screen === 'game' && gameState.phase !== 'GAME_OVER') {
      const elapsed = flushActiveMatchPlaytime(false);
      if (elapsed >= 5) {
        recordWeeklyActivity(profileRef.current, { playtimeSec: elapsed });
      }
    }
    if (onlineRoom) {
      wsRef.current?.send(JSON.stringify({ type: 'leave_room' }));
      activeRoomCodeRef.current = null;
      setOnlineRoom(null);
    }
    if (cloudUid) {
      await signOutFirebaseUser().catch(() => {});
      setCloudUid(null);
    }
    setProfileOpen(false);
    setShopOpen(false);
    setDailyRewardOpen(false);
    setLeaderboardOpen(false);
    setActiveSetupMode(null);
    setScreen('home');
    setAuthGatePassed(false);
  };

  // Map seats by corner for crisp 4-corner alignment around the board
  const seatByColor = useMemo(() => {
    const map: Partial<Record<PlayerColor, typeof gameState.seats[number]>> = {};
    for (const s of gameState.seats) map[s.color] = s;
    return map;
  }, [gameState.seats]);

  const memberByColor = useMemo(() => {
    const map: Partial<Record<PlayerColor, NonNullable<typeof onlineRoom>['members'][number]>> = {};
    if (onlineRoom) {
      for (const m of onlineRoom.members) map[m.seatColor] = m;
    }
    return map;
  }, [onlineRoom]);

  const renderCornerSeat = (color: PlayerColor, align: 'left' | 'right') => {
    const seat = seatByColor[color];
    if (!seat) {
      return <div className="h-[54px] rounded-xl bg-slate-900/30" />;
    }
    const member = memberByColor[color];
    const isSpeaking = member ? Boolean(speakingMap[member.sessionId]) : false;

    return (
      <PlayerSeatCard
        seat={seat}
        tokens={gameState.tokens[color]}
        isActiveTurn={currentSeat?.color === color && gameState.phase !== 'GAME_OVER'}
        isSpeaking={isSpeaking}
        micMuted={member?.micMuted ?? true}
        showVoiceStatus={gameState.mode === 'online' && !seat.isBot}
        reaction={seatReactions[color]}
        align={align}
      />
    );
  };

  const activeTheme = currentSeat ? COLOR_THEMES[currentSeat.color] : COLOR_THEMES.red;
  const canRollNow =
    gameState.phase === 'WAIT_ROLL' && isLocalHumanTurn && !diceRolling && !isAnimating;

  const isOnlineHost = onlineRoom?.hostSessionId === sessionId;

  const boardRotationDeg = useMemo(() => {
    if (gameState.mode !== 'pass_play' || !autoRotateBoard || !currentSeat) return 0;
    const angles: Record<PlayerColor, number> = {
      blue: 0,
      red: -90,
      green: 180,
      yellow: 90,
    };
    return angles[currentSeat.color];
  }, [gameState.mode, autoRotateBoard, currentSeat]);

  // Isolated Mode Controller Handlers
  const handleOpenOnlineMode = () => {
    if (onlineRoom?.roomKind === 'online' && onlineRoom.status === 'playing') {
      soundEngine.setScreenScope('game');
      setScreen('game');
      return;
    }
    setActiveSetupMode('online');
  };

  const handleOpenTeamMode = () => {
    if (onlineRoom?.roomKind === 'team' && onlineRoom.status === 'playing') {
      soundEngine.setScreenScope('game');
      setScreen('game');
      return;
    }
    setActiveSetupMode('team');
  };

  const handleOpenFriendsMode = () => {
    if (onlineRoom?.roomKind === 'friends' && onlineRoom.status === 'playing') {
      soundEngine.setScreenScope('game');
      setScreen('game');
      return;
    }
    setActiveSetupMode('friends');
  };

  const handleOpenComputerMode = () => {
    setActiveSetupMode('computer');
  };

  const handleOpenPassNPlayMode = () => {
    setActiveSetupMode('pass_n_play');
  };

  const handleSelectMode = (mode: AppGameMode) => {
    if (mode === 'online') handleOpenOnlineMode();
    else if (mode === 'team') handleOpenTeamMode();
    else if (mode === 'friends') handleOpenFriendsMode();
    else if (mode === 'computer') handleOpenComputerMode();
    else handleOpenPassNPlayMode();
  };

  const currentAppMode: AppGameMode =
    gameState.appMode ??
    (gameState.mode === 'pass_play'
      ? 'pass_n_play'
      : gameState.mode === 'vs_bot'
        ? 'computer'
        : onlineRoom?.roomKind ?? 'online');

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-950 text-slate-50">
      {!authGatePassed ? (
        <AuthGateScreen
          onAuthenticated={(authenticatedProfile, isFirebaseCloud) => {
            setProfile(authenticatedProfile);
            setCloudUid(isFirebaseCloud ? authenticatedProfile.id : null);
            indexPlayerInUidDirectory(authenticatedProfile);
            setAuthGatePassed(true);
            setScreen('home');
          }}
        />
      ) : screen === 'home' ? (
        <HomeView
          profile={profile}
          isCloudUser={Boolean(cloudUid)}
          bgmEnabled={audioSnap.bgmEnabled}
          onToggleBgm={() => soundEngine.toggleBgm()}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenMailbox={() => {
            refreshUnreadGifts();
            setMailboxOpen(true);
          }}
          unreadGiftsCount={unreadGiftsCount}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenShop={() => setShopOpen(true)}
          onOpenDailyReward={() => setDailyRewardOpen(true)}
          onOpenLedger={() => setLedgerOpen(true)}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenTournament={() => setTournamentOpen(true)}
          onExitApp={() => void handleExitApp()}
          onSelectMode={handleSelectMode}
          onEquipShopItem={handleEquipShopItem}
          onEquipPresetIcon={handleEquipPresetIcon}
          onEquipCustomPhoto={handleEquipCustomPhoto}
          onQuickJoinCode={handleQuickJoinCode}
          activeOnlineCode={onlineRoom?.code ?? null}
        />
      ) : (
        <>
          {/* Compact Sticky Mobile-First Top Bar (<= 52px) */}
          <header className="sticky top-0 z-30 h-[52px] flex items-center justify-between gap-2 px-3 sm:px-6 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleReturnHome}
                aria-label="Back to home"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap truncate">
                Ludo Arena
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveSetupMode(currentAppMode)}
                className="min-h-[38px] flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span>Setup</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open audio settings"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                aria-label="Game rules"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="Open player profile"
                className="min-h-[38px] flex items-center gap-2 rounded-lg pl-1.5 pr-2.5 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <PlayerAvatar
                  avatarId={profile.avatarId}
                  avatarType={profile.avatarType}
                  customPhotoDataUrl={profile.customPhotoDataUrl}
                  frameId={profile.equippedShopItems?.frame}
                  size={28}
                />
                <span className="hidden sm:inline-flex items-center gap-1.5" title={profile.isAdmin ? 'Unlimited Coins' : `${formatExactCoins(profile.coins)} Coins`}>
                  <CrunchyCoinIcon size={20} />
                  <span className={`${profile.isAdmin ? 'text-base leading-none' : 'text-sm'} ${CRUNCHY_COIN_TEXT_CLASS}`}>
                    {profile.isAdmin ? '∞' : formatCompactCoins(profile.coins)}
                  </span>
                </span>
              </button>
            </div>
          </header>

          {/* Main Responsive Arena */}
          <main className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-3 lg:gap-8 px-2.5 sm:px-6 py-2 max-w-6xl w-full mx-auto">
            {/* Left / Center Board Column */}
            <div className="w-full max-w-[540px] flex flex-col gap-2">
              {/* Top Seats: Red (Top-Left) & Green (Top-Right) */}
              <div className="grid grid-cols-2 gap-2">
                {renderCornerSeat('red', 'left')}
                {renderCornerSeat('green', 'right')}
              </div>

              {/* Tactile 15x15 Ludo Board */}
              <LudoBoard
                gameState={gameState}
                canInteract={isLocalHumanTurn && !diceRolling && !isAnimating}
                animatingTokenKey={animatingTokenKey}
                animatedCoordOverride={animatedCoordOverride}
                captureBurstSquare={captureBurstSquare}
                boardRotationDeg={boardRotationDeg}
                boardTheme={
                  profile.equippedShopItems?.boardTheme ??
                  profile.activeBoardTheme ??
                  'classic'
                }
                onTokenClick={handleTokenClick}
              />

          {/* Bottom Seats: Blue (Bottom-Left) & Yellow (Bottom-Right) */}
          <div className="grid grid-cols-2 gap-2">
            {renderCornerSeat('blue', 'left')}
            {renderCornerSeat('yellow', 'right')}
          </div>
        </div>

        {/* Thumb-Zone Controls & Desktop Side Panel */}
        <div className="w-full max-w-[540px] lg:w-[340px] flex flex-col gap-3">
          {/* Crisp Status & Mode Readout */}
          <div className="flex items-center justify-between px-1 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeTheme.primary }}
              />
              <span className="truncate font-medium text-slate-300">
                {gameState.lastEvent?.message ??
                  `${currentSeat?.name}'s turn · Roll the dice`}
              </span>
            </div>
            <span className="shrink-0 font-mono-num text-slate-500 ml-2">
              {gameState.mode === 'online' && onlineRoom
                ? `${(onlineRoom.roomKind ?? 'online').toUpperCase()} · ${onlineRoom.code}`
                : gameState.mode === 'pass_play'
                  ? 'PASS N PLAY'
                  : gameState.isTournament
                    ? 'ROYAL CUP'
                    : 'COMPUTER'}
            </span>
          </div>

          {/* Primary Thumb Dock: 3D Dice + Reactions + Voice */}
          <div className="relative flex items-center justify-between gap-2.5 rounded-2xl bg-slate-900/90 border border-slate-800/80 p-2.5">
            <Dice3D
              value={gameState.diceValue}
              rolling={diceRolling}
              canRoll={canRollNow}
              activeColor={currentSeat?.color ?? 'red'}
              diceSkin={profile.equippedShopItems?.diceSkin ?? 'dice_royal'}
              onRoll={handleRollDice}
              label={
                gameState.phase === 'WAIT_MOVE'
                  ? isLocalHumanTurn
                    ? 'Pick Token'
                    : 'Moving...'
                  : isLocalHumanTurn
                    ? 'Tap to Roll'
                    : 'Bot Thinking'
              }
            />

            <div className="flex items-center gap-1.5">
              {/* Auto-Rotate Board toggle in Pass & Play */}
              {gameState.mode === 'pass_play' && (
                <button
                  type="button"
                  onClick={() => setAutoRotateBoard((v) => !v)}
                  title="Auto-rotate board toward active player"
                  className={`min-w-[44px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                    autoRotateBoard
                      ? 'bg-sky-400/20 text-sky-300 ring-1 ring-sky-400/60'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <RotateCw className="w-4 h-4 mb-0.5" />
                  Rotate
                </button>
              )}

              {/* Auto-move single token toggle */}
              {gameState.mode !== 'online' && (
                <button
                  type="button"
                  onClick={() => setAutoMoveSingle((v) => !v)}
                  title="Auto-move when only 1 token is legal"
                  className={`min-w-[44px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                    autoMoveSingle
                      ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/60'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Zap className="w-4 h-4 mb-0.5" />
                  Auto
                </button>
              )}

              {/* Voice Chat Controls (Online Mode) */}
              {gameState.mode === 'online' && (
                <>
                  {micMode === 'ptt' && voicePermission === 'granted' ? (
                    <button
                      type="button"
                      onPointerDown={() => voiceRef.current?.setPushToTalkActive(true)}
                      onPointerUp={() => voiceRef.current?.setPushToTalkActive(false)}
                      onPointerLeave={() => voiceRef.current?.setPushToTalkActive(false)}
                      className={`min-w-[54px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 text-[10px] font-bold transition-colors cursor-pointer select-none ${
                        !micMuted
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Radio className="w-4 h-4 mb-0.5" />
                      Hold
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleToggleMic()}
                      title={voiceError || 'Toggle Microphone'}
                      className={`min-w-[46px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                        voicePermission === 'denied' || voicePermission === 'unsupported'
                          ? 'bg-slate-800/60 text-slate-500'
                          : !micMuted && voicePermission === 'granted'
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {!micMuted && voicePermission === 'granted' ? (
                        <Mic className="w-4 h-4 mb-0.5" />
                      ) : (
                        <MicOff className="w-4 h-4 mb-0.5" />
                      )}
                      {voicePermission === 'denied'
                        ? 'Blocked'
                        : voicePermission === 'idle'
                          ? 'Join Mic'
                          : micMuted
                            ? 'Muted'
                            : 'Live'}
                    </button>
                  )}

                  {voicePermission === 'granted' && (
                    <button
                      type="button"
                      onClick={() =>
                        voiceRef.current?.setMicMode(micMode === 'open' ? 'ptt' : 'open')
                      }
                      className="min-w-[44px] min-h-[48px] flex flex-col items-center justify-center rounded-xl bg-slate-800 px-2 text-[10px] font-semibold text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      <span className="font-mono-num uppercase">
                        {micMode === 'open' ? 'Open' : 'PTT'}
                      </span>
                      <span className="text-[9px] text-slate-400">Mode</span>
                    </button>
                  )}
                </>
              )}

              {/* Quick Reactions Picker Toggle */}
              <button
                type="button"
                onClick={() => setReactionsOpen((v) => !v)}
                aria-label="Send quick reaction"
                className={`min-w-[46px] min-h-[48px] flex flex-col items-center justify-center rounded-xl px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                  reactionsOpen
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Smile className="w-4 h-4 mb-0.5" />
                React
              </button>
            </div>

            {/* Popover Reaction Strip */}
            {reactionsOpen && (
              <div className="absolute -top-14 right-0 z-30 flex items-center gap-1 rounded-2xl bg-slate-800 border border-slate-700 p-1.5 shadow-xl">
                {QUICK_REACTIONS.map((rx) => (
                  <button
                    key={rx.text}
                    type="button"
                    onClick={() => handleSendReaction(rx.emoji, rx.text)}
                    className="min-h-[38px] flex items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <span>{rx.emoji}</span>
                    <span className="hidden sm:inline">{rx.text}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {voiceError && (
            <p className="text-[11px] text-amber-300/90 px-1">{voiceError}</p>
          )}

          {/* Desktop Auxiliary Quick Panel */}
          <div className="hidden lg:flex flex-col gap-3 rounded-2xl bg-slate-900/60 border border-slate-800/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Match Info
              </span>
              <span className="font-mono-num text-xs text-slate-400">
                Turn {gameState.turnNumber}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-950/60 p-2.5">
                <div className="text-slate-400">Active Color</div>
                <div
                  className="mt-0.5 font-display font-bold uppercase"
                  style={{ color: activeTheme.ring }}
                >
                  {activeTheme.label}
                </div>
              </div>
              <div className="rounded-xl bg-slate-950/60 p-2.5">
                <div className="text-slate-400">Consecutive 6s</div>
                <div className="mt-0.5 font-mono-num font-bold text-white">
                  {gameState.consecutiveSixes} / 3
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handlePlayAgain}
                className="flex-1 min-h-[40px] rounded-xl bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={handleReturnHome}
                className="flex-1 min-h-[40px] rounded-xl bg-amber-400 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Home Arena
              </button>
            </div>
          </div>
        </div>
      </main>
        </>
      )}

      {/* Strictly Isolated Mode Setup Modals */}
      <ComputerSetupModal
        isOpen={activeSetupMode === 'computer'}
        onClose={() => setActiveSetupMode(null)}
        onStartComputerMatch={startVsBot}
      />

      <PassNPlaySetupModal
        isOpen={activeSetupMode === 'pass_n_play'}
        onClose={() => setActiveSetupMode(null)}
        profile={profile}
        onStartPassNPlay={startPassAndPlay}
      />

      <MultiplayerSetupModal
        isOpen={
          activeSetupMode === 'online' ||
          activeSetupMode === 'team' ||
          activeSetupMode === 'friends'
        }
        mode={
          activeSetupMode === 'team'
            ? 'team'
            : activeSetupMode === 'friends'
              ? 'friends'
              : 'online'
        }
        onClose={() => setActiveSetupMode(null)}
        profileCoins={profile.coins}
        isAdmin={Boolean(profile.isAdmin)}
        onlineRoom={onlineRoom}
        mySessionId={sessionId}
        onlineError={onlineError}
        wsConnected={wsConnected}
        onFindPublicMatch={(cfg) => {
          wsRef.current?.send(
            JSON.stringify({
              type: 'find_match',
              sessionId,
              name: profile.username,
              avatarId: profile.avatarId,
              avatarType: profile.avatarType,
              customPhotoDataUrl: profile.customPhotoDataUrl,
              frameId: profile.equippedShopItems?.frame,
              nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
              vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
              playerUid: profile.playerUid,
              ...cfg,
            })
          );
        }}
        onCreateRoom={(cfg) => {
          wsRef.current?.send(
            JSON.stringify({
              type: 'create_room',
              sessionId,
              name: profile.username,
              avatarId: profile.avatarId,
              avatarType: profile.avatarType,
              customPhotoDataUrl: profile.customPhotoDataUrl,
              frameId: profile.equippedShopItems?.frame,
              nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
              vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
              playerUid: profile.playerUid,
              ...cfg,
            })
          );
        }}
        onJoinRoom={(code, expectedKind) => {
          wsRef.current?.send(
            JSON.stringify({
              type: 'join_room',
              code,
              roomKind: expectedKind,
              sessionId,
              name: profile.username,
              avatarId: profile.avatarId,
              avatarType: profile.avatarType,
              customPhotoDataUrl: profile.customPhotoDataUrl,
              frameId: profile.equippedShopItems?.frame,
              nameGlow: profile.isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
              vipBadge: profile.isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
              playerUid: profile.playerUid,
            })
          );
        }}
        onLeaveRoom={() => {
          wsRef.current?.send(JSON.stringify({ type: 'leave_room' }));
          activeRoomCodeRef.current = null;
          setOnlineRoom(null);
        }}
        onUpdateRoomSettings={(settings) => {
          wsRef.current?.send(
            JSON.stringify({ type: 'update_room_settings', ...settings })
          );
        }}
        onSelectColor={(color) => {
          wsRef.current?.send(
            JSON.stringify({ type: 'select_color', color })
          );
        }}
        onToggleReady={() => {
          wsRef.current?.send(JSON.stringify({ type: 'toggle_ready' }));
        }}
        onKickMember={(targetSessionId) => {
          wsRef.current?.send(
            JSON.stringify({ type: 'kick_member', targetSessionId })
          );
        }}
        onStartGame={() => {
          wsRef.current?.send(JSON.stringify({ type: 'start_game' }));
        }}
      />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        isCloudUser={Boolean(cloudUid)}
        onProfileChange={(next) => {
          setProfile(next);
          syncLeaderboardProfileMeta(next);
          indexPlayerInUidDirectory(next);
        }}
        onOpenShopIcons={() => {
          setProfileOpen(false);
          setShopOpen(true);
        }}
        onLogout={() => void handleExitApp()}
        onGiftSent={refreshUnreadGifts}
      />

      <MailboxModal
        isOpen={mailboxOpen}
        onClose={() => setMailboxOpen(false)}
        profile={profile}
        onClaimGift={handleClaimMailboxGift}
        onRefreshMailbox={refreshUnreadGifts}
      />

      <ShopModal
        isOpen={shopOpen}
        onClose={() => setShopOpen(false)}
        profile={profile}
        onProfileChange={(next) => {
          setProfile(next);
          syncLeaderboardProfileMeta(next);
          indexPlayerInUidDirectory(next);
        }}
        onSyncCloudAvatar={
          cloudUid
            ? async (avatarId) => {
                await updateCloudProfileDetails(cloudUid, {
                  username: profile.username,
                  avatarId,
                });
              }
            : undefined
        }
      />

      <DailyRewardModal
        isOpen={dailyRewardOpen}
        onClose={() => setDailyRewardOpen(false)}
        profile={profile}
        onClaimDaily={handleClaimDailyBonus}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isAdmin={Boolean(profile.isAdmin)}
        profile={profile}
        onProfileChange={(next) => {
          setProfile(next);
          syncLeaderboardProfileMeta(next);
          indexPlayerInUidDirectory(next);
        }}
      />

      <CoinLedgerModal
        isOpen={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        coins={profile.coins}
        isAdmin={Boolean(profile.isAdmin)}
        ledger={profile.ledger ?? []}
      />

      <LeaderboardModal
        isOpen={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        profile={profile}
        onGiftSent={refreshUnreadGifts}
      />

      <TournamentModal
        isOpen={tournamentOpen}
        onClose={() => setTournamentOpen(false)}
        coins={profile.coins}
        isAdmin={Boolean(profile.isAdmin)}
        tournamentStage={tournamentStage}
        onStartTournamentMatch={startTournamentMatch}
      />

      {screen === 'game' &&
        gameState.phase === 'GAME_OVER' &&
        activeSetupMode === null &&
        !tournamentOpen && (
          <VictoryPodiumModal
            gameState={gameState}
            rewards={matchRewards}
            canRematch={gameState.mode !== 'online' || isOnlineHost}
            onPlayAgain={handlePlayAgain}
            onBackToLobby={() => {
              if (gameState.isTournament) {
                setTournamentOpen(true);
              } else {
                setActiveSetupMode(currentAppMode);
              }
            }}
            onExitHome={() => setScreen('home')}
          />
        )}

      {/* Quick Rules Sheet */}
      {rulesOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-white">Ludo Rules</h2>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <li>Roll a 6 to move a token out of your starting yard onto the track.</li>
              <li>Rolling a 6, capturing an opponent, or reaching the center goal grants a bonus roll.</li>
              <li>Rolling three 6s in a row forfeits your turn immediately.</li>
              <li>Colored Start squares and Star squares are safe—no captures can occur there.</li>
              <li>In 2v2 Team Mode, Red & Yellow team up against Green & Blue. Finished players roll for their partner.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
