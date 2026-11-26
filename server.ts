import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import {
  addChatMessage,
  getPlayerByToken,
  getPlayerHouseByUsername,
  getPublicPlayerSummaries,
  getRecentChatMessages,
  guestSignIn,
  loginPlayer,
  registerPlayer,
  savePlayerData,
} from './src/server/db';
import type {
  ChatMessage,
  DistrictId,
  EmoteType,
  PlayerActionState,
  PlayerSaveData,
  RemotePlayerState,
  TravelGroupState,
} from './src/shared/types';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  username: string;
  state: RemotePlayerState;
}

const onlineClients = new Map<string, ConnectedClient>();
const travelGroups = new Map<string, TravelGroupState>();

function extractBearer(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function broadcastAll(payload: unknown, excludePlayerId?: string) {
  const data = JSON.stringify(payload);
  for (const [pid, client] of onlineClients.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

function broadcastGroupsSync() {
  broadcastAll({ type: 'groups:sync', groups: Array.from(travelGroups.values()) });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const { username, password, appearance } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const result = registerPlayer(username, password, appearance);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ token: result.token, player: result.player });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const result = loginPlayer(username, password);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, player: result.player });
  });

  app.post('/api/auth/guest', (req, res) => {
    const { username, appearance } = req.body ?? {};
    const result = guestSignIn(typeof username === 'string' ? username : undefined, appearance);
    res.status(201).json({ token: result.token, player: result.player });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractBearer(req);
    const player = token ? getPlayerByToken(token) : null;
    if (!player) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ player });
  });

  // Persistent save endpoint
  app.post('/api/save', (req, res) => {
    const token = extractBearer(req);
    const authed = token ? getPlayerByToken(token) : null;
    if (!authed) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const incoming = req.body?.player as PlayerSaveData | undefined;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Invalid save payload' });
      return;
    }
    const saved = savePlayerData(authed.id, incoming);
    if (!saved) {
      res.status(404).json({ error: 'Player record not found' });
      return;
    }
    res.json({ ok: true, savedAt: Date.now() });
  });

  // Directory of registered & online villagers
  app.get('/api/players', (req, res) => {
    const token = extractBearer(req);
    const authed = token ? getPlayerByToken(token) : null;
    if (!authed) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const all = getPublicPlayerSummaries().map((p) => ({
      ...p,
      online: onlineClients.has(p.id),
    }));
    res.json({ players: all });
  });

  // Inspect a friend's house for visiting
  app.get('/api/houses/:username', (req, res) => {
    const token = extractBearer(req);
    const authed = token ? getPlayerByToken(token) : null;
    if (!authed) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const house = getPlayerHouseByUsername(req.params.username);
    if (!house) {
      res.status(404).json({ error: 'House not found' });
      return;
    }
    res.json({ house });
  });

  // Recent chat history
  app.get('/api/chat/history', (req, res) => {
    const token = extractBearer(req);
    const authed = token ? getPlayerByToken(token) : null;
    if (!authed) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ messages: getRecentChatMessages(authed.username) });
  });

  // Frontend middleware (Vite in dev, dist in prod)
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '/ws', `http://${req.headers.host ?? 'localhost'}`);
    const token = url.searchParams.get('token') ?? '';
    const player = getPlayerByToken(token);

    if (!player) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const primaryHouse = player.houses?.[0];
    const initialState: RemotePlayerState = {
      id: player.id,
      username: player.username,
      appearance: player.appearance,
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      yaw: player.yaw ?? 0,
      action: 'idle',
      districtId: player.currentDistrictId ?? 'thrissur',
      vehicleSpecId: null,
      passengerOfPlayerId: null,
      seatIndex: 0,
      speaking: false,
      voiceGroup: null,
      emote: null,
      houseX: primaryHouse?.x ?? -34,
      houseZ: primaryHouse?.z ?? 20,
      online: true,
    };

    // Replace existing socket if reconnecting
    const prev = onlineClients.get(player.id);
    if (prev && prev.ws.readyState === WebSocket.OPEN) {
      prev.ws.close(4002, 'Replaced by new session');
    }

    const client: ConnectedClient = {
      ws,
      playerId: player.id,
      username: player.username,
      state: initialState,
    };
    onlineClients.set(player.id, client);

    // Send initial world snapshot to newly connected player
    const others: RemotePlayerState[] = [];
    for (const [pid, c] of onlineClients.entries()) {
      if (pid !== player.id) others.push(c.state);
    }

    ws.send(
      JSON.stringify({
        type: 'world:init',
        serverTimeMs: Date.now(),
        players: others,
        groups: Array.from(travelGroups.values()),
        messages: getRecentChatMessages(player.username),
      })
    );

    // Notify everyone else
    broadcastAll({ type: 'player:joined', player: initialState }, player.id);

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (msg.type === 'player:state') {
        const x = Number(msg.x);
        const y = Number(msg.y);
        const z = Number(msg.z);
        const yaw = Number(msg.yaw);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
        client.state.x = Math.max(-360, Math.min(360, x));
        client.state.y = Math.max(-12, Math.min(80, y));
        client.state.z = Math.max(-680, Math.min(680, z));
        client.state.yaw = Number.isFinite(yaw) ? yaw : 0;
        client.state.action = (typeof msg.action === 'string' ? msg.action : 'idle') as PlayerActionState;
        client.state.vehicleSpecId = typeof msg.vehicleSpecId === 'string' ? msg.vehicleSpecId : null;
        client.state.vehicleColor = typeof msg.vehicleColor === 'string' ? msg.vehicleColor : undefined;
        if (typeof msg.districtId === 'string') {
          client.state.districtId = msg.districtId as RemotePlayerState['districtId'];
        }
        if (msg.passengerOfPlayerId === null || typeof msg.passengerOfPlayerId === 'string') {
          client.state.passengerOfPlayerId = msg.passengerOfPlayerId;
        }
        if (typeof msg.seatIndex === 'number') {
          client.state.seatIndex = msg.seatIndex;
        }
        if (msg.trainId === null || typeof msg.trainId === 'string') {
          client.state.trainId = msg.trainId;
        }
        if (typeof msg.trainCoachIndex === 'number') {
          client.state.trainCoachIndex = msg.trainCoachIndex;
        }
        if (msg.trainSeatIndex === null || typeof msg.trainSeatIndex === 'number') {
          client.state.trainSeatIndex = msg.trainSeatIndex;
        }
        if (msg.travelGroupId === null || typeof msg.travelGroupId === 'string') {
          client.state.travelGroupId = msg.travelGroupId;
        }
        if (msg.appearance && typeof msg.appearance === 'object') {
          client.state.appearance = msg.appearance as RemotePlayerState['appearance'];
        }
        broadcastAll({ type: 'player:state', player: client.state }, player.id);
      } else if (msg.type === 'group:create') {
        const name = String(msg.name ?? `${player.username}'s Kerala Trip`).trim().slice(0, 36) || 'Kerala Group Trip';
        const gid = `grp_${Date.now()}_${crypto.randomUUID().slice(0, 4)}`;
        for (const g of travelGroups.values()) {
          g.memberIds = g.memberIds.filter((id) => id !== player.id);
          g.memberUsernames = g.memberUsernames.filter((u) => u !== player.username);
          if (g.memberIds.length === 0) travelGroups.delete(g.id);
        }
        const group: TravelGroupState = {
          id: gid,
          name,
          leaderId: player.id,
          leaderUsername: player.username,
          memberIds: [player.id],
          memberUsernames: [player.username],
          destination: null,
          createdAt: Date.now(),
        };
        travelGroups.set(gid, group);
        client.state.travelGroupId = gid;
        broadcastGroupsSync();
      } else if (msg.type === 'group:join') {
        const gid = String(msg.groupId ?? '');
        const group = travelGroups.get(gid);
        if (group) {
          for (const g of travelGroups.values()) {
            if (g.id !== gid) {
              g.memberIds = g.memberIds.filter((id) => id !== player.id);
              g.memberUsernames = g.memberUsernames.filter((u) => u !== player.username);
              if (g.memberIds.length === 0) travelGroups.delete(g.id);
            }
          }
          if (!group.memberIds.includes(player.id)) {
            group.memberIds.push(player.id);
            group.memberUsernames.push(player.username);
          }
          client.state.travelGroupId = gid;
          broadcastGroupsSync();
        }
      } else if (msg.type === 'group:leave') {
        for (const g of travelGroups.values()) {
          g.memberIds = g.memberIds.filter((id) => id !== player.id);
          g.memberUsernames = g.memberUsernames.filter((u) => u !== player.username);
          if (g.memberIds.length === 0) travelGroups.delete(g.id);
        }
        client.state.travelGroupId = null;
        broadcastGroupsSync();
      } else if (msg.type === 'group:invite') {
        const targetUsername = String(msg.targetUsername ?? '').trim().toLowerCase();
        const gid = String(msg.groupId ?? client.state.travelGroupId ?? '');
        const group = travelGroups.get(gid);
        for (const c of onlineClients.values()) {
          if (c.username.toLowerCase() === targetUsername && c.ws.readyState === WebSocket.OPEN) {
            c.ws.send(
              JSON.stringify({
                type: 'group:invite',
                fromUsername: player.username,
                groupId: gid,
                groupName: group?.name ?? 'Kerala Group Trip',
                x: group?.destination?.x ?? client.state.x,
                z: group?.destination?.z ?? client.state.z,
              })
            );
          }
        }
      } else if (msg.type === 'group:set_destination') {
        const gid = String(msg.groupId ?? client.state.travelGroupId ?? '');
        const group = travelGroups.get(gid);
        if (group) {
          group.destination = {
            label: String(msg.label ?? 'Kerala Destination').slice(0, 64),
            x: Number(msg.x ?? 0),
            z: Number(msg.z ?? 0),
            districtId: typeof msg.districtId === 'string' ? (msg.districtId as DistrictId) : undefined,
            stationId: typeof msg.stationId === 'string' ? msg.stationId : undefined,
            transportMode: String(msg.transportMode ?? 'car') as NonNullable<TravelGroupState['destination']>['transportMode'],
          };
          broadcastGroupsSync();
          for (const mid of group.memberIds) {
            const member = onlineClients.get(mid);
            if (member && member.playerId !== player.id && member.ws.readyState === WebSocket.OPEN) {
              member.ws.send(
                JSON.stringify({
                  type: 'group:destination_updated',
                  fromUsername: player.username,
                  groupName: group.name,
                  destination: group.destination,
                })
              );
            }
          }
        }
      } else if (msg.type === 'group:meet_station') {
        broadcastAll(
          {
            type: 'group:meet_station',
            fromUsername: player.username,
            stationName: String(msg.stationName ?? 'Railway Station').slice(0, 48),
            x: Number(msg.x ?? 89.5),
            z: Number(msg.z ?? 28),
          },
          player.id
        );
      } else if (msg.type === 'emote:trigger') {
        const emote = String(msg.emote || 'wave') as EmoteType;
        client.state.emote = emote;
        client.state.emoteUntil = Date.now() + 4000;
        broadcastAll({
          type: 'emote:trigger',
          playerId: player.id,
          username: player.username,
          emote,
        });
      } else if (msg.type === 'chat:send') {
        const text = String(msg.text ?? '').trim().slice(0, 300);
        if (!text) return;
        const channel =
          msg.channel === 'nearby' || msg.channel === 'private' || msg.channel === 'group'
            ? msg.channel
            : 'global';
        const recipientName = typeof msg.recipientName === 'string' ? msg.recipientName.trim().slice(0, 24) : undefined;
        const groupName = typeof msg.groupName === 'string' ? msg.groupName.trim().slice(0, 32) : undefined;

        const chatMsg: ChatMessage = addChatMessage({
          id: `msg_${crypto.randomUUID().slice(0, 12)}`,
          channel,
          senderId: player.id,
          senderName: player.username,
          recipientName,
          groupName,
          text,
          timestamp: Date.now(),
        });

        if (channel === 'private' && recipientName) {
          const payload = JSON.stringify({ type: 'chat:message', message: chatMsg });
          ws.send(payload);
          for (const c of onlineClients.values()) {
            if (c.username.toLowerCase() === recipientName.toLowerCase() && c.playerId !== player.id) {
              c.ws.send(payload);
            }
          }
        } else if (channel === 'nearby') {
          const payload = JSON.stringify({ type: 'chat:message', message: chatMsg });
          for (const c of onlineClients.values()) {
            const dist = Math.hypot(c.state.x - client.state.x, c.state.z - client.state.z);
            if (dist <= 38 && c.ws.readyState === WebSocket.OPEN) {
              c.ws.send(payload);
            }
          }
        } else {
          broadcastAll({ type: 'chat:message', message: chatMsg });
        }
      } else if (msg.type === 'vehicle:ride_request') {
        const targetUsername = String(msg.targetUsername ?? '').trim();
        for (const c of onlineClients.values()) {
          if (c.username.toLowerCase() === targetUsername.toLowerCase() && c.ws.readyState === WebSocket.OPEN) {
            c.ws.send(
              JSON.stringify({
                type: 'vehicle:ride_request',
                fromUsername: player.username,
                x: client.state.x,
                z: client.state.z,
              })
            );
          }
        }
      } else if (msg.type === 'house:invite') {
        const targetUsername = String(msg.targetUsername ?? '').trim();
        for (const c of onlineClients.values()) {
          if (c.username.toLowerCase() === targetUsername.toLowerCase() && c.ws.readyState === WebSocket.OPEN) {
            c.ws.send(
              JSON.stringify({
                type: 'house:invite',
                fromUsername: player.username,
                x: client.state.houseX,
                z: client.state.houseZ,
              })
            );
          }
        }
      } else if (msg.type === 'vehicle:board') {
        const driverId = String(msg.driverPlayerId ?? '').trim();
        const driver = onlineClients.get(driverId);
        if (driver && driver.state.vehicleSpecId) {
          client.state.passengerOfPlayerId = driver.playerId;
          client.state.seatIndex = Math.max(1, Math.min(7, Number(msg.seatIndex) || 1));
          client.state.action = 'passenger';
          broadcastAll({ type: 'player:state', player: client.state });
          if (driver.ws.readyState === WebSocket.OPEN) {
            driver.ws.send(
              JSON.stringify({
                type: 'vehicle:passenger_joined',
                passengerId: player.id,
                passengerUsername: player.username,
                seatIndex: client.state.seatIndex,
              })
            );
          }
        }
      } else if (msg.type === 'vehicle:leave') {
        client.state.passengerOfPlayerId = null;
        client.state.seatIndex = 0;
        client.state.action = 'idle';
        broadcastAll({ type: 'player:state', player: client.state });
      } else if (msg.type === 'voice:state') {
        client.state.speaking = Boolean(msg.speaking);
        client.state.voiceGroup = typeof msg.voiceGroup === 'string' ? msg.voiceGroup.slice(0, 32) : null;
        broadcastAll({ type: 'player:state', player: client.state }, player.id);
      } else if (msg.type === 'rtc:offer' || msg.type === 'rtc:answer' || msg.type === 'rtc:ice') {
        const targetId = String(msg.targetPlayerId ?? '');
        const target = onlineClients.get(targetId);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          target.ws.send(
            JSON.stringify({
              type: msg.type,
              fromPlayerId: player.id,
              fromUsername: player.username,
              sdp: msg.sdp,
              candidate: msg.candidate,
            })
          );
        }
      }
    });

    ws.on('close', () => {
      if (onlineClients.get(player.id)?.ws === ws) {
        onlineClients.delete(player.id);
        broadcastAll({ type: 'player:left', playerId: player.id, username: player.username });
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NADVERSE Living Village server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
