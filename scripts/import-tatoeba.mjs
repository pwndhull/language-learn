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
 *   node scripts/import-tatoeba.mjs --data <dir> --learn it --native en [--count 160]
 *
 * <dir> must hold these files from https://downloads.tatoeba.org/exports/per_language/
 * (decompress them with `bunzip2` first):
 *   <learn3>_sentences_detailed.tsv     e.g. ita_sentences_detailed.tsv
 *   <native3>_sentences_detailed.tsv    e.g. eng_sentences_detailed.tsv
 *   <learn3>-<native3>_links.tsv        e.g. ita-eng_links.tsv
 *
 * Writes courses/<learn>-<native>/units/tatoeba-NN.json and creates or
 * updates courses/<learn>-<native>/course.json. Hand-written units in the
 * course are kept; only tatoeba-* units are replaced.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

function lang(code) {
  const l = LANGS.find((x) => x.code === code);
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

/** Picks short, distinct sentences that have translations, easiest first. */
export function selectSentences(learn, native, links, learnCode, count) {
  const seen = new Set();
  const picked = [];
  const candidates = [...links.keys()]
    .map((id) => learn.get(id))
    .filter((s) => s && isShort(s.text, learnCode) && !/\d/.test(s.text))
    .sort((a, b) => charCount(a.text) - charCount(b.text) || Number(a.id) - Number(b.id));
  for (const s of candidates) {
    const key = s.text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const translations = links
      .get(s.id)
      .map((id) => native.get(id))
      .sort((a, b) => charCount(a.text) - charCount(b.text));
    picked.push({ ...s, translations });
    if (picked.length >= count) break;
  }
  return picked;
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

export function buildLesson(sentences, index, labels) {
  const vocabulary = sentences.map((s) => {
    const [main, ...rest] = s.translations;
    const item = {
      id: `tatoeba-${s.id}`,
      term: s.text,
      translation: main.text,
      attribution: `Tatoeba #${s.id} by ${s.user}; translation #${main.id} by ${main.user}`,
      sourceUrl: `https://tatoeba.org/en/sentences/show/${s.id}`,
    };
    const alternatives = rest.slice(0, 3).map((t) => t.text);
    if (alternatives.length) item.alternatives = alternatives;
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

export function run({ data, learn, native, count, coursesDir = join(ROOT, "courses") }) {
  const L = lang(learn);
  const N = lang(native);
  const file = (name) => {
    const p = join(data, name);
    if (!existsSync(p)) throw new Error(`Missing ${p}. See the usage notes at the top of this script.`);
    return p;
  };
  const learnSentences = readSentences(file(`${L.tatoeba}_sentences_detailed.tsv`));
  const nativeSentences = readSentences(file(`${N.tatoeba}_sentences_detailed.tsv`));
  const links = readLinks(file(`${L.tatoeba}-${N.tatoeba}_links.tsv`), learnSentences, nativeSentences);
  const picked = selectSentences(learnSentences, nativeSentences, links, learn, count);
  if (picked.length < LESSON_SIZE) throw new Error(`Only ${picked.length} usable sentence pairs for ${learn}-${native}.`);

  const id = `${learn}-${native}`;
  const dir = join(coursesDir, id);
  const unitsDir = join(dir, "units");
  mkdirSync(unitsDir, { recursive: true });
  for (const f of readdirSync(unitsDir)) if (f.startsWith("tatoeba-")) rmSync(join(unitsDir, f));

  const lessons = [];
  for (let i = 0; i + LESSON_SIZE <= picked.length; i += LESSON_SIZE)
    lessons.push(buildLesson(picked.slice(i, i + LESSON_SIZE), lessons.length, { lesson: "Phrases" }));
  const unitIds = [];
  for (let u = 0; u * LESSONS_PER_UNIT < lessons.length; u++) {
    const unitId = `tatoeba-${String(u + 1).padStart(2, "0")}`;
    unitIds.push(unitId);
    const unit = {
      id: unitId,
      title: `Everyday sentences ${u + 1}`,
      description: `Short, real sentences with translations by Tatoeba contributors.`,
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
  return { id, sentences: lessons.length * LESSON_SIZE, lessons: lessons.length, units: unitIds.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.data || !args.learn || !args.native) {
    console.error("Usage: node scripts/import-tatoeba.mjs --data <dir> --learn it --native en [--count 160]");
    process.exit(1);
  }
  const r = run(args);
  console.log(`${r.id}: ${r.sentences} sentences in ${r.lessons} lessons, ${r.units} units`);
}
