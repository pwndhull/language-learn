import { describe, expect, it } from "vitest";
import {
  checkAnswer,
  compactAnswer,
  isAccepted,
  levenshtein,
  normalizeAnswer,
  stripAccents,
  typoAllowance,
} from "./check";

describe("normalizeAnswer", () => {
  it("lowercases, trims and collapses spaces", () => {
    expect(normalizeAnswer("  Ciao,   COME stai?  ")).toBe("ciao come stai");
  });

  it("removes punctuation of all kinds", () => {
    expect(normalizeAnswer("¡Hola! ¿Qué tal?")).toBe("hola qué tal");
    expect(normalizeAnswer("«Buongiorno»… “signora”")).toBe("buongiorno signora");
    expect(normalizeAnswer("twenty-one")).toBe("twenty one");
  });

  it("removes every kind of apostrophe", () => {
    for (const s of ["l'acqua", "l’acqua", "l‘acqua", "l`acqua", "l´acqua"]) {
      expect(normalizeAnswer(s)).toBe("lacqua");
    }
  });

  it("applies NFC so composed and decomposed accents compare equal", () => {
    expect(normalizeAnswer("perche\u0301")).toBe(normalizeAnswer("perché"));
    expect(normalizeAnswer("perche\u0301")).toBe("perch\u00e9");
  });

  it("keeps Devanagari vowel signs and viramas, drops the danda", () => {
    expect(normalizeAnswer("मैं एक माँ हूँ।")).toBe("मैं एक माँ हूँ");
    expect(normalizeAnswer("हम दोनो दोस्त है |")).toBe("हम दोनो दोस्त है");
    expect(normalizeAnswer("क्या")).toBe("क्या");
  });

  it("drops invisible joiners without splitting words", () => {
    expect(normalizeAnswer("क्\u200Dष")).toBe("क्ष");
  });

  it("keeps digits", () => {
    expect(normalizeAnswer("Ho 3 gatti.")).toBe("ho 3 gatti");
  });

  it("compactAnswer also removes spaces", () => {
    expect(compactAnswer("l acqua")).toBe("lacqua");
  });
});

describe("stripAccents", () => {
  it("removes Latin accents", () => {
    expect(stripAccents("perché è così")).toBe("perche e cosi");
    expect(stripAccents("ÀÉÎÕÜ ñ ç")).toBe("AEIOU n c");
    expect(stripAccents("e\u0300")).toBe("e");
  });

  it("leaves Devanagari exactly as it is", () => {
    for (const s of ["मैं एक माँ हूँ।", "शराब की एक बूंद भी मत पियो।", "क्या", "ज़रूर"]) {
      expect(stripAccents(s)).toBe(s);
    }
  });

  it("keeps non-accent letters such as ß", () => {
    expect(stripAccents("Straße")).toBe("Straße");
  });
});

describe("levenshtein", () => {
  it("counts edits", () => {
    expect(levenshtein("", "")).toBe(0);
    expect(levenshtein("abc", "")).toBe(3);
    expect(levenshtein("", "ab")).toBe(2);
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("ciao", "ciao")).toBe(0);
    expect(levenshtein("ciao", "caio")).toBe(2);
  });

  it("counts code points, not UTF-16 units", () => {
    expect(levenshtein("😀a", "😀b")).toBe(1);
  });
});

describe("typoAllowance", () => {
  it("grows with answer length", () => {
    expect(typoAllowance(3)).toBe(0);
    expect(typoAllowance(4)).toBe(1);
    expect(typoAllowance(11)).toBe(1);
    expect(typoAllowance(12)).toBe(2);
  });
});

describe("checkAnswer", () => {
  it("accepts exact answers ignoring case and punctuation", () => {
    expect(checkAnswer("ciao!", ["Ciao"])).toEqual({ verdict: "correct", expected: "Ciao" });
    expect(checkAnswer("  io BEVO l'acqua ", ["Io bevo l'acqua."]).verdict).toBe("correct");
  });

  it("matches any accepted answer and reports the one matched", () => {
    expect(checkAnswer("hi", ["Hello", "Hi"])).toEqual({ verdict: "correct", expected: "Hi" });
  });

  it("treats apostrophe variants and spacing as equal", () => {
    expect(checkAnswer("l’acqua", ["l'acqua"]).verdict).toBe("correct");
    expect(checkAnswer("l acqua", ["l'acqua"]).verdict).toBe("correct");
    expect(checkAnswer("lacqua", ["l'acqua"]).verdict).toBe("correct");
    expect(checkAnswer("l'acqua", ["l acqua"]).verdict).toBe("correct");
  });

  it("returns accent for a missing or wrong accent", () => {
    expect(checkAnswer("perche", ["Perché?"])).toEqual({ verdict: "accent", expected: "Perché?" });
    expect(checkAnswer("e", ["è"]).verdict).toBe("accent");
    expect(checkAnswer("caffe", ["caffè"]).verdict).toBe("accent");
    expect(checkAnswer("perchè", ["perché"]).verdict).toBe("accent");
  });

  it("prefers correct over accent when both answers exist", () => {
    expect(checkAnswer("e", ["è", "e"])).toEqual({ verdict: "correct", expected: "e" });
  });

  it("matches Hindi exactly, with or without the danda", () => {
    expect(checkAnswer("मैं एक माँ हूँ", ["मैं एक माँ हूँ।"]).verdict).toBe("correct");
    expect(checkAnswer("मुझे दूध चाहिए।", ["मुझे दूध चाहिए।"]).verdict).toBe("correct");
  });

  it("does not treat a different Devanagari vowel sign as an accent", () => {
    // माँ (with chandrabindu) vs मा: one mark, a typo at most, never "accent" or "correct".
    const r = checkAnswer("मैं एक मा हूँ", ["मैं एक माँ हूँ"]);
    expect(r.verdict).toBe("typo");
    expect(checkAnswer("मैं", ["में"]).verdict).toBe("wrong");
  });

  it("allows one typo from 4 characters", () => {
    expect(checkAnswer("caio", ["ciao"]).verdict).toBe("wrong"); // swap = 2 edits
    expect(checkAnswer("cia", ["ciao"]).verdict).toBe("typo");
    expect(checkAnswer("cizo", ["ciao"]).verdict).toBe("typo");
    expect(checkAnswer("ca", ["casa"]).verdict).toBe("wrong");
  });

  it("allows no typo under 4 characters", () => {
    expect(checkAnswer("si", ["sì"]).verdict).toBe("accent");
    expect(checkAnswer("so", ["sì"]).verdict).toBe("wrong");
    expect(checkAnswer("tra", ["tre"]).verdict).toBe("wrong");
  });

  it("allows two typos from 12 characters, one below", () => {
    // "buongiornoo" is 10 letters: 2 typos are too many
    expect(checkAnswer("bongiornoo", ["buongiorno"]).verdict).toBe("wrong");
    expect(checkAnswer("bongiorno", ["buongiorno"]).verdict).toBe("typo");
    // 12+ letters
    expect(checkAnswer("arivederci tuti", ["arrivederci tutti"]).verdict).toBe("typo");
    expect(checkAnswer("arivederci tut", ["arrivederci tutti"]).verdict).toBe("wrong");
  });

  it("does not count accents as typos on top of a typo", () => {
    expect(checkAnswer("perch", ["perché"]).verdict).toBe("typo");
  });

  it("never accepts a changed number as a typo", () => {
    expect(checkAnswer("ho 4 gatti", ["ho 3 gatti"]).verdict).toBe("wrong");
    expect(checkAnswer("ho 3 gati", ["ho 3 gatti"]).verdict).toBe("typo");
    expect(checkAnswer("sono le 10", ["sono le 1"]).verdict).toBe("wrong");
  });

  it("never accepts an empty input", () => {
    expect(checkAnswer("", ["a"])).toEqual({ verdict: "wrong", expected: "a" });
    expect(checkAnswer("  ?! ", ["ciao"]).verdict).toBe("wrong");
  });

  it("reports the closest answer for wrong and typo verdicts", () => {
    expect(checkAnswer("buonasera", ["Ciao", "Buona sera!"]).verdict).toBe("correct");
    expect(checkAnswer("buona serra", ["Ciao", "Buona sera!"])).toEqual({ verdict: "typo", expected: "Buona sera!" });
    expect(checkAnswer("grazie mille", ["Ciao", "Grazie"]).expected).toBe("Grazie");
    expect(checkAnswer("arrivederla", ["arrivederci", "arrivederla?"]).expected).toBe("arrivederla?");
  });

  it("handles no answers", () => {
    expect(checkAnswer("x", [])).toEqual({ verdict: "wrong", expected: "" });
  });

  it("isAccepted is true for everything but wrong", () => {
    expect(isAccepted({ verdict: "correct", expected: "" })).toBe(true);
    expect(isAccepted({ verdict: "accent", expected: "" })).toBe(true);
    expect(isAccepted({ verdict: "typo", expected: "" })).toBe(true);
    expect(isAccepted({ verdict: "wrong", expected: "" })).toBe(false);
  });
});
