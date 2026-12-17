#!/usr/bin/env node
/**
 * One-off: rewrites the unit title, unit description and lesson titles of
 * existing Tatoeba units (courses/<id>/units/tatoeba-*.json) so they are in
 * the learner's language, using the table in scripts/tatoeba-labels.mjs.
 *
 * The language is the course's "source" in course.json. Only these fields
 * change; vocabulary, exercises and everything else stay as they are. The
 * number at the end of each title ("Everyday sentences 2", "Phrases 3") is kept.
 *
 * Usage:
 *   node scripts/relabel-tatoeba-units.mjs [--courses <dir>] [--dry-run]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { labelsFor } from "./tatoeba-labels.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Replaces everything before a trailing number with `label`, e.g. "Phrases 3" -> "वाक्यांश 3". */
function relabel(title, label, fallbackNumber) {
  const m = /(\d+)\s*$/.exec(String(title ?? ""));
  return `${label} ${m ? m[1] : fallbackNumber}`;
}

/** Returns a relabelled copy of a unit. */
export function relabelUnit(unit, native) {
  const labels = labelsFor(native);
  const unitNumber = Number(/(\d+)$/.exec(unit.id)?.[1] ?? 1);
  return {
    ...unit,
    title: relabel(unit.title, labels.unit, unitNumber),
    description: labels.unitDescription,
    lessons: unit.lessons.map((lesson, i) => ({ ...lesson, title: relabel(lesson.title, labels.lesson, i + 1) })),
  };
}

export function relabelCourses(coursesDir, { dryRun = false } = {}) {
  const changed = [];
  for (const folder of readdirSync(coursesDir, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    const dir = join(coursesDir, folder.name);
    const manifestPath = join(dir, "course.json");
    const unitsDir = join(dir, "units");
    if (!existsSync(manifestPath) || !existsSync(unitsDir)) continue;
    const { source } = JSON.parse(readFileSync(manifestPath, "utf8"));
    for (const name of readdirSync(unitsDir)) {
      if (!name.startsWith("tatoeba-") || !name.endsWith(".json")) continue;
      const path = join(unitsDir, name);
      const before = readFileSync(path, "utf8");
      const after = JSON.stringify(relabelUnit(JSON.parse(before), source), null, 2) + "\n";
      if (after === before) continue;
      changed.push(`${folder.name}/units/${name}`);
      if (!dryRun) writeFileSync(path, after);
    }
  }
  return changed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf("--courses");
  const coursesDir = i >= 0 ? resolve(argv[i + 1]) : join(ROOT, "courses");
  const dryRun = argv.includes("--dry-run");
  const changed = relabelCourses(coursesDir, { dryRun });
  for (const f of changed) console.log(`${dryRun ? "would update" : "updated"} ${f}`);
  console.log(`${changed.length} unit file(s) ${dryRun ? "would change" : "changed"}.`);
}
