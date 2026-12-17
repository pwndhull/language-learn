#!/usr/bin/env node
/**
 * Builds a Lingua Aperta course from Tatoeba sentence data.
 *
 * Tatoeba (https://tatoeba.org) is a collection of sentences and human
 * translations in hundreds of languages, released under CC BY 2.0 FR.
 * Every generated item keeps the sentence ids and contributor names, as the
 * license requires.
 *
 * Usage:
 *   node scripts/import-tatoeba.mjs --data <dir> --learn it --native en [--count 160] [--via en]
 *
 * <dir> must hold these files from https://downloads.tatoeba.org/exports/per_language/
 * (decompress them with `bunzip2` first; scripts/download-tatoeba.sh does both):
 *   <learn3>_sentences_detailed.tsv     e.g. ita_sentences_detailed.tsv
 *   <native3>_sentences_detailed.tsv    e.g. eng_sentences_detailed.tsv
 *   <learn3>-<native3>_links.tsv        e.g. ita-eng_links.tsv
 *
 * --via <lang> (pivot): when there are few direct translations, sentences are
 * also linked through a bridge language, usually English. Extra files:
 *   <via3>_sentences_detailed.tsv       e.g. eng_sentences_detailed.tsv
 *   <learn3>-<via3>_links.tsv           e.g. ita-eng_links.tsv
 *   <via3>-<native3>_links.tsv          e.g. eng-hin_links.tsv (hin-eng_links.tsv also works)
 * Direct pairs come first; bridged pairs fill up the rest. Bridged items credit
 * the bridge sentence too and carry a note such as "Translated through English".
 * With --via, the direct links file is optional.
 *
 * Writes courses/<learn>-<native>/units/tatoeba-NN.json and creates or
 * updates courses/<learn>-<native>/course.json. Hand-written units in the
 * course are kept; only tatoeba-* units are replaced.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { labelsFor, pivotNote } from "./tatoeba-labels.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = JSON.parse(readFileSync(join(ROOT, "src/course/languages.json"), "utf8")).languages;

const LESSON_SIZE = 8;
const LESSONS_PER_UNIT = 5;

export function parseArgs(argv) {
  const args = { count: 160 };
  for (let i = 0; i < argv.length; i += 2) args[argv[i].replace(/^--/, "")] = argv[i + 1];
  args.count = Number(args.count);
  return args;
}

/** Finds a language by app code ("it") or Tatoeba code ("ita"). */
function lang(code) {
  const l = LANGS.find((x) => x.code === code) ?? LANGS.find((x) => x.tatoeba === code);
  if (!l) throw new Error(`Unknown language "${code}". Add it to src/course/languages.json.`);
  return l;
}

/** Reads a sentences_detailed.tsv into Map<id, {id, text, user}>. */
export function readSentences(path) {
  const map = new Map();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    const [id, , text, user] = line.split("\t");
    if (!text) continue;
    map.set(id, { id, text: text.trim(), user: !user || user === "\\N" ? "anonymous" : user });
  }
  return map;
}

/** Reads a links.tsv into Map<learnId, nativeId[]>, keeping only ids present in both maps. */
export function readLinks(path, learn, native) {
  const map = new Map();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    let [a, b] = line.split("\t");
    if (!learn.has(a) && learn.has(b)) [a, b] = [b, a];
    if (!learn.has(a) || !native.has(b)) continue;
    if (!map.has(a)) map.set(a, []);
    if (!map.get(a).includes(b)) map.get(a).push(b);
  }
  return map;
}

const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;
const charCount = (s) => [...s].length;
/** Languages written without spaces get a character limit instead of a word limit. */
const isShort = (s, code) =>
  ["ja", "zh"].includes(code) ? charCount(s) >= 2 && charCount(s) <= 12 : wordCount(s) >= 2 && wordCount(s) <= 6;

/** Lowercased text without punctuation, used to skip near-duplicate sentences. */
const textKey = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");

/**
 * Picks short, distinct sentences that have translations, easiest first.
 *
 * Options (used by the pivot path):
 *   seen     Set of text keys already used; updated in place.
 *   exclude  Set of learn sentence ids to skip.
 *   bridgeOf (learnId, nativeId) => bridge sentence the translation was reached through.
 */
export function selectSentences(learn, native, links, learnCode, count, options = {}) {
  const { seen = new Set(), exclude = new Set(), bridgeOf } = options;
  const picked = [];
  if (count <= 0) return picked;
  const candidates = [...links.keys()]
    .filter((id) => !exclude.has(id))
    .map((id) => learn.get(id))
    .filter((s) => s && isShort(s.text, learnCode) && !/\d/.test(s.text))
    .sort((a, b) => charCount(a.text) - charCount(b.text) || Number(a.id) - Number(b.id));
  for (const s of candidates) {
    const key = textKey(s.text);
    if (seen.has(key)) continue;
    seen.add(key);
    const translations = links
      .get(s.id)
      .map((id) => {
        const t = native.get(id);
        const via = bridgeOf?.(s.id, id);
        return via ? { ...t, via } : t;
      })
      .sort((a, b) => charCount(a.text) - charCount(b.text));
    picked.push({ ...s, translations });
    if (picked.length >= count) break;
  }
  return picked;
}

/**
 * Links learn sentences to native sentences through a bridge language.
 * Returns { links: Map<learnId, nativeId[]>, bridgeOf(learnId, nativeId) }.
 * Learn sentences in `exclude` (those with direct translations) are skipped.
 */
export function pivotLinks(learnToBridge, bridgeToNative, bridge, exclude = new Set()) {
  const links = new Map();
  const bridges = new Map();
  for (const [learnId, bridgeIds] of learnToBridge) {
    if (exclude.has(learnId)) continue;
    for (const bridgeId of [...bridgeIds].sort((a, b) => Number(a) - Number(b))) {
      for (const nativeId of bridgeToNative.get(bridgeId) ?? []) {
        if (!links.has(learnId)) links.set(learnId, []);
        const list = links.get(learnId);
        if (list.includes(nativeId)) continue;
        list.push(nativeId);
        bridges.set(`${learnId}>${nativeId}`, bridge.get(bridgeId));
      }
    }
  }
  return { links, bridgeOf: (learnId, nativeId) => bridges.get(`${learnId}>${nativeId}`) };
}

/** Small deterministic shuffle so re-running the importer gives the same files. */
function shuffle(items, seed) {
  const a = [...items];
  let x = Number(seed) % 2147483647 || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 48271) % 2147483647;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * labels: { lesson } plus, for bridged items, { bridgeName, pivotNote }.
 */
export function buildLesson(sentences, index, labels) {
  const vocabulary = sentences.map((s) => {
    const [main, ...rest] = s.translations;
    let attribution = `Tatoeba #${s.id} by ${s.user}; translation #${main.id} by ${main.user}`;
    if (main.via)
      attribution += `, via ${labels.bridgeName ?? "English"} translation #${main.via.id} by ${main.via.user}`;
    const item = {
      id: `tatoeba-${s.id}`,
      term: s.text,
      translation: main.text,
      attribution,
      sourceUrl: `https://tatoeba.org/en/sentences/show/${s.id}`,
    };
    const alternatives = rest.slice(0, 3).map((t) => t.text);
    if (alternatives.length) item.alternatives = alternatives;
    if (main.via) item.notes = labels.pivotNote ?? "Translated through English";
    return item;
  });
  const exercises = sentences.map((s, i) => {
    const answersSource = s.translations.map((t) => t.text);
    switch (i % 4) {
      case 0: {
        const distractors = sentences.filter((o) => o.id !== s.id).slice(0, 2).map((o) => o.translations[0].text);
        const choices = shuffle([answersSource[0], ...distractors], s.id);
        return { type: "multiple-choice", prompt: `"${s.text}"`, choices, answer: choices.indexOf(answersSource[0]) };
      }
      case 1:
        return { type: "translate", prompt: s.text, direction: "to-source", answers: answersSource };
      case 2:
        return { type: "translate", prompt: s.translations[0].text, direction: "to-target", answers: [s.text] };
      default:
        return { type: "listen", text: s.text, answers: [s.text] };
    }
  });
  return { id: `phrases-${index + 1}`, title: `${labels.lesson} ${index + 1}`, vocabulary, exercises };
}

export function run({ data, learn, native, count, via, coursesDir = join(ROOT, "courses") }) {
  const L = lang(learn);
  const N = lang(native);
  const B = via ? lang(via) : null;
  if (B && (B.code === L.code || B.code === N.code))
    throw new Error(`--via must be a third language, not "${via}".`);
  count = Number(count) || 160;
  const path = (name) => join(data, name);
  const file = (...names) => {
    const found = names.map(path).find((p) => existsSync(p));
    if (!found) throw new Error(`Missing ${path(names[0])}. See the usage notes at the top of this script.`);
    return found;
  };
  const learnSentences = readSentences(file(`${L.tatoeba}_sentences_detailed.tsv`));
  const nativeSentences = readSentences(file(`${N.tatoeba}_sentences_detailed.tsv`));
  const directNames = [`${L.tatoeba}-${N.tatoeba}_links.tsv`, `${N.tatoeba}-${L.tatoeba}_links.tsv`];
  const hasDirect = directNames.some((n) => existsSync(path(n)));
  const links =
    hasDirect || !B ? readLinks(file(...directNames), learnSentences, nativeSentences) : new Map();
  const seen = new Set();
  const picked = selectSentences(learnSentences, nativeSentences, links, learn, count, { seen });
  const direct = picked.length;

  if (B && picked.length < count) {
    const bridgeSentences = readSentences(file(`${B.tatoeba}_sentences_detailed.tsv`));
    const learnToBridge = readLinks(
      file(`${L.tatoeba}-${B.tatoeba}_links.tsv`, `${B.tatoeba}-${L.tatoeba}_links.tsv`),
      learnSentences,
      bridgeSentences,
    );
    const bridgeToNative = readLinks(
      file(`${B.tatoeba}-${N.tatoeba}_links.tsv`, `${N.tatoeba}-${B.tatoeba}_links.tsv`),
      bridgeSentences,
      nativeSentences,
    );
    const exclude = new Set(links.keys());
    const pivot = pivotLinks(learnToBridge, bridgeToNative, bridgeSentences, exclude);
    picked.push(
      ...selectSentences(learnSentences, nativeSentences, pivot.links, learn, count - picked.length, {
        seen,
        exclude,
        bridgeOf: pivot.bridgeOf,
      }),
    );
  }
  if (picked.length < LESSON_SIZE) throw new Error(`Only ${picked.length} usable sentence pairs for ${learn}-${native}.`);

  const id = `${learn}-${native}`;
  const dir = join(coursesDir, id);
  const unitsDir = join(dir, "units");
  mkdirSync(unitsDir, { recursive: true });
  for (const f of readdirSync(unitsDir)) if (f.startsWith("tatoeba-")) rmSync(join(unitsDir, f));

  const labels = labelsFor(native);
  const lessonLabels = {
    lesson: labels.lesson,
    bridgeName: B?.name,
    pivotNote: B ? pivotNote(native, B.code, B.name) : undefined,
  };
  const lessons = [];
  for (let i = 0; i + LESSON_SIZE <= picked.length; i += LESSON_SIZE)
    lessons.push(buildLesson(picked.slice(i, i + LESSON_SIZE), lessons.length, lessonLabels));
  const unitIds = [];
  for (let u = 0; u * LESSONS_PER_UNIT < lessons.length; u++) {
    const unitId = `tatoeba-${String(u + 1).padStart(2, "0")}`;
    unitIds.push(unitId);
    const unit = {
      id: unitId,
      title: `${labels.unit} ${u + 1}`,
      description: labels.unitDescription,
      lessons: lessons.slice(u * LESSONS_PER_UNIT, (u + 1) * LESSONS_PER_UNIT),
    };
    writeFileSync(join(unitsDir, `${unitId}.json`), JSON.stringify(unit, null, 2) + "\n");
  }

  const manifestPath = join(dir, "course.json");
  const existing = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
  const credit = { name: "Tatoeba", url: "https://tatoeba.org", license: "CC BY 2.0 FR" };
  const manifest = existing ?? {
    id,
    target: learn,
    source: native,
    name: L.name,
    nativeName: L.nativeName,
    description: `Learn ${L.name} from ${N.name} with short, real sentences translated by people.`,
    level: "A1",
    icon: L.icon,
    units: [],
  };
  manifest.units = [...manifest.units.filter((u) => !u.startsWith("tatoeba-")), ...unitIds];
  manifest.credits = [...(manifest.credits ?? []).filter((c) => c.name !== "Tatoeba"), credit];
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const sentences = lessons.length * LESSON_SIZE;
  const result = { id, sentences, lessons: lessons.length, units: unitIds.length };
  if (B) result.bridged = Math.max(0, sentences - direct);
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.data || !args.learn || !args.native) {
    console.error(
      "Usage: node scripts/import-tatoeba.mjs --data <dir> --learn it --native en [--count 160] [--via en]",
    );
    process.exit(1);
  }
  const r = run(args);
  const bridged = r.bridged ? ` (${r.bridged} through ${lang(args.via).name})` : "";
  console.log(`${r.id}: ${r.sentences} sentences${bridged} in ${r.lessons} lessons, ${r.units} units`);
}
