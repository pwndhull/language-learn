import { describe, expect, it } from "vitest";
import type { Course, Lesson, VocabularyItem } from "../course/types";
import { normalizeAnswer } from "./check";
import { newCard, type Card } from "./srs";
import {
  allVocabulary,
  buildPractice,
  buildReview,
  chooseMeaning,
  findItemIds,
  fromExercise,
  makeTiles,
  seededRng,
  shuffle,
  typeMeaning,
  wordsOf,
  type ChoiceQuestion,
  type Question,
} from "./session";

const v = (id: string, term: string, translation: string, alternatives?: string[]): VocabularyItem => ({
  id,
  term,
  translation,
  ...(alternatives ? { alternatives } : {}),
});

const lesson1: Lesson = {
  id: "greetings",
  title: "Greetings",
  vocabulary: [
    v("ciao", "ciao", "hello", ["hi", "bye"]),
    v("buongiorno", "buongiorno", "good morning"),
    v("grazie", "grazie", "thank you", ["thanks"]),
    v("prego", "prego", "you're welcome"),
    v("acqua", "l'acqua", "the water"),
    v("perche", "perché", "why"),
  ],
  exercises: [
    { type: "multiple-choice", prompt: "How do you say “hello”?", choices: ["grazie", "ciao", "prego"], answer: 1 },
    { type: "translate", prompt: "Thank you!", direction: "to-target", answers: ["Grazie!", "Grazie mille!"] },
    { type: "translate", prompt: "Buongiorno!", direction: "to-source", answers: ["Good morning!"] },
    { type: "listen", text: "Bevo l'acqua.", answers: ["Bevo l'acqua."], audio: "audio/acqua.mp3" },
  ],
};

const lesson2: Lesson = {
  id: "food",
  title: "Food",
  vocabulary: [
    v("pane", "il pane", "the bread"),
    v("vino", "il vino", "the wine"),
    v("mela", "la mela", "the apple"),
    v("latte", "il latte", "the milk"),
    v("ciao", "ciao", "hello"), // duplicate id in a later lesson
  ],
  exercises: [],
};

const course: Course = {
  id: "it-en",
  target: "it",
  source: "en",
  name: "Italian",
  nativeName: "Italiano",
  description: "Test course",
  level: "A1",
  units: ["u1", "u2"],
  unitData: [
    { id: "u1", title: "Unit 1", lessons: [lesson1] },
    { id: "u2", title: "Unit 2", lessons: [lesson2] },
  ],
};

function expectValidChoice(q: ChoiceQuestion, correct: string) {
  expect(q.choices[q.answer]).toBe(correct);
  expect(q.choices.filter((c) => c === correct)).toHaveLength(1);
  const keys = q.choices.map(normalizeAnswer);
  expect(new Set(keys).size).toBe(keys.length);
}

describe("rng and shuffle", () => {
  it("seededRng is deterministic and in [0,1)", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    const xs = Array.from({ length: 100 }, () => a());
    expect(Array.from({ length: 100 }, () => b())).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(seededRng(1)()).not.toBe(seededRng(2)());
  });

  it("shuffle keeps the items and does not mutate", () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(src, seededRng(3));
    expect(out.slice().sort()).toEqual(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffle(src, seededRng(3))).toEqual(out);
    expect(shuffle([], seededRng(1))).toEqual([]);
  });
});

describe("makeTiles", () => {
  it("splits the answer into words, trims punctuation, keeps case", () => {
    expect(wordsOf("Bevo l'acqua, grazie!")).toEqual(["Bevo", "l'acqua", "grazie"]);
    const tiles = makeTiles("Io bevo l'acqua.", [], seededRng(1));
    expect(tiles.slice().sort()).toEqual(["Io", "bevo", "l'acqua"].sort());
  });

  it("adds up to `extra` distractors that are not answer words", () => {
    const tiles = makeTiles("il pane", ["Il vino", "la mela", "PANE", "il latte"], seededRng(5), 3);
    expect(tiles).toHaveLength(5);
    expect(tiles.filter((t) => normalizeAnswer(t) === "pane")).toEqual(["pane"]);
    expect(tiles.filter((t) => normalizeAnswer(t) === "il")).toEqual(["il"]);
    const distractors = tiles.filter((t) => t !== "il" && t !== "pane");
    expect(new Set(distractors.map(normalizeAnswer)).size).toBe(distractors.length);
  });

  it("keeps repeated answer words and respects extra = 0", () => {
    expect(makeTiles("no no no", ["sì"], seededRng(1), 0)).toEqual(["no", "no", "no"]);
  });

  it("is deterministic", () => {
    const pool = ["il vino", "la mela", "il latte", "il pane"];
    expect(makeTiles("una mela", pool, seededRng(9))).toEqual(makeTiles("una mela", pool, seededRng(9)));
  });
});

describe("allVocabulary and findItemIds", () => {
  it("lists every item once with its place", () => {
    const all = allVocabulary(course);
    expect(all).toHaveLength(10);
    expect(all.find((e) => e.item.id === "ciao")).toMatchObject({ unitId: "u1", lessonId: "greetings" });
    expect(all.find((e) => e.item.id === "pane")).toMatchObject({ unitId: "u2", lessonId: "food" });
  });

  it("finds terms as whole words", () => {
    expect(findItemIds(["Bevo l’acqua."], lesson1.vocabulary)).toEqual(["acqua"]);
    expect(findItemIds(["Ciao, grazie!"], lesson1.vocabulary)).toEqual(["ciao", "grazie"]);
    expect(findItemIds(["ciaone"], lesson1.vocabulary)).toEqual([]);
  });
});

describe("fromExercise", () => {
  it("multiple-choice becomes a custom choice question in the target language", () => {
    const q = fromExercise(lesson1.exercises[0], course, lesson1.vocabulary, seededRng(1));
    expect(q.kind).toBe("choice");
    if (q.kind !== "choice") return;
    expect(q.instruction).toBe("custom");
    expect(q.promptLang).toBe("en");
    expect(q.choicesLang).toBe("it");
    expect(q.speakPrompt).toBe(false);
    expectValidChoice(q, "ciao");
    expect(q.choices).toHaveLength(3);
    expect(q.itemIds).toEqual(["ciao"]);
  });

  it("guesses source-language choices when they are not course terms", () => {
    const q = fromExercise(
      { type: "multiple-choice", prompt: "What does “grazie” mean?", choices: ["thanks", "hello", "thanks!"], answer: 0 },
      course,
      lesson1.vocabulary,
      seededRng(2),
    ) as ChoiceQuestion;
    expect(q.choicesLang).toBe("en");
    expectValidChoice(q, "thanks");
    expect(q.choices).toHaveLength(2); // "thanks!" duplicates the answer
    expect(q.itemIds).toEqual(["grazie"]);
  });

  it("translate to-target: source prompt, target answers and tiles", () => {
    const q = fromExercise(lesson1.exercises[1], course, lesson1.vocabulary, seededRng(1));
    expect(q).toMatchObject({
      kind: "type",
      instruction: "translate-to-target",
      promptLang: "en",
      answerLang: "it",
      speakPrompt: false,
      answers: ["Grazie!", "Grazie mille!"],
      itemIds: ["grazie"],
    });
    if (q.kind === "type") expect(q.tiles).toContain("Grazie");
  });

  it("translate to-source: target prompt is spoken", () => {
    const q = fromExercise(lesson1.exercises[2], course, lesson1.vocabulary, seededRng(1));
    expect(q).toMatchObject({
      kind: "type",
      instruction: "translate-to-source",
      promptLang: "it",
      answerLang: "en",
      speakPrompt: true,
      itemIds: ["buongiorno"],
    });
    if (q.kind === "type") {
      expect(q.tiles).toEqual(expect.arrayContaining(["Good", "morning"]));
      expect(q.tiles.length).toBeGreaterThan(2);
    }
  });

  it("listen keeps text, audio and answers", () => {
    const q = fromExercise(lesson1.exercises[3], course, lesson1.vocabulary, seededRng(1));
    expect(q).toMatchObject({
      kind: "listen",
      instruction: "listen",
      text: "Bevo l'acqua.",
      lang: "it",
      audio: "audio/acqua.mp3",
      answers: ["Bevo l'acqua."],
      itemIds: ["acqua"],
    });
    if (q.kind === "listen") expect(q.tiles).toEqual(expect.arrayContaining(["Bevo", "l'acqua"]));
  });
});

describe("generated questions", () => {
  it("chooseMeaning: 4 distinct choices, never an alternative meaning as a distractor", () => {
    const pool = [
      v("ciao", "ciao", "hello", ["hi"]),
      v("salve", "salve", "hi"),
      v("a", "a", "one"),
      v("b", "b", "two"),
      v("c", "c", "three"),
    ];
    for (let seed = 0; seed < 20; seed++) {
      const q = chooseMeaning(pool[0], course, [pool], seededRng(seed));
      expectValidChoice(q, "hello");
      expect(q.choices).toHaveLength(4);
      expect(q.choices).not.toContain("hi");
      expect(q).toMatchObject({ promptLang: "it", choicesLang: "en", speakPrompt: true, instruction: "choose-meaning" });
    }
  });

  it("typeMeaning accepts the translation and alternatives", () => {
    const q = typeMeaning(lesson1.vocabulary[0], course, lesson1.vocabulary, seededRng(1));
    expect(q.answers).toEqual(["hello", "hi", "bye"]);
    expect(q.speakPrompt).toBe(true);
  });
});

describe("buildPractice", () => {
  const kinds = (qs: Question[]) => qs.map((q) => q.kind);

  it("includes file exercises, a match and choose-meaning for uncovered words", () => {
    const qs = buildPractice(lesson1, course, seededRng(7));
    // 4 file exercises + 1 match + uncovered: prego, perche (ciao, grazie, buongiorno, acqua covered)
    expect(qs).toHaveLength(7);
    expect(kinds(qs).filter((k) => k === "match")).toHaveLength(1);
    const generated = qs.filter((q) => q.kind === "choice" && q.instruction === "choose-meaning");
    expect(generated.flatMap((q) => q.itemIds).sort()).toEqual(["perche", "prego"]);
  });

  it("puts choices and matching before typing and listening", () => {
    for (let seed = 0; seed < 10; seed++) {
      const ks = kinds(buildPractice(lesson1, course, seededRng(seed)));
      const firstHard = ks.findIndex((k) => k === "type" || k === "listen");
      expect(ks.slice(firstHard).every((k) => k === "type" || k === "listen")).toBe(true);
    }
  });

  it("every choice contains its answer exactly once with no duplicates", () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const q of buildPractice(lesson1, course, seededRng(seed))) {
        if (q.kind !== "choice") continue;
        expect(q.answer).toBeGreaterThanOrEqual(0);
        const keys = q.choices.map(normalizeAnswer);
        expect(new Set(keys).size).toBe(keys.length);
        if (q.instruction === "choose-meaning") expect(q.choices.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("match pairs are distinct and at most 5", () => {
    const q = buildPractice(lesson1, course, seededRng(3)).find((x) => x.kind === "match");
    expect(q?.kind).toBe("match");
    if (q?.kind !== "match") return;
    expect(q.pairs.length).toBe(5);
    expect(new Set(q.pairs.map((p) => p.id)).size).toBe(5);
    expect(q.itemIds).toEqual(q.pairs.map((p) => p.id));
    expect(q.targetLang).toBe("it");
    expect(q.sourceLang).toBe("en");
  });

  it("respects maxQuestions, dropping generated questions first", () => {
    const qs = buildPractice(lesson1, course, seededRng(1), { maxQuestions: 5 });
    expect(qs).toHaveLength(5);
    expect(qs.filter((q) => q.kind === "choice" && q.instruction === "choose-meaning")).toHaveLength(0);
    expect(buildPractice(lesson1, course, seededRng(1), { maxQuestions: 3 })).toHaveLength(3);
  });

  it("caps at 14 by default", () => {
    const many: Lesson = {
      id: "big",
      title: "Big",
      vocabulary: Array.from({ length: 30 }, (_, i) => v(`w${i}`, `parola${i}`, `word ${i}`)),
      exercises: [],
    };
    const big: Course = { ...course, unitData: [{ id: "u", title: "U", lessons: [many] }] };
    expect(buildPractice(many, big, seededRng(1))).toHaveLength(14);
  });

  it("skips the match question for lessons with fewer than 3 words", () => {
    const small: Lesson = { ...lesson2, id: "s", vocabulary: lesson2.vocabulary.slice(0, 2) };
    const qs = buildPractice(small, course, seededRng(1));
    expect(kinds(qs)).toEqual(["choice", "choice"]);
    for (const q of qs) if (q.kind === "choice") expect(q.choices.length).toBeGreaterThanOrEqual(3); // course distractors
  });

  it("is deterministic for a seed", () => {
    expect(buildPractice(lesson1, course, seededRng(11))).toEqual(buildPractice(lesson1, course, seededRng(11)));
  });
});

describe("buildReview", () => {
  const T = 20000;
  const all = allVocabulary(course).map((e) => e.item);
  const card = (id: string, interval: number, due = T): Card =>
    interval === 0 ? newCard(id, due) : { ...newCard(id, T), interval, reps: 3, due };

  it("picks the question kind by word strength", () => {
    const items = [all[0], all[1], all[2], all[3], all[4]];
    const cards: Record<string, Card> = {
      ciao: card("ciao", 0),
      buongiorno: card("buongiorno", 1),
      grazie: card("grazie", 3),
      prego: card("prego", 7),
      acqua: card("acqua", 30),
    };
    const qs = buildReview(items, cards, course, all, seededRng(1), T);
    const byId = Object.fromEntries(qs.map((q) => [q.itemIds[0], q]));
    expect(byId.ciao).toMatchObject({ kind: "choice", instruction: "choose-meaning" });
    expect(byId.buongiorno).toMatchObject({ kind: "choice", instruction: "choose-meaning" });
    expect(byId.grazie).toMatchObject({ kind: "choice", instruction: "choose-term", promptLang: "en", choicesLang: "it" });
    expect(byId.prego).toMatchObject({ kind: "type", instruction: "translate-to-target", answers: ["prego"] });
    expect(byId.acqua).toMatchObject({ kind: "listen", text: "l'acqua", answers: ["l'acqua"] });
    for (const q of qs) {
      expect(q.itemIds).toHaveLength(1);
      if (q.kind === "choice") {
        expectValidChoice(q, q.instruction === "choose-term" ? all.find((i) => i.id === q.itemIds[0])!.term : all.find((i) => i.id === q.itemIds[0])!.translation);
        expect(q.choices).toHaveLength(4);
      }
      if (q.kind === "type") expect(q.tiles).toContain("prego");
    }
  });

  it("orders by most overdue and caps at 20", () => {
    const items = Array.from({ length: 25 }, (_, i) => v(`w${i}`, `parola${i}`, `word ${i}`));
    const cards: Record<string, Card> = {};
    items.forEach((it, i) => (cards[it.id] = card(it.id, 1, T - i)));
    const qs = buildReview(items, cards, course, items, seededRng(1), T);
    expect(qs).toHaveLength(20);
    expect(qs[0].itemIds).toEqual(["w24"]);
    expect(qs[19].itemIds).toEqual(["w5"]);
  });

  it("treats items without a card as new", () => {
    const qs = buildReview([all[5]], {}, course, all, seededRng(1), T);
    expect(qs[0]).toMatchObject({ kind: "choice", instruction: "choose-meaning", itemIds: ["perche"] });
  });

  it("is deterministic", () => {
    const cards = { ciao: card("ciao", 3), pane: card("pane", 30) };
    const a = buildReview(all, cards, course, all, seededRng(4), T);
    expect(buildReview(all, cards, course, all, seededRng(4), T)).toEqual(a);
  });
});
