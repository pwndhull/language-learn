/**
 * The Lingua Aperta course format.
 *
 * A course lives in `courses/<id>/`:
 *
 *   courses/it/course.json         -> CourseManifest
 *   courses/it/units/<unit>.json   -> Unit (listed in CourseManifest.units)
 *
 * Adding a new language means adding a new folder with these files.
 * No application code needs to change.
 */

/** BCP 47 style language code, e.g. "it", "es", "pt-BR". */
export type LanguageCode = string;

/** CEFR level of a course or unit. */
export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export const CEFR_LEVELS: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export interface CourseManifest {
  /** Must match the folder name, e.g. "it-en". */
  id: string;
  /** The language being learned. */
  target: LanguageCode;
  /** The language the course is taught in (the learner's language). */
  source: LanguageCode;
  /** English name of the target language, e.g. "Italian". */
  name: string;
  /** Name of the target language in that language, e.g. "Italiano". */
  nativeName: string;
  /** One or two sentences, in the source language. */
  description: string;
  level: CefrLevel;
  /** Emoji or short text shown on the course card. */
  icon?: string;
  /** Unit ids, in learning order. Each must have a file in units/<id>.json. */
  units: string[];
  /** Where the material comes from. Required when content is taken from outside sources. */
  credits?: Credit[];
}

export interface Credit {
  /** Source name, e.g. "Tatoeba". */
  name: string;
  url: string;
  /** License of the material taken from this source, e.g. "CC BY 2.0 FR". */
  license: string;
}

export interface VocabularyItem {
  /** Stable id, unique within the course, e.g. "ciao". Used for review scheduling. */
  id: string;
  /** Word or phrase in the target language. */
  term: string;
  /** Meaning in the source language. Extra accepted meanings go in `alternatives`. */
  translation: string;
  alternatives?: string[];
  /** Part of speech, gender, usage notes, etc. */
  notes?: string;
  /** Path to an audio file relative to the course folder, e.g. "audio/ciao.mp3". */
  audio?: string;
  /** Credit for this item when it comes from an outside source, e.g. "Tatoeba #4567 by alice". */
  attribution?: string;
  /** Link to the original, e.g. the Tatoeba sentence page. */
  sourceUrl?: string;
}

export interface MultipleChoiceExercise {
  type: "multiple-choice";
  prompt: string;
  choices: string[];
  /** Index into `choices`. */
  answer: number;
}

export interface TranslateExercise {
  type: "translate";
  /** Text to translate. */
  prompt: string;
  /** Which direction: into the target language, or into the source language. */
  direction: "to-target" | "to-source";
  /** All accepted answers. Checking ignores case, punctuation and extra spaces. */
  answers: string[];
}

export interface ListenExercise {
  type: "listen";
  /** Text that is spoken (via an audio file, or the browser's speech engine if absent). */
  text: string;
  audio?: string;
  answers: string[];
}

export type Exercise = MultipleChoiceExercise | TranslateExercise | ListenExercise;

export const EXERCISE_TYPES: readonly Exercise["type"][] = ["multiple-choice", "translate", "listen"];

export interface Lesson {
  /** Unique within the unit. */
  id: string;
  title: string;
  /** Optional short explanation (grammar tip, culture note) shown before exercises. Markdown-free plain text. */
  intro?: string;
  vocabulary: VocabularyItem[];
  exercises: Exercise[];
}

export interface Unit {
  /** Must match the file name without .json. */
  id: string;
  title: string;
  description?: string;
  lessons: Lesson[];
}

/** A course with its units loaded, as the app uses it. */
export interface Course extends CourseManifest {
  unitData: Unit[];
}
