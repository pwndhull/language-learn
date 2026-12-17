import { describe, expect, it } from "vitest";
import { en } from "./en";
import { locales, pickUiLanguage, translate } from "./index";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("interface translations", () => {
  for (const [code, messages] of Object.entries(locales)) {
    it(`${code} has every key with the same {placeholders}`, () => {
      const problems: string[] = [];
      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        const text = messages[key];
        if (typeof text !== "string" || !text.trim()) problems.push(`${code}: missing "${key}"`);
        else if (placeholders(text).join() !== placeholders(en[key]).join())
          problems.push(`${code}: "${key}" must use ${placeholders(en[key]).map((p) => `{${p}}`).join(" ") || "no placeholders"}`);
      }
      for (const key of Object.keys(messages)) if (!(key in en)) problems.push(`${code}: unknown key "${key}"`);
      expect(problems).toEqual([]);
    });
  }

  it("fills in placeholders", () => {
    expect(translate("en", "home.start", { name: "Italian" })).toBe("Start Italian");
  });

  it("picks the interface language", () => {
    expect(pickUiLanguage("", "es", "en")).toBe("es");
    expect(pickUiLanguage("hi", "es", "en")).toBe("hi");
    expect(pickUiLanguage("", null, "xx")).toBe("en");
    expect(pickUiLanguage("", "zz", "fr")).toBe("fr");
  });
});
