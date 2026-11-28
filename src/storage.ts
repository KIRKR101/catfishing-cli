import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Answer } from './game.js';
import type { GlobalSnapshot } from './stats.js';

export const STORE_VERSION = 1;

export interface GameRecord {
  day: number;
  date?: string;
  total: number;
  answers: Answer[];
  completed: boolean;
  startedAt?: string;
  updatedAt?: string;
  completedAt?: string;
  durationMs?: number;
  corrects?: number;
  closes?: number;
  score?: number;
  emojiSet?: string;
  global?: GlobalSnapshot | null;
}

export interface Store {
  version: number;
  createdAt: string;
  updatedAt: string;
  games: Record<string, GameRecord>;
}

export class StoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreError';
  }
}

export function configDir(): string {
  if (process.env.CATFISHING_HOME) return process.env.CATFISHING_HOME;

  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'catfishing-cli');
  }

  const configHome =
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(configHome, 'catfishing-cli');
}

export function storePath(): string {
  return path.join(configDir(), 'results.json');
}

export function emptyStore(): Store {
  const now = new Date().toISOString();
  return {
    version: STORE_VERSION,
    createdAt: now,
    updatedAt: now,
    games: {},
  };
}

export function loadStore(): Store {
  const file = storePath();
  if (!fs.existsSync(file)) return emptyStore();

  let raw: string;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw new StoreError(
      `Could not read your saved results at ${file}: ${(error as Error).message}`,
    );
  }

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new StoreError(
      `Your saved results at ${file} are not valid JSON. ` +
        `Move that file somewhere safe and try again. (${(error as Error).message})`,
    );
  }

  const candidate = data as Partial<Store> | null;
  if (!candidate || typeof candidate !== 'object' || !candidate.games || typeof candidate.games !== 'object') {
    throw new StoreError(
      `Your saved results at ${file} have an unexpected shape. ` +
        `Move that file somewhere safe and try again.`,
    );
  }

  const store = candidate as Store;
  if (!Number.isInteger(store.version)) store.version = STORE_VERSION;
  if (!store.createdAt) store.createdAt = new Date().toISOString();
  if (!store.updatedAt) store.updatedAt = store.createdAt;
  return store;
}

export function saveStore(store: Store): void {
  const dir = configDir();
  const file = storePath();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

  store.version = STORE_VERSION;
  store.updatedAt = new Date().toISOString();

  const temp = `${file}.tmp-${process.pid}`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(temp, file);
    try {
      fs.chmodSync(file, 0o600);
    } catch {
      // Best effort on platforms that do not support chmod.
    }
  } catch (error) {
    try {
      fs.unlinkSync(temp);
    } catch {
      // Ignore cleanup errors.
    }
    throw new StoreError(
      `Could not save your results at ${file}: ${(error as Error).message}`,
    );
  }
}

export function getGame(store: Store, day: number): GameRecord | null {
  return store.games[String(day)] ?? null;
}

export function putGame(store: Store, game: GameRecord): GameRecord {
  store.games[String(game.day)] = game;
  saveStore(store);
  return game;
}

export function removeGame(store: Store, day: number): boolean {
  if (store.games[String(day)]) {
    delete store.games[String(day)];
    saveStore(store);
    return true;
  }
  return false;
}

export function listGames(store: Store): GameRecord[] {
  return Object.values(store.games).sort((a, b) => a.day - b.day);
}

export function completedGames(store: Store): GameRecord[] {
  return listGames(store).filter((game) => game.completed);
}
