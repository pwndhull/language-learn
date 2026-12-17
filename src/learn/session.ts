/**
 * Builds the questions for a lesson practice or a review session.
 * Everything is deterministic for a given random number generator.
 */
import type { Course, Exercise, Lesson, VocabularyItem } from "../course/types";
import { normalizeAnswer } from "./check";
import { strength, type Card } from "./srs";

export type Instruction =
  | "custom"
  | "choose-meaning"
  | "choose-term"
  | "translate-to-target"
  | "translate-to-source"
  | "listen"
  | "match";

export interface ChoiceQuestion {
  kind: "choice";
  instruction: Instruction;
  prompt: string;
  promptLang: string;
  speakPrompt: boolean;
  choices: string[];
  choicesLang: string;
  /** Index into choices. */
  answer: number;
  itemIds: string[];
}

export interface TypeQuestion {
  kind: "type";
  instruction: Instruction;
  prompt: string;
  promptLang: string;
  speakPrompt: boolean;
  answers: string[];
  answerLang: string;
  tiles: string[];
  itemIds: string[];
}

export interface ListenQuestion {
  kind: "listen";
  instruction: "listen";
  text: string;
  lang: string;
  /** Audio file relative to the course folder, when the exercise has one. */
  audio?: string;
  answers: string[];
  tiles: string[];
  itemIds: string[];
}

export interface MatchQuestion {
  kind: "match";
  instruction: "match";
  pairs: { id: string; term: string; meaning: string }[];
  targetLang: string;
  sourceLang: string;
  itemIds: string[];
}

export type Question = ChoiceQuestion | TypeQuestion | ListenQuestion | MatchQuestion;

/** Returns numbers in [0, 1). */
export type Rng = () => number;

/** Small, fast seeded generator (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const EDGE_PUNCT = /^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu;

/** Splits text into word tiles: whitespace-separated, punctuation trimmed from each end, case kept. */
export function wordsOf(text: string): string[] {
  return text
    .split(/\s+/u)
    .map((w) => w.replace(EDGE_PUNCT, ""))
    .filter((w) => w.length > 0);
}

/**
 * Word tiles for building an answer: the answer's words plus up to `extra`
 * distractor words (taken from the pool, never equal to an answer word), shuffled.
 */
export function makeTiles(answer: string, distractorPool: string[], rng: Rng, extra = 3): string[] {
  const words = wordsOf(answer);
  const seen = new Set(words.map(normalizeAnswer));
  const candidates: string[] = [];
  for (const text of distractorPool) {
    for (const w of wordsOf(text)) {
      const key = normalizeAnswer(w);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      candidates.push(w);
    }
  }
  const distractors = shuffle(candidates, rng).slice(0, Math.max(0, extra));
  return shuffle([...words, ...distractors], rng);
}

/** Every vocabulary item in the course with where it is taught (first occurrence of each id). */
export function allVocabulary(course: Course): { item: VocabularyItem; unitId: string; lessonId: string }[] {
  const out: { item: VocabularyItem; unitId: string; lessonId: string }[] = [];
  const ids = new Set<string>();
  for (const unit of course.unitData) {
    for (const lesson of unit.lessons) {
      for (const item of lesson.vocabulary) {
        if (ids.has(item.id)) continue;
        ids.add(item.id);
        out.push({ item, unitId: unit.id, lessonId: lesson.id });
      }
    }
  }
  return out;
}

/** Ids of the vocabulary items whose term is, or appears as whole words inside, any of the texts. */
export function findItemIds(texts: string[], vocab: VocabularyItem[]): string[] {
  const hay = texts.map((t) => ` ${normalizeAnswer(t)} `);
  const ids: string[] = [];
  for (const item of vocab) {
    const term = normalizeAnswer(item.term);
    if (!term) continue;
    if (hay.some((h) => h.includes(` ${term} `)) && !ids.includes(item.id)) ids.push(item.id);
  }
  return ids;
}

/**
 * Picks up to `count` distractors from candidates (in order of preference,
 * shuffled within each group), skipping anything equal to an excluded text
 * or to an earlier pick (by normalizeAnswer).
 */
function pickDistractors(groups: string[][], exclude: string[], count: number, rng: Rng): string[] {
  const seen = new Set(exclude.map(normalizeAnswer));
  const out: string[] = [];
  for (const group of groups) {
    for (const c of shuffle(group, rng)) {
      if (out.length >= count) return out;
      const key = normalizeAnswer(c);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
  }
  return out;
}

/** Shuffles the correct answer in with the distractors. */
function choiceSet(correct: string, distractors: string[], rng: Rng): { choices: string[]; answer: number } {
  const choices = shuffle([correct, ...distractors], rng);
  return { choices, answer: choices.indexOf(correct) };
}

function others(item: VocabularyItem, pool: VocabularyItem[]): VocabularyItem[] {
  const term = normalizeAnswer(item.term);
  return pool.filter((v) => v.id !== item.id && normalizeAnswer(v.term) !== term);
}

function meaningsOf(item: VocabularyItem): string[] {
  return [item.translation, ...(item.alternatives ?? [])];
}

/**
 * "What does <term> mean?" — target-language prompt, choices in the source language.
 * `pools` are distractor sources in order of preference (e.g. lesson, then course).
 */
export function chooseMeaning(item: VocabularyItem, course: Course, pools: VocabularyItem[][], rng: Rng): ChoiceQuestion {
  const groups = pools.map((p) => others(item, p).map((v) => v.translation));
  const { choices, answer } = choiceSet(item.translation, pickDistractors(groups, meaningsOf(item), 3, rng), rng);
  return {
    kind: "choice",
    instruction: "choose-meaning",
    prompt: item.term,
    promptLang: course.target,
    speakPrompt: true,
    choices,
    choicesLang: course.source,
    answer,
    itemIds: [item.id],
  };
}

/** "Which is <meaning>?" — source-language prompt, choices in the target language. */
export function chooseTerm(item: VocabularyItem, course: Course, pools: VocabularyItem[][], rng: Rng): ChoiceQuestion {
  const meanings = new Set(meaningsOf(item).map(normalizeAnswer));
  const groups = pools.map((p) =>
    others(item, p)
      .filter((v) => !meanings.has(normalizeAnswer(v.translation)))
      .map((v) => v.term),
  );
  const { choices, answer } = choiceSet(item.term, pickDistractors(groups, [item.term], 3, rng), rng);
  return {
    kind: "choice",
    instruction: "choose-term",
    prompt: item.translation,
    promptLang: course.source,
    speakPrompt: false,
    choices,
    choicesLang: course.target,
    answer,
    itemIds: [item.id],
  };
}

/** Type (or build from tiles) the target-language term for a meaning. */
export function typeTerm(item: VocabularyItem, course: Course, pool: VocabularyItem[], rng: Rng): TypeQuestion {
  return {
    kind: "type",
    instruction: "translate-to-target",
    prompt: item.translation,
    promptLang: course.source,
    speakPrompt: false,
    answers: [item.term],
    answerLang: course.target,
    tiles: makeTiles(item.term, others(item, pool).map((v) => v.term), rng),
    itemIds: [item.id],
  };
}

/** Type (or build from tiles) the meaning of a target-language term. */
export function typeMeaning(item: VocabularyItem, course: Course, pool: VocabularyItem[], rng: Rng): TypeQuestion {
  return {
    kind: "type",
    instruction: "translate-to-source",
    prompt: item.term,
    promptLang: course.target,
    speakPrompt: true,
    answers: meaningsOf(item),
    answerLang: course.source,
    tiles: makeTiles(item.translation, others(item, pool).map((v) => v.translation), rng),
    itemIds: [item.id],
  };
}

/** Write what you hear. */
export function listenTerm(item: VocabularyItem, course: Course, pool: VocabularyItem[], rng: Rng): ListenQuestion {
  return {
    kind: "listen",
    instruction: "listen",
    text: item.term,
    lang: course.target,
    ...(item.audio ? { audio: item.audio } : {}),
    answers: [item.term],
    tiles: makeTiles(item.term, others(item, pool).map((v) => v.term), rng),
    itemIds: [item.id],
  };
}

const MIN_POOL_WORDS = 8;

/** Lesson texts first; course texts added when the lesson alone has too few words. */
function tilePool(lessonTexts: string[], courseTexts: string[]): string[] {
  const words = new Set(lessonTexts.flatMap(wordsOf).map(normalizeAnswer));
  return words.size >= MIN_POOL_WORDS ? lessonTexts : [...lessonTexts, ...courseTexts];
}

/** Turns an exercise from a course file into a question. `vocab` is the lesson's vocabulary. */
export function fromExercise(ex: Exercise, course: Course, vocab: VocabularyItem[], rng: Rng): Question {
  const courseVocab = allVocabulary(course).map((e) => e.item);
  const targetPool = () => tilePool(vocab.map((v) => v.term), courseVocab.map((v) => v.term));
  const sourcePool = () => tilePool(vocab.map((v) => v.translation), courseVocab.map((v) => v.translation));

  if (ex.type === "multiple-choice") {
    const correct = ex.choices[ex.answer] ?? "";
    const distractors = pickDistractors(
      [ex.choices.filter((_, i) => i !== ex.answer)],
      [correct],
      Math.max(0, ex.choices.length - 1),
      rng,
    );
    const { choices, answer } = choiceSet(correct, distractors, rng);
    const terms = new Set(courseVocab.map((v) => normalizeAnswer(v.term)));
    const allTerms = choices.length > 0 && choices.every((c) => terms.has(normalizeAnswer(c)));
    return {
      kind: "choice",
      instruction: "custom",
      prompt: ex.prompt,
      promptLang: course.source,
      speakPrompt: false,
      choices,
      choicesLang: allTerms ? course.target : course.source,
      answer,
      itemIds: findItemIds([ex.prompt, correct], vocab),
    };
  }

  if (ex.type === "translate") {
    const toTarget = ex.direction === "to-target";
    return {
      kind: "type",
      instruction: toTarget ? "translate-to-target" : "translate-to-source",
      prompt: ex.prompt,
      promptLang: toTarget ? course.source : course.target,
      speakPrompt: !toTarget,
      answers: ex.answers.slice(),
      answerLang: toTarget ? course.target : course.source,
      tiles: makeTiles(ex.answers[0] ?? "", toTarget ? targetPool() : sourcePool(), rng),
      itemIds: findItemIds([ex.prompt, ...ex.answers], vocab),
    };
  }

  return {
    kind: "listen",
    instruction: "listen",
    text: ex.text,
    lang: course.target,
    ...(ex.audio ? { audio: ex.audio } : {}),
    answers: ex.answers.slice(),
    tiles: makeTiles(ex.answers[0] ?? ex.text, targetPool(), rng),
    itemIds: findItemIds([ex.text, ...ex.answers], vocab),
  };
}

/** A match-the-pairs question with up to `max` items whose terms and meanings are all distinct. */
export function matchQuestion(items: VocabularyItem[], course: Course, rng: Rng, max = 5): MatchQuestion | undefined {
  const terms = new Set<string>();
  const meanings = new Set<string>();
  const pairs: MatchQuestion["pairs"] = [];
  for (const item of shuffle(items, rng)) {
    if (pairs.length >= max) break;
    const t = normalizeAnswer(item.term);
    const m = normalizeAnswer(item.translation);
    if (!t || !m || terms.has(t) || meanings.has(m)) continue;
    terms.add(t);
    meanings.add(m);
    pairs.push({ id: item.id, term: item.term, meaning: item.translation });
  }
  if (pairs.length < 2) return undefined;
  return {
    kind: "match",
    instruction: "match",
    pairs,
    targetLang: course.target,
    sourceLang: course.source,
    itemIds: pairs.map((p) => p.id),
  };
}

const isEasy = (q: Question) => q.kind === "choice" || q.kind === "match";

/**
 * Questions for practising a lesson: the lesson's own exercises, one
 * match-the-pairs question (lessons with 3+ words), and "choose the meaning"
 * questions for words no exercise covers. Easy questions (choices, matching)
 * come first, typing and listening later. Capped at maxQuestions (default 14);
 * generated questions are dropped before the lesson's own exercises.
 */
export function buildPractice(lesson: Lesson, course: Course, rng: Rng, opts?: { maxQuestions?: number }): Question[] {
  const max = Math.max(1, Math.floor(opts?.maxQuestions ?? 14));
  const courseVocab = allVocabulary(course).map((e) => e.item);

  let fileQs = lesson.exercises.map((ex) => fromExercise(ex, course, lesson.vocabulary, rng));
  const covered = new Set(fileQs.flatMap((q) => q.itemIds));

  const match = lesson.vocabulary.length >= 3 ? matchQuestion(lesson.vocabulary, course, rng) : undefined;
  const fixed = match ? 1 : 0;

  if (fileQs.length + fixed > max) {
    fileQs = shuffle(fileQs, rng).slice(0, Math.max(0, max - fixed));
  }
  const room = max - fixed - fileQs.length;
  const uncovered = lesson.vocabulary.filter((v) => !covered.has(v.id));
  const generated = shuffle(uncovered, rng)
    .slice(0, Math.max(0, room))
    .map((item) => chooseMeaning(item, course, [lesson.vocabulary, courseVocab], rng));

  const easy = shuffle([...fileQs.filter(isEasy), ...generated], rng);
  const hard = shuffle(fileQs.filter((q) => !isEasy(q)), rng);
  if (match) easy.splice(Math.min(2, easy.length), 0, match);
  return [...easy, ...hard].slice(0, max);
}

const MAX_REVIEW = 20;

/**
 * Questions for reviewing words: one per item (at most 20, most overdue first).
 * The kind depends on how well the word is known: strength 0–1 choose the meaning,
 * 2 choose the term, 3 type the term, 4 write what you hear.
 */
export function buildReview(
  items: VocabularyItem[],
  cards: Record<string, Card>,
  course: Course,
  allVocab: VocabularyItem[],
  rng: Rng,
  today: number,
): Question[] {
  const overdue = (item: VocabularyItem) => {
    const c = cards[item.id];
    return c ? today - c.due : 0;
  };
  const ordered = items
    .map((item, i) => ({ item, i, o: overdue(item) }))
    .sort((a, b) => b.o - a.o || a.i - b.i)
    .slice(0, MAX_REVIEW)
    .map((e) => e.item);

  return ordered.map((item) => {
    const card = cards[item.id];
    const s = card ? strength(card, today) : 0;
    if (s <= 1) return chooseMeaning(item, course, [allVocab], rng);
    if (s === 2) return chooseTerm(item, course, [allVocab], rng);
    if (s === 3) return typeTerm(item, course, allVocab, rng);
    return listenTerm(item, course, allVocab, rng);
  });
}
