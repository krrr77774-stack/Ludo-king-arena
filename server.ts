import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  applyDiceRoll,
  applyTokenMove,
  chooseBotTokenMove,
  createInitialGameState,
  getSeatOrderForCount,
  rollDiceValue,
} from './src/game/ludoEngine.ts';
import type {
  BotDifficulty,
  OnlineRoomSnapshot,
  PlayerColor,
  ReactionPayload,
  RoomMember,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type RoomKind = 'online' | 'team' | 'friends';

interface ServerRoom {
  code: string;
  roomKind: RoomKind;
  isPublicQueue: boolean;
  hostSessionId: string;
  status: 'lobby' | 'playing' | 'finished';
  maxPlayers: 2 | 3 | 4;
  teamMode: boolean;
  botFill: boolean;
  botDifficulty: BotDifficulty;
  entryStake: number;
  members: RoomMember[];
  gameState: OnlineRoomSnapshot['gameState'];
  sockets: Map<string, WebSocket>;
  botTimer: NodeJS.Timeout | null;
}

function sanitizeEntryStake(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

function sanitizePhotoDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (!raw.startsWith('data:image/') || raw.length > 65000) return undefined;
  return raw;
}

const rooms = new Map<string, ServerRoom>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; sessionId: string }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getAvailableSeatColor(room: ServerRoom): PlayerColor | null {
  const order = getSeatOrderForCount(room.maxPlayers);
  const taken = new Set(room.members.map((m) => m.seatColor));
  return order.find((c) => !taken.has(c)) ?? null;
}

function reassignSeatColors(room: ServerRoom): void {
  const order = getSeatOrderForCount(room.maxPlayers);
  room.members.forEach((m, idx) => {
    m.seatColor = order[idx] ?? 'red';
  });
}

function snapshotRoom(room: ServerRoom): OnlineRoomSnapshot {
  return {
    code: room.code,
    roomKind: room.roomKind,
    hostSessionId: room.hostSessionId,
    status: room.status,
    maxPlayers: room.maxPlayers,
    teamMode: room.teamMode,
    botFill: room.botFill,
    botDifficulty: room.botDifficulty,
    entryStake: room.entryStake,
    members: room.members,
    gameState: room.gameState,
  };
}

function broadcastRoom(room: ServerRoom, type: string, payload: Record<string, unknown> = {}): void {
  const msg = JSON.stringify({ type, ...payload });
  for (const ws of room.sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function syncRoomState(room: ServerRoom): void {
  broadcastRoom(room, 'room_state', { room: snapshotRoom(room) });
}

function scheduleBotTurnIfNeeded(room: ServerRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  const gs = room.gameState;
  if (!gs || gs.phase === 'GAME_OVER' || room.status !== 'playing') return;

  const currentSeat = gs.seats[gs.currentTurnIndex];
  if (!currentSeat || !currentSeat.isBot) return;

  if (gs.phase === 'WAIT_ROLL') {
    room.botTimer = setTimeout(() => {
      if (!room.gameState || room.gameState.phase !== 'WAIT_ROLL') return;
      const rolled = rollDiceValue();
      const res = applyDiceRoll(room.gameState, rolled);
      room.gameState = res.nextState;
      broadcastRoom(room, 'dice_rolled', {
        value: rolled,
        outcome: res.outcome,
        room: snapshotRoom(room),
      });
      scheduleBotTurnIfNeeded(room);
    }, 800);
  } else if (gs.phase === 'WAIT_MOVE') {
    room.botTimer = setTimeout(() => {
      if (!room.gameState || room.gameState.phase !== 'WAIT_MOVE') return;
      const tokenId = chooseBotTokenMove(room.gameState, room.botDifficulty);
      const controlColor = room.gameState.activeControlColor;
      const moveRes = applyTokenMove(room.gameState, tokenId);
      room.gameState = moveRes.nextState;
      if (moveRes.gameEnded) {
        room.status = 'finished';
      }
      broadcastRoom(room, 'token_moved', {
        tokenId,
        controlColor,
        moveResult: moveRes,
        room: snapshotRoom(room),
      });
      scheduleBotTurnIfNeeded(room);
    }, 700);
  }
}

function startOnlineMatch(room: ServerRoom): void {
  const order = getSeatOrderForCount(room.maxPlayers);
  const seats = order.map((color, idx) => {
    const member = room.members.find((m) => m.seatColor === color);
    if (member) {
      return {
        color,
        name: member.name,
        avatarId: member.avatarId,
        avatarType: member.avatarType,
        customPhotoDataUrl: member.customPhotoDataUrl,
        frameId: member.frameId,
        nameGlow: member.nameGlow,
        vipBadge: member.vipBadge,
        playerUid: member.playerUid,
        isBot: false,
        sessionId: member.sessionId,
        connected: member.connected,
      };
    }
    return {
      color,
      name: `Bot ${idx + 1}`,
      avatarId: 'robot',
      isBot: true,
      botDifficulty: room.botDifficulty,
      connected: true,
    };
  });

  const activeSeats = room.botFill
    ? seats
    : seats.filter((s) => !s.isBot);

  if (activeSeats.length < 2) {
    return;
  }

  room.status = 'playing';
  const baseState = createInitialGameState({
    id: `${room.roomKind}_${room.code}_${Date.now()}`,
    mode: 'online',
    teamMode: room.teamMode && activeSeats.length === 4,
    seats: activeSeats,
  });
  room.gameState = {
    ...baseState,
    appMode: room.roomKind,
    entryStake: room.entryStake,
  };

  syncRoomState(room);
  scheduleBotTurnIfNeeded(room);
}

function detachSocketFromCurrentRoom(ws: WebSocket): void {
  const prevMeta = socketMeta.get(ws);
  if (!prevMeta) return;
  const prevRoom = rooms.get(prevMeta.roomCode);
  if (prevRoom && prevRoom.status === 'lobby') {
    prevRoom.sockets.delete(prevMeta.sessionId);
    prevRoom.members = prevRoom.members.filter((m) => m.sessionId !== prevMeta.sessionId);
    if (prevRoom.members.length === 0) {
      if (prevRoom.botTimer) clearTimeout(prevRoom.botTimer);
      rooms.delete(prevRoom.code);
    } else {
      if (prevRoom.hostSessionId === prevMeta.sessionId) {
        prevRoom.hostSessionId = prevRoom.members[0].sessionId;
        prevRoom.members[0].isHost = true;
        prevRoom.members[0].ready = true;
      }
      reassignSeatColors(prevRoom);
      syncRoomState(prevRoom);
    }
  }
  socketMeta.delete(ws);
}

async function bootstrapServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(data.type ?? '');

      if (type === 'find_match') {
        const sessionId = String(data.sessionId ?? '');
        const name = String(data.name ?? 'Player').slice(0, 18);
        const avatarId = String(data.avatarId ?? 'crown');
        const avatarType = data.avatarType === 'custom' ? 'custom' : 'preset';
        const customPhotoDataUrl = sanitizePhotoDataUrl(data.customPhotoDataUrl);
        const frameId = typeof data.frameId === 'string' ? data.frameId : undefined;
        const playerUid = typeof data.playerUid === 'string' ? data.playerUid.slice(0, 16) : undefined;
        const nameGlow = Boolean(data.nameGlow);
        const vipBadge = Boolean(data.vipBadge);
        const entryStake = sanitizeEntryStake(data.entryStake);
        const requestedKind = String(data.roomKind ?? 'online');
        const roomKind: RoomKind = requestedKind === 'team' ? 'team' : 'online';
        const maxPlayers: 2 | 3 | 4 =
          roomKind === 'team'
            ? 4
            : ([2, 3, 4].includes(Number(data.maxPlayers))
                ? (Number(data.maxPlayers) as 2 | 3 | 4)
                : 4);
        const teamMode = roomKind === 'team';

        detachSocketFromCurrentRoom(ws);

        // Search waiting public matchmaking room of same kind, seat count & entry stake
        let openRoom: ServerRoom | undefined;
        for (const candidate of rooms.values()) {
          if (
            candidate.isPublicQueue &&
            candidate.roomKind === roomKind &&
            candidate.status === 'lobby' &&
            candidate.maxPlayers === maxPlayers &&
            candidate.entryStake === entryStake &&
            candidate.members.length < candidate.maxPlayers &&
            !candidate.members.some((m) => m.sessionId === sessionId)
          ) {
            openRoom = candidate;
            break;
          }
        }

        if (openRoom) {
          const seatColor = getAvailableSeatColor(openRoom);
          if (seatColor) {
            openRoom.members.push({
              sessionId,
              name,
              avatarId,
              avatarType,
              customPhotoDataUrl,
              frameId,
              playerUid,
              nameGlow,
              vipBadge,
              seatColor,
              connected: true,
              isHost: false,
              ready: true,
              micMuted: true,
              voiceReady: false,
            });
            openRoom.sockets.set(sessionId, ws);
            socketMeta.set(ws, { roomCode: openRoom.code, sessionId });
            ws.send(JSON.stringify({ type: 'room_joined', room: snapshotRoom(openRoom) }));
            syncRoomState(openRoom);
            return;
          }
        }

        // Otherwise open a new public matchmaking lobby
        const code = generateRoomCode();
        const order = getSeatOrderForCount(maxPlayers);
        const created: ServerRoom = {
          code,
          roomKind,
          isPublicQueue: true,
          hostSessionId: sessionId,
          status: 'lobby',
          maxPlayers,
          teamMode,
          botFill: false,
          botDifficulty: 'normal',
          entryStake,
          members: [
            {
              sessionId,
              name,
              avatarId,
              avatarType,
              customPhotoDataUrl,
              frameId,
              playerUid,
              nameGlow,
              vipBadge,
              seatColor: order[0],
              connected: true,
              isHost: true,
              ready: true,
              micMuted: true,
              voiceReady: false,
            },
          ],
          gameState: null,
          sockets: new Map([[sessionId, ws]]),
          botTimer: null,
        };
        rooms.set(code, created);
        socketMeta.set(ws, { roomCode: code, sessionId });
        ws.send(JSON.stringify({ type: 'room_joined', room: snapshotRoom(created) }));
        return;
      }

      if (type === 'create_room') {
        const sessionId = String(data.sessionId ?? '');
        const name = String(data.name ?? 'Host').slice(0, 18);
        const avatarId = String(data.avatarId ?? 'crown');
        const avatarType = data.avatarType === 'custom' ? 'custom' : 'preset';
        const customPhotoDataUrl = sanitizePhotoDataUrl(data.customPhotoDataUrl);
        const frameId = typeof data.frameId === 'string' ? data.frameId : undefined;
        const playerUid = typeof data.playerUid === 'string' ? data.playerUid.slice(0, 16) : undefined;
        const nameGlow = Boolean(data.nameGlow);
        const vipBadge = Boolean(data.vipBadge);
        const entryStake = sanitizeEntryStake(data.entryStake);
        const rawKind = String(data.roomKind ?? 'friends');
        const roomKind: RoomKind =
          rawKind === 'team' ? 'team' : rawKind === 'online' ? 'online' : 'friends';
        const maxPlayers: 2 | 3 | 4 =
          roomKind === 'team'
            ? 4
            : ([2, 3, 4].includes(Number(data.maxPlayers))
                ? (Number(data.maxPlayers) as 2 | 3 | 4)
                : 4);
        const teamMode = roomKind === 'team' ? true : Boolean(data.teamMode) && maxPlayers === 4;
        const botFill = data.botFill !== undefined ? Boolean(data.botFill) : false;
        const botDifficulty: BotDifficulty = data.botDifficulty === 'easy' ? 'easy' : 'normal';

        detachSocketFromCurrentRoom(ws);

        const code = generateRoomCode();
        const order = getSeatOrderForCount(maxPlayers);

        const room: ServerRoom = {
          code,
          roomKind,
          isPublicQueue: false,
          hostSessionId: sessionId,
          status: 'lobby',
          maxPlayers,
          teamMode,
          botFill,
          botDifficulty,
          entryStake,
          members: [
            {
              sessionId,
              name,
              avatarId,
              avatarType,
              customPhotoDataUrl,
              frameId,
              playerUid,
              nameGlow,
              vipBadge,
              seatColor: order[0],
              connected: true,
              isHost: true,
              ready: true,
              micMuted: true,
              voiceReady: false,
            },
          ],
          gameState: null,
          sockets: new Map([[sessionId, ws]]),
          botTimer: null,
        };

        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, sessionId });
        ws.send(JSON.stringify({ type: 'room_joined', room: snapshotRoom(room) }));
        return;
      }

      if (type === 'join_room') {
        const code = String(data.code ?? '').trim().toUpperCase();
        const sessionId = String(data.sessionId ?? '');
        const name = String(data.name ?? 'Player').slice(0, 18);
        const avatarId = String(data.avatarId ?? 'crown');
        const avatarType = data.avatarType === 'custom' ? 'custom' : 'preset';
        const customPhotoDataUrl = sanitizePhotoDataUrl(data.customPhotoDataUrl);
        const frameId = typeof data.frameId === 'string' ? data.frameId : undefined;
        const playerUid = typeof data.playerUid === 'string' ? data.playerUid.slice(0, 16) : undefined;
        const nameGlow = Boolean(data.nameGlow);
        const vipBadge = Boolean(data.vipBadge);
        const expectedKind = data.roomKind ? String(data.roomKind) : null;

        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: `Room ${code} not found.` }));
          return;
        }

        if (expectedKind && room.roomKind !== expectedKind) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: `Room ${code} belongs to ${room.roomKind.toUpperCase()} mode.`,
            })
          );
          return;
        }

        // Check reconnection for existing member
        const existing = room.members.find((m) => m.sessionId === sessionId);
        if (existing) {
          existing.connected = true;
          existing.name = name;
          existing.avatarId = avatarId;
          existing.avatarType = avatarType;
          existing.customPhotoDataUrl = customPhotoDataUrl;
          existing.frameId = frameId;
          existing.playerUid = playerUid;
          existing.nameGlow = nameGlow;
          existing.vipBadge = vipBadge;
          room.sockets.set(sessionId, ws);
          if (room.gameState) {
            room.gameState = {
              ...room.gameState,
              seats: room.gameState.seats.map((s) =>
                s.sessionId === sessionId
                  ? { ...s, connected: true, name, avatarId, avatarType, customPhotoDataUrl, frameId, playerUid, nameGlow, vipBadge }
                  : s
              ),
            };
          }
          socketMeta.set(ws, { roomCode: code, sessionId });
          ws.send(JSON.stringify({ type: 'room_joined', room: snapshotRoom(room) }));
          syncRoomState(room);
          return;
        }

        if (room.status !== 'lobby') {
          ws.send(JSON.stringify({ type: 'error', message: 'Match already in progress.' }));
          return;
        }

        if (room.members.length >= room.maxPlayers) {
          ws.send(JSON.stringify({ type: 'error', message: 'Room is already full.' }));
          return;
        }

        const seatColor = getAvailableSeatColor(room);
        if (!seatColor) {
          ws.send(JSON.stringify({ type: 'error', message: 'No seats available.' }));
          return;
        }

        room.members.push({
          sessionId,
          name,
          avatarId,
          avatarType,
          customPhotoDataUrl,
          frameId,
          playerUid,
          nameGlow,
          vipBadge,
          seatColor,
          connected: true,
          isHost: false,
          ready: false,
          micMuted: true,
          voiceReady: false,
        });
        room.sockets.set(sessionId, ws);
        socketMeta.set(ws, { roomCode: code, sessionId });

        ws.send(JSON.stringify({ type: 'room_joined', room: snapshotRoom(room) }));
        syncRoomState(room);
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      if (type === 'leave_room') {
        room.sockets.delete(meta.sessionId);
        room.members = room.members.filter((m) => m.sessionId !== meta.sessionId);
        socketMeta.delete(ws);
        if (room.members.length === 0) {
          if (room.botTimer) clearTimeout(room.botTimer);
          rooms.delete(room.code);
          return;
        }
        if (room.hostSessionId === meta.sessionId) {
          room.hostSessionId = room.members[0].sessionId;
          room.members[0].isHost = true;
          room.members[0].ready = true;
        }
        if (room.status === 'lobby') {
          reassignSeatColors(room);
        }
        syncRoomState(room);
        return;
      }

      if (type === 'select_color') {
        if (room.status !== 'lobby') return;
        const requestedColor = String(data.color ?? '') as PlayerColor;
        const allowed = getSeatOrderForCount(room.maxPlayers);
        if (!allowed.includes(requestedColor)) return;
        const occupant = room.members.find((m) => m.seatColor === requestedColor);
        if (occupant && occupant.sessionId !== meta.sessionId) {
          ws.send(JSON.stringify({ type: 'error', message: 'That color slot is already taken.' }));
          return;
        }
        const me = room.members.find((m) => m.sessionId === meta.sessionId);
        if (me) {
          me.seatColor = requestedColor;
          syncRoomState(room);
        }
        return;
      }

      if (type === 'toggle_ready') {
        if (room.status !== 'lobby') return;
        const me = room.members.find((m) => m.sessionId === meta.sessionId);
        if (me && !me.isHost) {
          me.ready = !me.ready;
          syncRoomState(room);
        }
        return;
      }

      if (type === 'update_room_settings') {
        if (room.hostSessionId !== meta.sessionId || room.status !== 'lobby') return;
        if (room.roomKind !== 'team' && [2, 3, 4].includes(Number(data.maxPlayers))) {
          const nextMax = Number(data.maxPlayers) as 2 | 3 | 4;
          if (nextMax >= room.members.length) {
            room.maxPlayers = nextMax;
            reassignSeatColors(room);
          }
        }
        if (data.teamMode !== undefined && room.roomKind !== 'team') {
          room.teamMode = Boolean(data.teamMode) && room.maxPlayers === 4;
        }
        if (data.botFill !== undefined) {
          room.botFill = Boolean(data.botFill);
        }
        if (data.botDifficulty === 'easy' || data.botDifficulty === 'normal') {
          room.botDifficulty = data.botDifficulty;
        }
        syncRoomState(room);
        return;
      }

      if (type === 'kick_member') {
        if (room.hostSessionId !== meta.sessionId) return;
        const targetId = String(data.targetSessionId ?? '');
        if (targetId === room.hostSessionId) return;
        const targetWs = room.sockets.get(targetId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(JSON.stringify({ type: 'kicked', message: 'Removed by room host.' }));
        }
        room.sockets.delete(targetId);
        room.members = room.members.filter((m) => m.sessionId !== targetId);
        if (room.status === 'lobby') {
          reassignSeatColors(room);
        }
        syncRoomState(room);
        return;
      }

      if (type === 'start_game' || type === 'rematch') {
        if (room.hostSessionId !== meta.sessionId) return;
        if (room.members.length < 2 && !room.botFill) {
          ws.send(JSON.stringify({ type: 'error', message: 'Need at least 2 players or enable AI Bots.' }));
          return;
        }
        if (room.status === 'lobby') {
          const unready = room.members.filter((m) => !m.isHost && !m.ready);
          if (unready.length > 0) {
            ws.send(JSON.stringify({ type: 'error', message: 'All players must tap Ready before starting.' }));
            return;
          }
        }
        startOnlineMatch(room);
        return;
      }

      if (type === 'roll_dice') {
        const gs = room.gameState;
        if (!gs || gs.phase !== 'WAIT_ROLL') return;
        const currentSeat = gs.seats[gs.currentTurnIndex];
        if (!currentSeat || currentSeat.sessionId !== meta.sessionId) return;

        const rolled = rollDiceValue();
        const res = applyDiceRoll(gs, rolled);
        room.gameState = res.nextState;
        broadcastRoom(room, 'dice_rolled', {
          value: rolled,
          outcome: res.outcome,
          room: snapshotRoom(room),
        });
        scheduleBotTurnIfNeeded(room);
        return;
      }

      if (type === 'move_token') {
        const gs = room.gameState;
        if (!gs || gs.phase !== 'WAIT_MOVE') return;
        const currentSeat = gs.seats[gs.currentTurnIndex];
        if (!currentSeat || currentSeat.sessionId !== meta.sessionId) return;
        const tokenId = Number(data.tokenId);
        if (!gs.legalTokenIds.includes(tokenId)) return;

        const controlColor = gs.activeControlColor;
        const moveRes = applyTokenMove(gs, tokenId);
        room.gameState = moveRes.nextState;
        if (moveRes.gameEnded) {
          room.status = 'finished';
        }
        broadcastRoom(room, 'token_moved', {
          tokenId,
          controlColor,
          moveResult: moveRes,
          room: snapshotRoom(room),
        });
        scheduleBotTurnIfNeeded(room);
        return;
      }

      if (type === 'send_reaction') {
        const member = room.members.find((m) => m.sessionId === meta.sessionId);
        if (!member) return;
        const reaction: ReactionPayload = {
          id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          color: member.seatColor,
          senderName: member.name,
          text: String(data.text ?? '').slice(0, 24),
          emoji: String(data.emoji ?? '🔥').slice(0, 4),
          timestamp: Date.now(),
        };
        broadcastRoom(room, 'reaction', { reaction });
        return;
      }

      if (type === 'voice_status') {
        const member = room.members.find((m) => m.sessionId === meta.sessionId);
        if (!member) return;
        member.micMuted = Boolean(data.micMuted);
        member.voiceReady = Boolean(data.voiceReady);
        syncRoomState(room);
        return;
      }

      if (type === 'rtc_signal') {
        const targetId = String(data.targetSessionId ?? '');
        const targetWs = room.sockets.get(targetId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(
            JSON.stringify({
              type: 'rtc_signal',
              fromSessionId: meta.sessionId,
              signal: data.signal,
            })
          );
        }
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      if (room.sockets.get(meta.sessionId) === ws) {
        room.sockets.delete(meta.sessionId);
      }
      const member = room.members.find((m) => m.sessionId === meta.sessionId);
      if (member) {
        member.connected = false;
      }
      if (room.gameState) {
        room.gameState = {
          ...room.gameState,
          seats: room.gameState.seats.map((s) =>
            s.sessionId === meta.sessionId ? { ...s, connected: false } : s
          ),
        };
      }
      syncRoomState(room);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT ?? 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ludo Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

void bootstrapServer();
