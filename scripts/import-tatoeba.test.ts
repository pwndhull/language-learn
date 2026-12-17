import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import { run } from "./import-tatoeba.mjs";
import { validateManifest, validateUnit } from "../src/course/validate";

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
});
