import {
  MIN_DAY,
  formatDayDate,
  todayDay,
} from './day.js';
import { buildArticle, type Article, type RawArticle } from './game.js';

const HOSTS = ['https://catfishing.net', 'https://categoryfishing.net'];
const USER_AGENT = 'catfishing-cli/1.0 (unofficial terminal client)';

export class GameError extends Error {
  readonly code: string;

  constructor(message: string, code = 'game-error') {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

export type PopularGuess = [name: string, detail: unknown, count: number];

export interface QuestionStats {
  correctRate?: number;
  closeRate?: number;
  popular?: PopularGuess[];
  played?: number;
}

export interface GameStats {
  played?: number;
  scoresMean?: number;
  correctsMean?: number;
  scores?: number[];
  corrects?: number[];
  emojiSet?: string;
  articles?: QuestionStats[];
}

export interface Preview {
  extract?: string;
}

export interface GameData {
  articles: Article[];
  previews: Preview[];
  stats: GameStats;
}

function invalidDayMessage(day: number): string {
  const today = todayDay();
  if (day < MIN_DAY) {
    return `The archive starts at day ${MIN_DAY} (${formatDayDate(MIN_DAY)}).`;
  }
  if (day > today) {
    return `Day ${day} is in the future. Today is day ${today} (${formatDayDate(today)}). New games unlock at midnight, local time.`;
  }
  return `Day ${day} is not available. The server said "Invalid day".`;
}

function validateGameData(data: unknown): GameData {
  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray((data as { articles?: unknown }).articles)
  ) {
    throw new GameError('The server returned an unexpected response.', 'bad-data');
  }

  const raw = data as {
    articles: RawArticle[];
    previews?: Preview[];
    stats?: GameStats;
  };

  const articles = raw.articles.map(buildArticle);
  const previews = Array.isArray(raw.previews) ? raw.previews : [];
  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};

  return { articles, previews, stats };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchGame(
  day: number,
  { timeout = 15000, retries = 1 }: { timeout?: number; retries?: number } = {},
): Promise<GameData> {
  if (!Number.isInteger(day) || day < MIN_DAY) {
    throw new GameError(invalidDayMessage(day), 'invalid-day');
  }

  for (const host of HOSTS) {
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      let response: Response;
      try {
        response = await fetch(`${host}/app/game?day=${day}`, {
          headers: {
            accept: 'application/json',
            'user-agent': USER_AGENT,
          },
          signal: AbortSignal.timeout(timeout),
        });
      } catch {
        if (attempt < retries) {
          await delay(350);
          continue;
        }
        break;
      }

      if (response.status === 400) {
        let body: { message?: string } | null = null;
        try {
          body = (await response.json()) as { message?: string } | null;
        } catch {
          // Ignore an unreadable error body.
        }
        throw new GameError(
          body?.message === 'Invalid day'
            ? invalidDayMessage(day)
            : `The server said: ${body?.message ?? 'Bad request'}.`,
          'invalid-day',
        );
      }

      if (!response.ok) {
        if (response.status >= 500 && attempt < retries) {
          await delay(350);
          continue;
        }
        break;
      }

      try {
        return validateGameData(await response.json());
      } catch (error) {
        if (error instanceof GameError) throw error;
        break;
      }
    }
  }

  throw new GameError(
    'Could not reach catfishing.net. Check your connection and try again.',
    'network',
  );
}
