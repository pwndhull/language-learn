/**
 * Answer checking for typed and tile answers.
 *
 * Learners should not lose a point for capitals, punctuation, curly
 * apostrophes or extra spaces. Missing accents and small typos count as
 * accepted, but the UI shows the right spelling.
 */

const APOSTROPHES = /[\u2019\u2018`\u00B4\u02BC\u2032']/gu;
/** Invisible format characters (ZWJ, ZWNJ, soft hyphen, BOM...): dropped without splitting words. */
const FORMAT_CHARS = /\p{Cf}/gu;
/** Anything that is not a letter, a combining mark, a number or whitespace. */
const PUNCTUATION = /[^\p{L}\p{M}\p{N}\s]/gu;

/**
 * Canonical form used to compare answers:
 * NFC, lowercase, apostrophes removed ("l'acqua" -> "lacqua"), other
 * punctuation turned into spaces, whitespace collapsed and trimmed.
 * Combining marks are kept, so Devanagari vowel signs and viramas survive.
 */
export function normalizeAnswer(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(APOSTROPHES, "")
    .replace(FORMAT_CHARS, "")
    .replace(PUNCTUATION, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Same as normalizeAnswer, but spaces removed too, so "l acqua" matches "lacqua". */
export function compactAnswer(s: string): string {
  return normalizeAnswer(s).replace(/ /g, "");
}

/**
 * Removes Latin accents (combining marks U+0300–U+036F on Latin letters):
 * "perché" -> "perche". Text in other scripts, such as Devanagari, is left
 * exactly as it is.
 */
export function stripAccents(s: string): string {
  return s.replace(/\p{Script=Latin}\p{M}*/gu, (run) =>
    run.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC"),
  );
}

/** Edit distance (insert, delete, substitute) counted in Unicode code points. */
export function levenshtein(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  if (x.length === 0) return y.length;
  if (y.length === 0) return x.length;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  let cur = new Array<number>(y.length + 1);
  for (let i = 1; i <= x.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[y.length];
}

export type Verdict = "correct" | "accent" | "typo" | "wrong";

export interface CheckResult {
  verdict: Verdict;
  /** The closest accepted answer, as written in the course (for display). */
  expected: string;
}

/** How many typos an answer of this length (in code points) may have. */
export function typoAllowance(answerLength: number): number {
  if (answerLength >= 12) return 2;
  if (answerLength >= 4) return 1;
  return 0;
}

function digits(s: string): string {
  return (s.match(/\p{Nd}/gu) ?? []).join("");
}

/**
 * Checks an answer against all accepted answers.
 * - "correct": same after normalizeAnswer (spaces ignored, so "l acqua" == "l'acqua").
 * - "accent": same once Latin accents are removed ("perche" for "perché").
 * - "typo": within 1 edit for answers of 4+ letters, 2 edits for 12+ letters,
 *   but never when the numbers (digits) differ and never for an empty input.
 * - "wrong": anything else.
 */
export function checkAnswer(input: string, answers: string[]): CheckResult {
  const inNorm = normalizeAnswer(input);
  const inCompact = inNorm.replace(/ /g, "");
  if (answers.length === 0) return { verdict: "wrong", expected: "" };
  if (inCompact === "") return { verdict: "wrong", expected: answers[0] };

  const keys = answers.map((a) => {
    const norm = normalizeAnswer(a);
    const bare = stripAccents(norm);
    return { a, norm, compact: norm.replace(/ /g, ""), bare, bareCompact: bare.replace(/ /g, "") };
  });

  const exact = keys.find((k) => k.norm === inNorm || k.compact === inCompact);
  if (exact) return { verdict: "correct", expected: exact.a };

  const inBare = stripAccents(inNorm);
  const inBareCompact = inBare.replace(/ /g, "");
  const accent = keys.find((k) => k.bare === inBare || k.bareCompact === inBareCompact);
  if (accent) return { verdict: "accent", expected: accent.a };

  let best = keys[0];
  let bestDist = Infinity;
  let typo: (typeof keys)[number] | undefined;
  let typoDist = Infinity;
  for (const k of keys) {
    const dist = Math.min(levenshtein(inBare, k.bare), levenshtein(inBareCompact, k.bareCompact));
    if (dist < bestDist) {
      bestDist = dist;
      best = k;
    }
    const allowed = typoAllowance(Array.from(k.bare).length);
    if (dist <= allowed && dist < typoDist && digits(inBare) === digits(k.bare)) {
      typo = k;
      typoDist = dist;
    }
  }
  if (typo) return { verdict: "typo", expected: typo.a };
  return { verdict: "wrong", expected: best.a };
}

/** True when the answer counts (correct, missing accent or small typo). */
export function isAccepted(r: CheckResult): boolean {
  return r.verdict !== "wrong";
}
