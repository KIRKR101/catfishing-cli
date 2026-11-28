import { RESULT, formatScore, type Answer } from './game.js';

export interface EmojiSet {
  correct: string;
  close: string;
  incorrect: string;
  skipped: string;
  notShown: string;
}

export const EMOJI_SETS: Record<string, EmojiSet> = {
  default: {
    correct: '🐈',
    close: '🥚',
    incorrect: '🐟',
    skipped: '🐟',
    notShown: '⚫',
  },
  halloween: {
    correct: '👻',
    close: '🎃',
    incorrect: '⚰️',
    skipped: '⚰️',
    notShown: '⚫',
  },
  christmas: {
    correct: '🎅🏻',
    close: '🥕',
    incorrect: '❄️',
    skipped: '❄️',
    notShown: '⚫',
  },
  eurovision: {
    correct: '💃',
    close: '🪩',
    incorrect: '0️⃣',
    skipped: '0️⃣',
    notShown: '⚫',
  },
};

export function emojiSetFor(name: string | undefined): EmojiSet {
  if (!name) return EMOJI_SETS.default;
  return EMOJI_SETS[name] ?? EMOJI_SETS.default;
}

export function emojiRows(answers: readonly Answer[], setName = 'default'): string[] {
  const set = emojiSetFor(setName);
  const symbols = answers
    .slice(0, 10)
    .map((answer) => set[answer.result] ?? set.notShown);
  return [symbols.slice(0, 5).join(''), symbols.slice(5, 10).join('')].filter(
    Boolean,
  );
}

export function shareText({
  day,
  answers,
  score,
  setName = 'default',
  link = 'catfishing.net',
}: {
  day: number;
  answers: readonly Answer[];
  score: number;
  corrects?: number;
  closes?: number;
  link?: string;
  setName?: string;
}): string {
  const playable = answers.filter(
    (answer) => answer.result !== RESULT.NOT_SHOWN,
  ).length;
  const total = playable || answers.length || 10;
  const rows = emojiRows(answers, setName);
  const heading = `#${day} - ${formatScore(score)}/${total}${score >= total ? ' 🎉' : ''}`;
  return [link, heading, ...rows].join('\n');
}
