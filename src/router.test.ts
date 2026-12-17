import { describe, expect, it } from "vitest";
import { href, parseRoute } from "./router";

describe("router", () => {
  it("parses routes", () => {
    expect(parseRoute("")).toEqual({ name: "home" });
    expect(parseRoute("#/")).toEqual({ name: "home" });
    expect(parseRoute("#/course/it-en")).toEqual({ name: "course", courseId: "it-en" });
    expect(parseRoute(href.lesson("it-en", "01-greetings", "hello-goodbye"))).toEqual({
      name: "lesson",
      courseId: "it-en",
      unitId: "01-greetings",
      lessonId: "hello-goodbye",
    });
    expect(parseRoute(href.practice("it-en", "u", "l"))).toEqual({
      name: "practice",
      courseId: "it-en",
      unitId: "u",
      lessonId: "l",
    });
    expect(parseRoute(href.review("it-hi"))).toEqual({ name: "review", courseId: "it-hi" });
    expect(parseRoute(href.notes("it-hi"))).toEqual({ name: "notes", courseId: "it-hi" });
    expect(parseRoute(href.words("it-hi"))).toEqual({ name: "words", courseId: "it-hi" });
    expect(parseRoute(href.reviewHome())).toEqual({ name: "review-home" });
    expect(parseRoute(href.progress())).toEqual({ name: "progress" });
    expect(parseRoute(href.settings())).toEqual({ name: "settings" });
    expect(parseRoute(href.about())).toEqual({ name: "about" });
    expect(parseRoute("#/nope")).toEqual({ name: "not-found" });
    expect(parseRoute("#/course/it-en/u/l/zzz")).toEqual({ name: "not-found" });
  });
});
