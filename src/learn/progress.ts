/**
 * Learner progress, kept in localStorage (no account needed).
 * Pure functions first, then a tiny store with a React hook.
 */
import { useSyncExternalStore } from "react";
import type { Course, Lesson, Unit } from "../course/types";
import {
  dayFromKey,
  dueCount,
  keyFromDay,
  newCard,
  reviewCard,
  strength,
  type Card,
  type Grade,
} from "./srs";

export interface LessonRecord {
  /** Best score, 0–100. */
  best: number;
  stars: 0 | 1 | 2 | 3;
  attempts: number;
  /** dateKey of the first completion. */
  completed: string;
}

export interface CourseProgress {
  /** Keyed by "unitId/lessonId". */
  lessons: Record<string, LessonRecord>;
  /** Keyed by vocabulary item id. */
  cards: Record<string, Card>;
}

export interface Settings {
  /** XP per day, default 30. */
  dailyGoal: number;
  inputMode: "tiles" | "keyboard";
  /** "" = follow the "I speak" choice. */
  uiLanguage: string;
  /** Play short feedback tones. */
  sound: boolean;
  /** Speak target-language text in exercises automatically. */
  autoplay: boolean;
}

export interface ProgressData {
  version: 1;
  courses: Record<string, CourseProgress>;
  /** XP earned per local day, keyed by dateKey. */
  xp: Record<string, number>;
  settings: Settings;
  lastCourse?: string;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  dailyGoal: 30,
  inputMode: "tiles",
  uiLanguage: "",
  sound: true,
  autoplay: true,
});

export const APP_MARKER = "lingua-aperta";
export const STORAGE_KEY = "lingua-aperta.progress.v1";

/** XP rule: 2 per correct answer, +5 for finishing, +5 more with no mistakes. */
export const XP_PER_CORRECT = 2;
export const XP_FINISH_BONUS = 5;
export const XP_PERFECT_BONUS = 5;

export function lessonKey(unitId: string, lessonId: string): string {
  return `${unitId}/${lessonId}`;
}

export function emptyProgress(): ProgressData {
  return { version: 1, courses: {}, xp: {}, settings: { ...DEFAULT_SETTINGS } };
}

export function emptyCourseProgress(): CourseProgress {
  return { lessons: {}, cards: {} };
}

export function starsFor(scorePct: number): 1 | 2 | 3 {
  if (scorePct >= 90) return 3;
  if (scorePct >= 70) return 2;
  return 1;
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function withCourse(data: ProgressData, courseId: string, course: CourseProgress): ProgressData {
  return { ...data, courses: { ...data.courses, [courseId]: course } };
}

/**
 * Records a finished lesson: keeps the best score and stars, counts the
 * attempt, and adds a review card for each new vocabulary item.
 * Does not add XP (use addXp).
 */
export function completeLesson(
  data: ProgressData,
  courseId: string,
  lessonKey: string,
  scorePct: number,
  itemIds: string[],
  today: number,
  todayKey: string,
): ProgressData {
  const course = data.courses[courseId] ?? emptyCourseProgress();
  const score = clampPct(scorePct);
  const prev = course.lessons[lessonKey];
  const best = Math.max(prev?.best ?? 0, score);
  const record: LessonRecord = {
    best,
    stars: Math.max(prev?.stars ?? 0, starsFor(best)) as LessonRecord["stars"],
    attempts: (prev?.attempts ?? 0) + 1,
    completed: prev?.completed || todayKey,
  };
  let cards = course.cards;
  for (const id of itemIds) {
    if (!cards[id]) {
      if (cards === course.cards) cards = { ...cards };
      // Practice just covered these words, so the first review comes tomorrow.
      cards[id] = { ...newCard(id, today), due: today + 1 };
    }
  }
  return {
    ...withCourse(data, courseId, { lessons: { ...course.lessons, [lessonKey]: record }, cards }),
    lastCourse: courseId,
  };
}

/** Grades one review; creates the card first if the item has none. */
export function applyReview(
  data: ProgressData,
  courseId: string,
  itemId: string,
  grade: Grade,
  today: number,
): ProgressData {
  const course = data.courses[courseId] ?? emptyCourseProgress();
  const card = course.cards[itemId] ?? newCard(itemId, today);
  return withCourse(data, courseId, {
    ...course,
    cards: { ...course.cards, [itemId]: reviewCard(card, grade, today) },
  });
}

export function addXp(data: ProgressData, todayKey: string, amount: number): ProgressData {
  if (!Number.isFinite(amount) || amount <= 0) return data;
  return { ...data, xp: { ...data.xp, [todayKey]: (data.xp[todayKey] ?? 0) + Math.round(amount) } };
}

/** XP for a finished session: 2 per correct answer, +5 for finishing, +5 if there were no mistakes. */
export function xpFor(correct: number, total: number, perfectBonus = true): number {
  if (!(total > 0)) return 0;
  const c = Math.max(0, Math.min(total, Math.floor(correct)));
  return c * XP_PER_CORRECT + XP_FINISH_BONUS + (perfectBonus && c === total ? XP_PERFECT_BONUS : 0);
}

/** Days with any XP count. The current streak runs back from today, or from yesterday if today is not done yet. */
export function streak(data: ProgressData, todayKey: string): { current: number; best: number; doneToday: boolean } {
  const days = new Set<number>();
  for (const [key, xp] of Object.entries(data.xp)) {
    const d = dayFromKey(key);
    if (xp > 0 && Number.isFinite(d)) days.add(d);
  }
  const today = dayFromKey(todayKey);
  const doneToday = days.has(today);
  let current = 0;
  for (let d = doneToday ? today : today - 1; days.has(d); d--) current++;
  let best = 0;
  let run = 0;
  let prev = NaN;
  for (const d of [...days].sort((a, b) => a - b)) {
    run = d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), doneToday };
}

export interface CourseStats {
  lessonsDone: number;
  wordsLearned: number;
  due: number;
  mastered: number;
}

export function courseStats(data: ProgressData, courseId: string, today: number): CourseStats {
  const course = data.courses[courseId];
  if (!course) return { lessonsDone: 0, wordsLearned: 0, due: 0, mastered: 0 };
  const cards = Object.values(course.cards);
  return {
    lessonsDone: Object.keys(course.lessons).length,
    wordsLearned: cards.length,
    due: dueCount(course.cards, today),
    mastered: cards.filter((c) => strength(c, today) === 4).length,
  };
}

/** XP for the last 7 days, oldest first, ending today. */
export function weekXp(data: ProgressData, todayKey: string): { key: string; xp: number }[] {
  const today = dayFromKey(todayKey);
  const out: { key: string; xp: number }[] = [];
  for (let d = today - 6; d <= today; d++) {
    const key = keyFromDay(d);
    out.push({ key, xp: data.xp[key] ?? 0 });
  }
  return out;
}

// ---------- export / import / migration ----------

export function exportProgress(data: ProgressData): string {
  return JSON.stringify({ app: APP_MARKER, ...data }, null, 2);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function readSettings(raw: unknown): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  if (!isObject(raw)) return s;
  if (finite(raw.dailyGoal) && raw.dailyGoal > 0) s.dailyGoal = Math.round(raw.dailyGoal);
  if (raw.inputMode === "tiles" || raw.inputMode === "keyboard") s.inputMode = raw.inputMode;
  if (typeof raw.uiLanguage === "string") s.uiLanguage = raw.uiLanguage;
  if (typeof raw.sound === "boolean") s.sound = raw.sound;
  if (typeof raw.autoplay === "boolean") s.autoplay = raw.autoplay;
  return s;
}

function readLesson(raw: unknown): LessonRecord | undefined {
  if (!isObject(raw) || !finite(raw.best)) return undefined;
  const best = clampPct(raw.best);
  const stars = finite(raw.stars) ? Math.max(0, Math.min(3, Math.round(raw.stars))) : starsFor(best);
  const attempts = finite(raw.attempts) ? Math.max(1, Math.round(raw.attempts)) : 1;
  const completed = typeof raw.completed === "string" && DATE_KEY.test(raw.completed) ? raw.completed : "";
  return { best, stars: stars as LessonRecord["stars"], attempts, completed };
}

function readCard(id: string, raw: unknown): Card | undefined {
  if (!isObject(raw)) return undefined;
  const { due, interval, ease, reps, lapses, last } = raw;
  if (!finite(due) || !finite(interval) || !finite(ease) || !finite(reps)) return undefined;
  return {
    id,
    due: Math.round(due),
    interval: Math.max(0, Math.round(interval)),
    ease: Math.max(1.3, ease),
    reps: Math.max(0, Math.round(reps)),
    lapses: finite(lapses) ? Math.max(0, Math.round(lapses)) : 0,
    last: finite(last) ? Math.round(last) : Math.round(due),
  };
}

function readCourse(raw: unknown): CourseProgress | undefined {
  if (!isObject(raw)) return undefined;
  const course = emptyCourseProgress();
  if (isObject(raw.lessons)) {
    for (const [k, v] of Object.entries(raw.lessons)) {
      const rec = readLesson(v);
      if (rec) course.lessons[k] = rec;
    }
  }
  if (isObject(raw.cards)) {
    for (const [k, v] of Object.entries(raw.cards)) {
      const card = readCard(k, v);
      if (card) course.cards[k] = card;
    }
  }
  return course;
}

/** Turns anything (old or damaged saved data) into valid ProgressData, dropping what cannot be read. */
export function migrate(raw: unknown): ProgressData {
  const data = emptyProgress();
  if (!isObject(raw)) return data;
  if (isObject(raw.courses)) {
    for (const [id, c] of Object.entries(raw.courses)) {
      const course = readCourse(c);
      if (course) data.courses[id] = course;
    }
  }
  if (isObject(raw.xp)) {
    for (const [k, v] of Object.entries(raw.xp)) {
      if (DATE_KEY.test(k) && finite(v) && v > 0) data.xp[k] = Math.round(v);
    }
  }
  data.settings = readSettings(raw.settings);
  if (typeof raw.lastCourse === "string" && raw.lastCourse) data.lastCourse = raw.lastCourse;
  return data;
}

/** Reads an exported progress file. Throws an Error with a readable message when it cannot be used. */
export function importProgress(text: string): ProgressData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file is not a Lingua Aperta progress file (it is not valid JSON).");
  }
  if (!isObject(raw)) throw new Error("This file is not a Lingua Aperta progress file.");
  if (raw.app !== undefined && raw.app !== APP_MARKER) {
    throw new Error("This file comes from a different app, not Lingua Aperta.");
  }
  if (finite(raw.version) && raw.version > 1) {
    throw new Error("This progress file was made by a newer version of Lingua Aperta. Please update the app first.");
  }
  if (raw.app !== APP_MARKER && !isObject(raw.courses) && !isObject(raw.xp)) {
    throw new Error("This file is not a Lingua Aperta progress file.");
  }
  return migrate(raw);
}

// ---------- store ----------

type Listener = () => void;

const listeners = new Set<Listener>();
let cache: ProgressData | undefined;
let storageListenerAttached = false;

function storage(): Storage | undefined {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : undefined;
  } catch {
    return undefined;
  }
}

/** Reads saved progress; falls back to empty progress when nothing (or nothing readable) is saved. */
export function loadProgress(): ProgressData {
  try {
    const text = storage()?.getItem(STORAGE_KEY);
    if (!text) return emptyProgress();
    return migrate(JSON.parse(text));
  } catch {
    return emptyProgress();
  }
}

/** Saves progress. Returns false when storage is unavailable (e.g. private mode or full). */
export function saveProgress(data: ProgressData): boolean {
  try {
    const s = storage();
    if (!s) return false;
    s.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function notify(): void {
  for (const l of [...listeners]) l();
}

function onStorage(e: StorageEvent): void {
  if (e.key === STORAGE_KEY || e.key === null) {
    cache = loadProgress();
    notify();
  }
}

/** Current progress. The same object is returned until progress changes. */
export function getProgress(): ProgressData {
  if (!cache) cache = loadProgress();
  return cache;
}

/** Re-reads progress from storage and notifies subscribers. */
export function reloadProgress(): ProgressData {
  cache = loadProgress();
  notify();
  return cache;
}

/** Calls cb whenever progress changes, in this tab or another one. Returns an unsubscribe function. */
export function subscribe(cb: Listener): () => void {
  listeners.add(cb);
  if (!storageListenerAttached && typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("storage", onStorage);
    storageListenerAttached = true;
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && storageListenerAttached && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      storageListenerAttached = false;
    }
  };
}

/** Applies a change, saves it and notifies subscribers. Returning the same object is a no-op. */
export function updateProgress(fn: (d: ProgressData) => ProgressData): ProgressData {
  const current = getProgress();
  const next = fn(current);
  if (next === current) return current;
  cache = next;
  saveProgress(next);
  notify();
  return next;
}

/** Clears all learning progress but keeps the settings. */
export function resetProgress(): ProgressData {
  return updateProgress((d) => ({ ...emptyProgress(), settings: { ...d.settings } }));
}

/** Replaces all progress (e.g. after importProgress). */
export function replaceProgress(data: ProgressData): ProgressData {
  return updateProgress(() => data);
}

const serverSnapshot = emptyProgress();

/** React hook: the current progress, re-rendering when it changes (in this tab or another). */
export function useProgress(): ProgressData {
  return useSyncExternalStore(subscribe, getProgress, () => serverSnapshot);
}

/** The first lesson of the course the learner hasn't finished, in course order. Undefined when all are done. */
export function nextLesson(
  data: ProgressData,
  course: Course,
): { unit: Unit; lesson: Lesson } | undefined {
  const done = data.courses[course.id]?.lessons ?? {};
  for (const unit of course.unitData)
    for (const lesson of unit.lessons) if (!done[lessonKey(unit.id, lesson.id)]) return { unit, lesson };
  return undefined;
}

/** The lesson after this one in course order, if any. */
export function lessonAfter(course: Course, unitId: string, lessonId: string): { unit: Unit; lesson: Lesson } | undefined {
  const flat = course.unitData.flatMap((unit) => unit.lessons.map((lesson) => ({ unit, lesson })));
  const i = flat.findIndex((x) => x.unit.id === unitId && x.lesson.id === lessonId);
  return i >= 0 ? flat[i + 1] : undefined;
}
