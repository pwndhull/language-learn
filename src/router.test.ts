import { describe, expect, it } from "vitest";
import { href, parseRoute } from "./router";

describe("router", () => {
  it("parses routes", () => {
    expect(parseRoute("")).toEqual({ name: "home" });
    expect(parseRoute("#/course/it-en")).toEqual({ name: "course", courseId: "it-en" });
    expect(parseRoute(href.lesson("it-en", "01-greetings", "hello-goodbye"))).toEqual({
      name: "lesson",
      courseId: "it-en",
      unitId: "01-greetings",
      lessonId: "hello-goodbye",
    });
    expect(parseRoute("#/nope")).toEqual({ name: "not-found" });
  });
});
