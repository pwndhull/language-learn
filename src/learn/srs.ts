/**
 * Spaced repetition (a light SM-2). Days are whole numbers counted in the
 * learner's local time zone, so "due today" flips at local midnight.
 */

export type Grade = "again" | "hard" | "good" | "easy";

export interface Card {
  id: string;
  /** Day number when the card is next due. */
  due: number;
  /** Current interval in days (0 = new or just lapsed). */
  interval: number;
  /** Ease factor, starts at 2.5, never below 1.3. */
  ease: number;
  /** Successful reviews in a row. */
  reps: number;
  /** Times the card was forgotten. */
  lapses: number;
  /** Day number of the last review (or of creation). */
  last: number;
}

export const MIN_EASE = 1.3;
export const START_EASE = 2.5;
export const MAX_INTERVAL = 365;
const DAY_MS = 86_400_000;

/** Whole days since 1970-01-01 in the device's local time zone. */
export function dayNumber(date: Date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

/** Local date as "YYYY-MM-DD". */
export function dateKey(date: Date = new Date()): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Day number for a "YYYY-MM-DD" key (NaN when the key is not a date). */
export function dayFromKey(key: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return NaN;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS);
}

/** "YYYY-MM-DD" key for a day number (inverse of dayFromKey). */
export function keyFromDay(day: number): string {
  const d = new Date(day * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function newCard(id: string, today: number): Card {
  return { id, due: today, interval: 0, ease: START_EASE, reps: 0, lapses: 0, last: today };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Schedules the next review.
 * - again: forgotten; interval 0, due tomorrow, ease −0.2.
 * - hard: interval ×1.2 (at least 1 day), ease −0.15.
 * - good: 1 day, then 3 days, then interval × ease (always at least one day longer).
 * - easy: the good interval ×1.3 (at least one day longer than good), ease +0.15.
 * Intervals are capped at 365 days.
 */
export function reviewCard(card: Card, grade: Grade, today: number): Card {
  if (grade === "again") {
    return {
      ...card,
      interval: 0,
      due: today + 1,
      ease: round2(Math.max(MIN_EASE, card.ease - 0.2)),
      reps: 0,
      lapses: card.lapses + 1,
      last: today,
    };
  }
  let interval: number;
  let ease = card.ease;
  if (grade === "hard") {
    interval = Math.max(1, Math.round(card.interval * 1.2));
    ease = Math.max(MIN_EASE, ease - 0.15);
  } else {
    const good =
      card.reps === 0 ? 1 : card.reps === 1 ? 3 : Math.max(card.interval + 1, Math.round(card.interval * card.ease));
    if (grade === "good") {
      interval = good;
    } else {
      interval = Math.max(good + 1, Math.round(good * 1.3));
      ease = ease + 0.15;
    }
  }
  interval = Math.min(MAX_INTERVAL, interval);
  return {
    ...card,
    interval,
    due: today + interval,
    ease: round2(ease),
    reps: card.reps + 1,
    last: today,
  };
}

export function isDue(card: Card, today: number): boolean {
  return card.due <= today;
}

export function dueCount(cards: Record<string, Card>, today: number): number {
  let n = 0;
  for (const c of Object.values(cards)) if (isDue(c, today)) n++;
  return n;
}

/**
 * How well a word is known, for strength bars:
 * 0 new or just forgotten, 1 interval < 3 days, 2 < 7 days, 3 < 21 days, 4 21+ days.
 * A card overdue by more than its own interval drops one level (never below 1).
 */
export function strength(card: Card, today: number): 0 | 1 | 2 | 3 | 4 {
  if (card.reps === 0 || card.interval <= 0) return 0;
  let s: 1 | 2 | 3 | 4 = card.interval >= 21 ? 4 : card.interval >= 7 ? 3 : card.interval >= 3 ? 2 : 1;
  if (today - card.due > card.interval && s > 1) s = (s - 1) as 1 | 2 | 3;
  return s;
}
