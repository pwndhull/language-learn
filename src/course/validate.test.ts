import { describe, expect, it } from "vitest";
import { validateManifest, validateUnit } from "./validate";

describe("validator", () => {
  it("reports a missing field and a folder mismatch", () => {
    const errs = validateManifest(
      { id: "xx", target: "it", source: "en", name: "Italian", description: "d", level: "A1", units: ["u"] },
      "it-en",
    );
    expect(errs).toContain('courses/it-en/course.json: "nativeName" must be a non-empty string');
    expect(errs).toContain('courses/it-en/course.json: "id" must equal the folder name "it-en"');
  });

  it("rejects a multiple-choice answer out of range", () => {
    const errs = validateUnit(
      {
        id: "u",
        title: "T",
        lessons: [
          {
            id: "l",
            title: "L",
            vocabulary: [],
            exercises: [{ type: "multiple-choice", prompt: "p", choices: ["a", "b"], answer: 2 }],
          },
        ],
      },
      "it-en",
      "u",
    );
    expect(errs).toEqual([
      'courses/it-en/units/u.json lessons[0] exercises[0]: "answer" must be the index of the correct choice',
    ]);
  });
});
