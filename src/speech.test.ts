import { describe, expect, it } from "vitest";
import { baseLang, normalizeLang, pickVoice, type VoiceLike } from "./speech";

const v = (lang: string, name: string, localService = true, isDefault = false): VoiceLike => ({
  lang,
  name,
  localService,
  default: isDefault,
});

describe("speech voices", () => {
  it("normalizes Android and browser language tags", () => {
    expect(normalizeLang("it_IT")).toBe("it-it");
    expect(normalizeLang(" pt-BR ")).toBe("pt-br");
    expect(baseLang("it_CH")).toBe("it");
  });

  it("returns nothing when the device has no voice for the language", () => {
    expect(pickVoice([v("en-US", "Samantha"), v("fr-FR", "Thomas")], "it")).toBeUndefined();
    expect(pickVoice([], "it")).toBeUndefined();
  });

  it("prefers the usual region for a bare language code", () => {
    const voices = [v("it-CH", "Swiss"), v("it-IT", "Alice"), v("en-US", "Samantha")];
    expect(pickVoice(voices, "it")?.name).toBe("Alice");
  });

  it("matches old Android underscore tags", () => {
    expect(pickVoice([v("en_US", "English"), v("it_IT", "Italiano")], "it")?.name).toBe("Italiano");
  });

  it("prefers an exact locale when one is asked for", () => {
    const voices = [v("pt-BR", "Luciana"), v("pt-PT", "Joana")];
    expect(pickVoice(voices, "pt-PT")?.name).toBe("Joana");
    expect(pickVoice(voices, "pt")?.name).toBe("Luciana");
  });

  it("prefers offline voices over network ones in the same locale", () => {
    const voices = [v("it-IT", "Google italiano", false), v("it-IT", "Federica", true)];
    expect(pickVoice(voices, "it")?.name).toBe("Federica");
  });

  it("falls back to any voice of the language", () => {
    expect(pickVoice([v("hi-IN", "Lekha")], "hi")?.name).toBe("Lekha");
    expect(pickVoice([v("it-CH", "Swiss")], "it")?.name).toBe("Swiss");
  });
});
