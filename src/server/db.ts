import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import path from 'node:path';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_SETTINGS,
  createStarterFarms,
  createStarterHouse,
  createStarterInventory,
  createStarterLandPlots,
} from '../shared/catalog';
import type {
  CharacterAppearance,
  ChatMessage,
  PlayerSaveData,
} from '../shared/types';

const DB_PATH = path.resolve(process.cwd(), 'nadverse.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    save_json TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    player_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    channel TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    recipient_name TEXT,
    group_name TEXT,
    text TEXT NOT NULL,
    timestamp INTEGER NOT NULL
  );
`);

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function buildStarterSave(
  id: string,
  username: string,
  appearance?: Partial<CharacterAppearance>
): PlayerSaveData {
  const starterHouse = createStarterHouse(username);
  return {
    id,
    username,
    appearance: {
      ...DEFAULT_APPEARANCE,
      ...appearance,
    },
    money: 15000,
    vitals: {
      health: 100,
      hunger: 92,
      energy: 95,
      sleep: 94,
      hydration: 92,
    },
    // Spawn on open village square facing south-west toward starter house & shops
    position: { x: -6, y: 0, z: 18 },
    yaw: 0.25,
    currentDistrictId: 'thrissur',
    discoveredSpots: ['spot_pooram'],
    inventory: createStarterInventory(),
    ownedVehicles: [
      {
        specId: 'bicycle_hero',
        paintColor: '#1f3a2e',
        fuel: 0,
        parkedPos: { x: -24, y: 0, z: 22 },
        parkedYaw: 0.5,
      },
      {
        specId: 'auto_kerala',
        paintColor: '#eab308',
        fuel: 20,
        parkedPos: { x: -12, y: 0, z: 24 },
        parkedYaw: 0,
      },
      {
        specId: 'scooter_city',
        paintColor: '#e6dcc8',
        fuel: 11,
        parkedPos: { x: -28, y: 0, z: 14 },
        parkedYaw: 1.2,
      },
    ],
    houses: [starterHouse],
    landPlots: createStarterLandPlots(),
    farms: createStarterFarms(),
    businesses: [],
    friends: [],
    pins: [
      {
        id: 'pin_home',
        label: 'My Starter House',
        x: starterHouse.x,
        z: starterHouse.z,
        color: '#d4a24c',
        category: 'house',
      },
    ],
    favorites: ['loc_starter_house', 'loc_tea', 'loc_waterfall'],
    photos: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

const stmtGetByUsername = db.prepare(
  'SELECT id, username, password_hash, salt, save_json FROM players WHERE LOWER(username) = LOWER(?)'
);
const stmtGetById = db.prepare(
  'SELECT id, username, save_json FROM players WHERE id = ?'
);
const stmtInsertPlayer = db.prepare(
  'INSERT INTO players (id, username, password_hash, salt, save_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
const stmtUpdateSave = db.prepare(
  'UPDATE players SET save_json = ?, updated_at = ? WHERE id = ?'
);
const stmtInsertSession = db.prepare(
  'INSERT INTO sessions (token, player_id, created_at) VALUES (?, ?, ?)'
);
const stmtGetSession = db.prepare(
  'SELECT s.token, s.player_id, p.username, p.save_json FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token = ?'
);
const stmtListPlayers = db.prepare(
  'SELECT id, username, save_json, updated_at FROM players ORDER BY updated_at DESC LIMIT 60'
);
const stmtInsertChat = db.prepare(
  'INSERT INTO chat_messages (id, channel, sender_id, sender_name, recipient_name, group_name, text, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
const stmtRecentChat = db.prepare(
  `SELECT id, channel, sender_id AS senderId, sender_name AS senderName,
          recipient_name AS recipientName, group_name AS groupName, text, timestamp
   FROM chat_messages
   WHERE channel IN ('global', 'nearby', 'group')
      OR (channel = 'private' AND (LOWER(sender_name) = LOWER(?) OR LOWER(recipient_name) = LOWER(?)))
   ORDER BY timestamp DESC LIMIT 80`
);

export function createSession(playerId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  stmtInsertSession.run(token, playerId, Date.now());
  return token;
}

function normalizeLoadedSave(raw: PlayerSaveData): PlayerSaveData {
  return {
    ...raw,
    appearance: {
      ...DEFAULT_APPEARANCE,
      ...(raw.appearance ?? {}),
    },
    vitals: {
      health: Math.max(10, Math.min(100, Number(raw.vitals?.health ?? 100))),
      hunger: Math.max(0, Math.min(100, Number(raw.vitals?.hunger ?? 90))),
      energy: Math.max(0, Math.min(100, Number(raw.vitals?.energy ?? 90))),
      sleep: Math.max(0, Math.min(100, Number(raw.vitals?.sleep ?? 90))),
      hydration: Math.max(0, Math.min(100, Number(raw.vitals?.hydration ?? 90))),
    },
    currentDistrictId: raw.currentDistrictId ?? 'thrissur',
    discoveredSpots: Array.isArray(raw.discoveredSpots) ? raw.discoveredSpots : ['spot_pooram'],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings ?? {}),
    },
  };
}

export function getPlayerByToken(token: string): PlayerSaveData | null {
  if (!token || typeof token !== 'string' || token.length < 16) return null;
  const row = stmtGetSession.get(token) as
    | { player_id: string; username: string; save_json: string }
    | undefined;
  if (!row) return null;
  try {
    return normalizeLoadedSave(JSON.parse(row.save_json) as PlayerSaveData);
  } catch {
    return null;
  }
}

export function registerPlayer(
  username: string,
  password: string,
  appearance?: Partial<CharacterAppearance>
): { ok: true; token: string; player: PlayerSaveData } | { ok: false; error: string } {
  const cleanName = username.trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanName)) {
    return { ok: false, error: 'Username must be 3-20 letters, numbers, or underscores.' };
  }
  if (typeof password !== 'string' || password.length < 4 || password.length > 64) {
    return { ok: false, error: 'Password must be between 4 and 64 characters.' };
  }
  const existing = stmtGetByUsername.get(cleanName);
  if (existing) {
    return { ok: false, error: 'That username is already registered in Nadverse.' };
  }

  const id = `plr_${crypto.randomUUID().slice(0, 12)}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const save = buildStarterSave(id, cleanName, appearance);
  const now = Date.now();

  stmtInsertPlayer.run(id, cleanName, hash, salt, JSON.stringify(save), now, now);
  const token = createSession(id);
  return { ok: true, token, player: save };
}

export function loginPlayer(
  username: string,
  password: string
): { ok: true; token: string; player: PlayerSaveData } | { ok: false; error: string } {
  const cleanName = username.trim();
  const row = stmtGetByUsername.get(cleanName) as
    | { id: string; username: string; password_hash: string; salt: string; save_json: string }
    | undefined;
  if (!row || !verifyPassword(password, row.salt, row.password_hash)) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  const token = createSession(row.id);
  return { ok: true, token, player: normalizeLoadedSave(JSON.parse(row.save_json) as PlayerSaveData) };
}

export function guestSignIn(
  preferredName?: string,
  appearance?: Partial<CharacterAppearance>
): { ok: true; token: string; player: PlayerSaveData } {
  const base =
    preferredName && /^[a-zA-Z0-9_]{3,14}$/.test(preferredName.trim())
      ? preferredName.trim()
      : 'Villager';

  // If preferredName is available, use it directly; else append a short suffix
  let candidate = base;
  if (stmtGetByUsername.get(candidate)) {
    candidate = `${base}_${Math.floor(100 + Math.random() * 899)}`;
  }

  const id = `plr_${crypto.randomUUID().slice(0, 12)}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(crypto.randomBytes(16).toString('hex'), salt);
  const save = buildStarterSave(id, candidate, appearance);
  const now = Date.now();
  stmtInsertPlayer.run(id, candidate, hash, salt, JSON.stringify(save), now, now);
  const token = createSession(id);
  return { ok: true, token, player: save };
}

export function savePlayerData(playerId: string, incoming: PlayerSaveData): PlayerSaveData | null {
  const existingRow = stmtGetById.get(playerId) as { id: string; username: string; save_json: string } | undefined;
  if (!existingRow) return null;

  // Enforce server identity invariants so a client cannot spoof ID/username
  const sanitized: PlayerSaveData = {
    ...incoming,
    id: existingRow.id,
    username: existingRow.username,
    money: Math.max(0, Math.min(50_000_000, Math.round(Number(incoming.money) || 0))),
    vitals: {
      health: Math.max(0, Math.min(100, Number(incoming.vitals?.health ?? 100))),
      hunger: Math.max(0, Math.min(100, Number(incoming.vitals?.hunger ?? 80))),
      energy: Math.max(0, Math.min(100, Number(incoming.vitals?.energy ?? 80))),
      sleep: Math.max(0, Math.min(100, Number(incoming.vitals?.sleep ?? 80))),
      hydration: Math.max(0, Math.min(100, Number(incoming.vitals?.hydration ?? 80))),
    },
    discoveredSpots: Array.isArray(incoming.discoveredSpots)
      ? incoming.discoveredSpots.slice(0, 100).filter((s) => typeof s === 'string')
      : ['spot_pooram'],
    photos: Array.isArray(incoming.photos)
      ? incoming.photos
          .slice(0, 12)
          .filter((p) => typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'))
      : [],
  };

  stmtUpdateSave.run(JSON.stringify(sanitized), Date.now(), existingRow.id);
  return sanitized;
}

export function getPublicPlayerSummaries(): Array<{
  id: string;
  username: string;
  appearance: CharacterAppearance;
  houseX: number;
  houseZ: number;
  houseName: string;
  money: number;
}> {
  const rows = stmtListPlayers.all() as Array<{ id: string; username: string; save_json: string }>;
  const out = [];
  for (const row of rows) {
    try {
      const save = JSON.parse(row.save_json) as PlayerSaveData;
      const primaryHouse = save.houses?.[0];
      out.push({
        id: row.id,
        username: row.username,
        appearance: save.appearance,
        houseX: primaryHouse?.x ?? -34,
        houseZ: primaryHouse?.z ?? 20,
        houseName: primaryHouse?.name ?? `${row.username}'s Home`,
        money: save.money ?? 0,
      });
    } catch {
      // skip corrupt record
    }
  }
  return out;
}

export function getPlayerHouseByUsername(username: string) {
  const row = stmtGetByUsername.get(username.trim()) as { save_json: string } | undefined;
  if (!row) return null;
  try {
    const save = JSON.parse(row.save_json) as PlayerSaveData;
    return save.houses?.[0] ?? null;
  } catch {
    return null;
  }
}

export function addChatMessage(msg: ChatMessage): ChatMessage {
  stmtInsertChat.run(
    msg.id,
    msg.channel,
    msg.senderId,
    msg.senderName,
    msg.recipientName ?? null,
    msg.groupName ?? null,
    msg.text,
    msg.timestamp
  );
  return msg;
}

export function getRecentChatMessages(username: string): ChatMessage[] {
  const rows = stmtRecentChat.all(username, username) as ChatMessage[];
  return rows.reverse();
}
