import { CEFR_LEVELS, EXERCISE_TYPES, type CourseManifest, type Unit } from "./types";

/**
 * Checks course files against the format in types.ts and returns a list of
 * human-readable problems. An empty list means the content is valid.
 * Written without dependencies so contributors get clear messages.
 */

type Json = unknown;

const isObj = (v: Json): v is Record<string, Json> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: Json): v is string => typeof v === "string" && v.trim().length > 0;
const isStrArr = (v: Json): v is string[] => Array.isArray(v) && v.every(isStr);

export function validateManifest(data: Json, folder: string): string[] {
  const where = `courses/${folder}/course.json`;
  if (!isObj(data)) return [`${where}: must be a JSON object`];
  const errs: string[] = [];
  for (const key of ["id", "target", "source", "name", "nativeName", "description"]) {
    if (!isStr(data[key])) errs.push(`${where}: "${key}" must be a non-empty string`);
  }
  if (data.id !== folder) errs.push(`${where}: "id" must equal the folder name "${folder}"`);
  if (!CEFR_LEVELS.includes(data.level as never))
    errs.push(`${where}: "level" must be one of ${CEFR_LEVELS.join(", ")}`);
  if (data.credits !== undefined) {
    if (!Array.isArray(data.credits)) errs.push(`${where}: "credits" must be a list`);
    else
      data.credits.forEach((c: Json, i: number) => {
        if (!isObj(c) || !isStr(c.name) || !isStr(c.url) || !isStr(c.license))
          errs.push(`${where}: credits[${i}] needs "name", "url" and "license"`);
      });
  }
  if (!isStrArr(data.units) || data.units.length === 0)
    errs.push(`${where}: "units" must be a non-empty list of unit ids`);
  else if (new Set(data.units).size !== data.units.length)
    errs.push(`${where}: "units" contains duplicates`);
  return errs;
}

export function validateUnit(data: Json, folder: string, unitId: string): string[] {
  const where = `courses/${folder}/units/${unitId}.json`;
  if (!isObj(data)) return [`${where}: must be a JSON object`];
  const errs: string[] = [];
  if (data.id !== unitId) errs.push(`${where}: "id" must equal the file name "${unitId}"`);
  if (!isStr(data.title)) errs.push(`${where}: "title" must be a non-empty string`);
  if (!Array.isArray(data.lessons) || data.lessons.length === 0) {
    errs.push(`${where}: "lessons" must be a non-empty list`);
    return errs;
  }
  const lessonIds = new Set<string>();
  data.lessons.forEach((lesson: Json, i: number) => {
    const at = `${where} lessons[${i}]`;
    if (!isObj(lesson)) return void errs.push(`${at}: must be an object`);
    if (!isStr(lesson.id)) errs.push(`${at}: "id" must be a non-empty string`);
    else if (lessonIds.has(lesson.id)) errs.push(`${at}: duplicate lesson id "${lesson.id}"`);
    else lessonIds.add(lesson.id);
    if (!isStr(lesson.title)) errs.push(`${at}: "title" must be a non-empty string`);
    if (!Array.isArray(lesson.vocabulary)) errs.push(`${at}: "vocabulary" must be a list`);
    else
      lesson.vocabulary.forEach((v: Json, j: number) => {
        const vat = `${at} vocabulary[${j}]`;
        if (!isObj(v)) return void errs.push(`${vat}: must be an object`);
        for (const key of ["id", "term", "translation"])
          if (!isStr(v[key])) errs.push(`${vat}: "${key}" must be a non-empty string`);
        if (v.alternatives !== undefined && !isStrArr(v.alternatives))
          errs.push(`${vat}: "alternatives" must be a list of strings`);
      });
    if (!Array.isArray(lesson.exercises)) errs.push(`${at}: "exercises" must be a list`);
    else
      lesson.exercises.forEach((ex: Json, j: number) => {
        const eat = `${at} exercises[${j}]`;
        if (!isObj(ex)) return void errs.push(`${eat}: must be an object`);
        if (!EXERCISE_TYPES.includes(ex.type as never))
          return void errs.push(`${eat}: "type" must be one of ${EXERCISE_TYPES.join(", ")}`);
        if (ex.type === "multiple-choice") {
          if (!isStr(ex.prompt)) errs.push(`${eat}: "prompt" must be a non-empty string`);
          if (!isStrArr(ex.choices) || ex.choices.length < 2)
            errs.push(`${eat}: "choices" must list at least 2 options`);
          else if (
            typeof ex.answer !== "number" ||
            !Number.isInteger(ex.answer) ||
            ex.answer < 0 ||
            ex.answer >= ex.choices.length
          )
            errs.push(`${eat}: "answer" must be the index of the correct choice`);
        } else if (ex.type === "translate") {
          if (!isStr(ex.prompt)) errs.push(`${eat}: "prompt" must be a non-empty string`);
          if (ex.direction !== "to-target" && ex.direction !== "to-source")
            errs.push(`${eat}: "direction" must be "to-target" or "to-source"`);
          if (!isStrArr(ex.answers) || ex.answers.length === 0)
            errs.push(`${eat}: "answers" must list at least one accepted answer`);
        } else if (ex.type === "listen") {
          if (!isStr(ex.text)) errs.push(`${eat}: "text" must be a non-empty string`);
          if (!isStrArr(ex.answers) || ex.answers.length === 0)
            errs.push(`${eat}: "answers" must list at least one accepted answer`);
        }
      });
  });
  return errs;
}

/** Checks rules that span files, such as vocabulary ids being unique across a course. */
export function validateCourse(manifest: CourseManifest, units: Unit[]): string[] {
  const errs: string[] = [];
  const seen = new Map<string, string>();
  for (const unit of units)
    for (const lesson of unit.lessons)
      for (const v of lesson.vocabulary) {
        const here = `${unit.id}/${lesson.id}`;
        const prev = seen.get(v.id);
        if (prev) errs.push(`courses/${manifest.id}: vocabulary id "${v.id}" used in both ${prev} and ${here}`);
        else seen.set(v.id, here);
      }
  return errs;
}
