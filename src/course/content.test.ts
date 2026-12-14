import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { validateCourse, validateManifest, validateUnit } from "./validate";
import type { CourseManifest, Unit } from "./types";

/**
 * Validates every course in /courses. Run with `npm run validate`.
 * Contributors adding a language only need this to pass.
 */
const root = resolve(__dirname, "../../courses");
const folders = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const readJson = (path: string): unknown => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return { __parseError: `${path}: ${(e as Error).message}` };
  }
};

describe("course content", () => {
  it("has at least one course", () => {
    expect(folders.length).toBeGreaterThan(0);
  });

  for (const folder of folders) {
    it(`courses/${folder} is valid`, () => {
      const errors: string[] = [];
      const manifestPath = join(root, folder, "course.json");
      if (!existsSync(manifestPath)) {
        expect([`courses/${folder}: missing course.json`]).toEqual([]);
        return;
      }
      const manifest = readJson(manifestPath) as CourseManifest;
      errors.push(...validateManifest(manifest, folder));
      const units: Unit[] = [];
      for (const unitId of Array.isArray(manifest.units) ? manifest.units : []) {
        const unitPath = join(root, folder, "units", `${unitId}.json`);
        if (!existsSync(unitPath)) {
          errors.push(`courses/${folder}: unit "${unitId}" is listed but units/${unitId}.json is missing`);
          continue;
        }
        const unit = readJson(unitPath);
        const errs = validateUnit(unit, folder, unitId);
        errors.push(...errs);
        if (errs.length === 0) units.push(unit as Unit);
      }
      if (errors.length === 0) errors.push(...validateCourse(manifest, units));
      expect(errors).toEqual([]);
    });
  }
});
