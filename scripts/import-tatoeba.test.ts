import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import { run } from "./import-tatoeba.mjs";
// @ts-expect-error plain JS module
import { relabelCourses } from "./relabel-tatoeba-units.mjs";
// @ts-expect-error plain JS module
import { TATOEBA_LABELS } from "./tatoeba-labels.mjs";
import { validateManifest, validateUnit } from "../src/course/validate";

const FIXTURES = resolve(__dirname, "fixtures");

interface Vocab {
  term: string;
  translation: string;
  alternatives?: string[];
  notes?: string;
  attribution: string;
}

describe("Tatoeba importer", () => {
  it("builds a valid course with attribution from sample files", () => {
    const out = mkdtempSync(join(tmpdir(), "courses-"));
    const result = run({ data: resolve(__dirname, "fixtures"), learn: "it", native: "en", count: 16, coursesDir: out });
    // 14 usable pairs in the sample, so one full lesson of 8
    expect(result).toEqual({ id: "it-en", sentences: 8, lessons: 1, units: 1 });

    const manifest = JSON.parse(readFileSync(join(out, "it-en/course.json"), "utf8"));
    expect(validateManifest(manifest, "it-en")).toEqual([]);
    expect(manifest.credits).toEqual([{ name: "Tatoeba", url: "https://tatoeba.org", license: "CC BY 2.0 FR" }]);

    expect(readdirSync(join(out, "it-en/units"))).toEqual(["tatoeba-01.json"]);
    const unit = JSON.parse(readFileSync(join(out, "it-en/units/tatoeba-01.json"), "utf8"));
    expect(validateUnit(unit, "it-en", "tatoeba-01")).toEqual([]);

    const words = unit.lessons.flatMap((l: { vocabulary: { term: string }[] }) => l.vocabulary.map((v) => v.term));
    expect(words).not.toContain("Ho 3 gatti."); // sentences with numbers are skipped
    const ciao = unit.lessons[0].vocabulary.find((v: { term: string }) => v.term === "Ciao a tutti.");
    expect(ciao.translation).toBe("Hi everyone.");
    expect(ciao.alternatives).toEqual(["Hello everyone."]);
    expect(ciao.attribution).toBe("Tatoeba #100 by user0; translation #500 by anonymous");
  });

  it("adds sentences through a bridge language after the direct pairs (--via)", () => {
    const out = mkdtempSync(join(tmpdir(), "courses-"));
    const result = run({ data: FIXTURES, learn: "it", native: "hi", via: "eng", count: 8, coursesDir: out });
    // 3 direct Italian-Hindi pairs, the other 5 reached through English
    expect(result).toEqual({ id: "it-hi", sentences: 8, lessons: 1, units: 1, bridged: 5 });

    const manifest = JSON.parse(readFileSync(join(out, "it-hi/course.json"), "utf8"));
    expect(validateManifest(manifest, "it-hi")).toEqual([]);
    const unit = JSON.parse(readFileSync(join(out, "it-hi/units/tatoeba-01.json"), "utf8"));
    expect(validateUnit(unit, "it-hi", "tatoeba-01")).toEqual([]);

    // Labels follow the learner's language (Hindi)
    expect(unit.title).toBe("रोज़मर्रा के वाक्य 1");
    expect(unit.description).toBe(TATOEBA_LABELS.hi.unitDescription);
    expect(unit.lessons[0].title).toBe("वाक्यांश 1");

    const vocab: Vocab[] = unit.lessons[0].vocabulary;
    // Direct pairs first (easiest first), then bridged ones
    expect(vocab.map((v) => v.term)).toEqual([
      "Come stai?",
      "Ciao a tutti.",
      "Sto bene, grazie.",
      "Ho fame.",
      "Dove abiti?",
      "Non capisco.",
      "Buona notte!",
      "Abito a Roma.",
    ]);
    const direct = vocab.slice(0, 3);
    for (const v of direct) {
      expect(v.notes).toBeUndefined();
      expect(v.attribution).not.toContain("via");
    }
    // A direct pair never picks up bridged translations
    expect(vocab[1]).toMatchObject({
      translation: "सबको नमस्ते।",
      attribution: "Tatoeba #100 by user0; translation #900 by hindi1",
    });
    expect(vocab[1].alternatives).toBeUndefined();

    const hungry = vocab[3];
    expect(hungry.translation).toBe("मैं भूखा हूँ।");
    expect(hungry.alternatives).toEqual(["मुझे भूख लगी है।"]);
    expect(hungry.notes).toBe("अंग्रेज़ी के ज़रिए अनुवादित");
    expect(hungry.attribution).toBe(
      "Tatoeba #106 by user0; translation #913 by hindi1, via English translation #506 by anonymous",
    );
    expect(vocab[4].attribution).toBe(
      "Tatoeba #103 by user0; translation #903 by hindi2, via English translation #503 by anonymous",
    );
  });

  it("works through the bridge alone when there is no direct links file", () => {
    const data = mkdtempSync(join(tmpdir(), "tatoeba-"));
    for (const f of readdirSync(FIXTURES)) if (f !== "ita-hin_links.tsv") copyFileSync(join(FIXTURES, f), join(data, f));
    const out = mkdtempSync(join(tmpdir(), "courses-"));
    const result = run({ data, learn: "it", native: "hi", via: "en", count: 8, coursesDir: out });
    expect(result).toEqual({ id: "it-hi", sentences: 8, lessons: 1, units: 1, bridged: 8 });
    const unit = JSON.parse(readFileSync(join(out, "it-hi/units/tatoeba-01.json"), "utf8"));
    const vocab: Vocab[] = unit.lessons[0].vocabulary;
    expect(vocab.every((v) => v.notes === TATOEBA_LABELS.hi.throughEnglish)).toBe(true);
    // "Ciao a tutti." reaches Hindi through English sentence #500
    expect(vocab.find((v) => v.term === "Ciao a tutti.")?.attribution).toContain("via English translation #500");
  });

  it("still needs the direct links file without --via", () => {
    const data = mkdtempSync(join(tmpdir(), "tatoeba-"));
    for (const f of readdirSync(FIXTURES)) if (f !== "ita-hin_links.tsv") copyFileSync(join(FIXTURES, f), join(data, f));
    const out = mkdtempSync(join(tmpdir(), "courses-"));
    expect(() => run({ data, learn: "it", native: "hi", count: 8, coursesDir: out })).toThrow(/ita-hin_links\.tsv/);
  });

  it("relabels existing Tatoeba units in the course's own language", () => {
    const courses = mkdtempSync(join(tmpdir(), "courses-"));
    run({ data: FIXTURES, learn: "it", native: "en", count: 8, coursesDir: courses });
    // Pretend this is an old Portuguese course with English labels
    mkdirSync(join(courses, "it-pt/units"), { recursive: true });
    const manifest = JSON.parse(readFileSync(join(courses, "it-en/course.json"), "utf8"));
    writeFileSync(join(courses, "it-pt/course.json"), JSON.stringify({ ...manifest, id: "it-pt", source: "pt" }));
    const oldUnit = readFileSync(join(courses, "it-en/units/tatoeba-01.json"), "utf8");
    writeFileSync(join(courses, "it-pt/units/tatoeba-01.json"), oldUnit);
    writeFileSync(join(courses, "it-pt/units/01-hand-written.json"), '{"id":"01-hand-written","title":"Keep me"}');

    expect(relabelCourses(courses)).toEqual(["it-pt/units/tatoeba-01.json"]);
    const unit = JSON.parse(readFileSync(join(courses, "it-pt/units/tatoeba-01.json"), "utf8"));
    const before = JSON.parse(oldUnit);
    expect(unit.title).toBe("Frases do dia a dia 1");
    expect(unit.description).toBe(TATOEBA_LABELS.pt.unitDescription);
    expect(unit.lessons[0].title).toBe("Expressões 1");
    // Nothing else changes
    expect(unit.lessons[0].vocabulary).toEqual(before.lessons[0].vocabulary);
    expect(unit.lessons[0].exercises).toEqual(before.lessons[0].exercises);
    expect(readFileSync(join(courses, "it-pt/units/01-hand-written.json"), "utf8")).toContain("Keep me");
    // Running again changes nothing
    expect(relabelCourses(courses)).toEqual([]);
  });

  it("has every label in every language", () => {
    const keys = Object.keys(TATOEBA_LABELS.en).sort();
    for (const code of ["en", "es", "fr", "de", "pt", "hi", "it"]) {
      expect(Object.keys(TATOEBA_LABELS[code]).sort()).toEqual(keys);
      for (const value of Object.values(TATOEBA_LABELS[code])) expect(String(value).trim()).not.toBe("");
    }
  });
});
