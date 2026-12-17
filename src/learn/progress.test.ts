import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  addXp,
  applyReview,
  completeLesson,
  courseStats,
  emptyProgress,
  exportProgress,
  getProgress,
  importProgress,
  lessonKey,
  loadProgress,
  migrate,
  reloadProgress,
  replaceProgress,
  resetProgress,
  saveProgress,
  starsFor,
  streak,
  subscribe,
  updateProgress,
  weekXp,
  xpFor,
  type ProgressData,
} from "./progress";
import { dayFromKey, newCard, type Card } from "./srs";

const KEY = "2026-12-17";
const TODAY = dayFromKey(KEY);

function withXp(days: Record<string, number>): ProgressData {
  return { ...emptyProgress(), xp: days };
}

describe("starsFor and xpFor", () => {
  it("gives stars by score", () => {
    expect(starsFor(100)).toBe(3);
    expect(starsFor(90)).toBe(3);
    expect(starsFor(89)).toBe(2);
    expect(starsFor(70)).toBe(2);
    expect(starsFor(69)).toBe(1);
    expect(starsFor(0)).toBe(1);
  });

  it("gives 2 per correct answer, 5 for finishing, 5 for no mistakes", () => {
    expect(xpFor(10, 10)).toBe(30);
    expect(xpFor(9, 10)).toBe(23);
    expect(xpFor(10, 10, false)).toBe(25);
    expect(xpFor(0, 5)).toBe(5);
    expect(xpFor(0, 0)).toBe(0);
    expect(xpFor(20, 10)).toBe(30); // clamped
  });
});

describe("completeLesson", () => {
  it("creates the record, cards and lastCourse without adding xp", () => {
    const d = completeLesson(emptyProgress(), "it-en", "u1/l1", 80, ["ciao", "grazie"], TODAY, KEY);
    expect(d.courses["it-en"].lessons["u1/l1"]).toEqual({ best: 80, stars: 2, attempts: 1, completed: KEY });
    expect(Object.keys(d.courses["it-en"].cards)).toEqual(["ciao", "grazie"]);
    expect(d.courses["it-en"].cards.ciao).toEqual({ ...newCard("ciao", TODAY), due: TODAY + 1 });
    expect(d.lastCourse).toBe("it-en");
    expect(d.xp).toEqual({});
  });

  it("keeps the best score and first completion date, counts attempts, keeps existing cards", () => {
    let d = completeLesson(emptyProgress(), "it-en", "u1/l1", 95, ["ciao"], TODAY, KEY);
    d = applyReview(d, "it-en", "ciao", "good", TODAY);
    const reviewed = d.courses["it-en"].cards.ciao;
    d = completeLesson(d, "it-en", "u1/l1", 50, ["ciao", "sì"], TODAY + 1, "2026-12-18");
    expect(d.courses["it-en"].lessons["u1/l1"]).toEqual({ best: 95, stars: 3, attempts: 2, completed: KEY });
    expect(d.courses["it-en"].cards.ciao).toBe(reviewed);
    expect(d.courses["it-en"].cards["sì"].due).toBe(TODAY + 2);
  });

  it("clamps scores and does not mutate its input", () => {
    const before = emptyProgress();
    const d = completeLesson(before, "c", lessonKey("u", "l"), 140, [], TODAY, KEY);
    expect(d.courses.c.lessons["u/l"].best).toBe(100);
    expect(before).toEqual(emptyProgress());
  });
});

describe("applyReview and addXp", () => {
  it("creates a missing card and schedules it", () => {
    const d = applyReview(emptyProgress(), "it-en", "ciao", "good", TODAY);
    expect(d.courses["it-en"].cards.ciao).toMatchObject({ interval: 1, due: TODAY + 1, reps: 1 });
  });

  it("adds xp to the day and ignores non-positive amounts", () => {
    let d = addXp(emptyProgress(), KEY, 10);
    d = addXp(d, KEY, 5);
    expect(d.xp[KEY]).toBe(15);
    expect(addXp(d, KEY, 0)).toBe(d);
    expect(addXp(d, KEY, -4)).toBe(d);
    expect(addXp(d, KEY, Number.NaN)).toBe(d);
  });
});

describe("streak", () => {
  it("is zero with no activity", () => {
    expect(streak(emptyProgress(), KEY)).toEqual({ current: 0, best: 0, doneToday: false });
  });

  it("counts back from today when today is done", () => {
    const d = withXp({ "2026-12-15": 5, "2026-12-16": 5, "2026-12-17": 5 });
    expect(streak(d, KEY)).toEqual({ current: 3, best: 3, doneToday: true });
  });

  it("counts back from yesterday when today is not done yet", () => {
    const d = withXp({ "2026-12-15": 5, "2026-12-16": 5 });
    expect(streak(d, KEY)).toEqual({ current: 2, best: 2, doneToday: false });
  });

  it("breaks on a gap and keeps the best run", () => {
    const d = withXp({
      "2026-12-01": 1,
      "2026-12-02": 1,
      "2026-12-03": 1,
      "2026-12-04": 1,
      "2026-12-15": 1,
      "2026-12-17": 1,
    });
    expect(streak(d, KEY)).toEqual({ current: 1, best: 4, doneToday: true });
    // two days missed: streak is lost
    expect(streak(withXp({ "2026-12-14": 1 }), KEY).current).toBe(0);
  });

  it("crosses month and year boundaries", () => {
    const d = withXp({ "2026-12-30": 1, "2026-12-31": 1, "2027-01-01": 1 });
    expect(streak(d, "2027-01-01").current).toBe(3);
  });

  it("ignores days with zero xp", () => {
    expect(streak(withXp({ "2026-12-17": 0, "2026-12-16": 3 }), KEY)).toEqual({ current: 1, best: 1, doneToday: false });
  });
});

describe("courseStats and weekXp", () => {
  it("summarises a course", () => {
    let d = completeLesson(emptyProgress(), "c", "u/a", 100, ["a", "b", "c"], TODAY, KEY);
    d = completeLesson(d, "c", "u/b", 100, [], TODAY, KEY);
    const mastered: Card = { ...newCard("c", TODAY), interval: 30, reps: 6, due: TODAY + 30 };
    d = { ...d, courses: { c: { ...d.courses.c, cards: { ...d.courses.c.cards, c: mastered } } } };
    expect(courseStats(d, "c", TODAY)).toEqual({ lessonsDone: 2, wordsLearned: 3, due: 0, mastered: 1 });
    expect(courseStats(d, "c", TODAY + 1).due).toBe(2);
    expect(courseStats(d, "missing", TODAY)).toEqual({ lessonsDone: 0, wordsLearned: 0, due: 0, mastered: 0 });
  });

  it("lists the last 7 days oldest first", () => {
    const w = weekXp(withXp({ "2026-12-11": 4, "2026-12-17": 9, "2026-12-10": 100 }), KEY);
    expect(w.map((e) => e.key)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
    ]);
    expect(w.map((e) => e.xp)).toEqual([4, 0, 0, 0, 0, 0, 9]);
  });
});

describe("export, import and migrate", () => {
  const sample = (): ProgressData => {
    let d = completeLesson(emptyProgress(), "it-en", "u1/l1", 85, ["ciao"], TODAY, KEY);
    d = applyReview(d, "it-en", "ciao", "good", TODAY);
    d = addXp(d, KEY, 25);
    return { ...d, settings: { ...d.settings, inputMode: "keyboard", dailyGoal: 50 } };
  };

  it("round-trips", () => {
    const d = sample();
    const text = exportProgress(d);
    expect(JSON.parse(text).app).toBe("lingua-aperta");
    expect(text).toContain("\n  "); // pretty printed
    expect(importProgress(text)).toEqual(d);
  });

  it("throws a clear error for bad input", () => {
    expect(() => importProgress("{not json")).toThrow(/not valid JSON/);
    expect(() => importProgress("[1,2]")).toThrow(/not a Lingua Aperta progress file/);
    expect(() => importProgress('"hello"')).toThrow(/not a Lingua Aperta progress file/);
    expect(() => importProgress("{}")).toThrow(/not a Lingua Aperta progress file/);
    expect(() => importProgress('{"app":"other","courses":{}}')).toThrow(/different app/);
    expect(() => importProgress('{"app":"lingua-aperta","version":2}')).toThrow(/newer version/);
  });

  it("fills missing settings and drops malformed entries", () => {
    const d = importProgress(
      JSON.stringify({
        app: "lingua-aperta",
        version: 1,
        courses: {
          ok: {
            lessons: { "u/l": { best: 77, stars: 2, attempts: 3, completed: KEY }, bad: { best: "x" } },
            cards: { a: { due: TODAY, interval: 1, ease: 2.5, reps: 1, lapses: 0, last: TODAY }, b: { due: "soon" } },
          },
          broken: 7,
        },
        xp: { [KEY]: 10, nope: 5, "2026-12-16": -3 },
        settings: { inputMode: "voice", sound: false },
        lastCourse: 42,
      }),
    );
    expect(Object.keys(d.courses)).toEqual(["ok"]);
    expect(Object.keys(d.courses.ok.lessons)).toEqual(["u/l"]);
    expect(Object.keys(d.courses.ok.cards)).toEqual(["a"]);
    expect(d.courses.ok.cards.a.id).toBe("a");
    expect(d.xp).toEqual({ [KEY]: 10 });
    expect(d.settings).toEqual({ ...DEFAULT_SETTINGS, sound: false });
    expect(d.lastCourse).toBeUndefined();
  });

  it("migrate turns anything into valid data", () => {
    expect(migrate(null)).toEqual(emptyProgress());
    expect(migrate("x")).toEqual(emptyProgress());
    expect(migrate({ courses: [] })).toEqual(emptyProgress());
    expect(migrate({ xp: { [KEY]: 3 } }).xp).toEqual({ [KEY]: 3 });
  });
});

// ---------- store, with an in-memory localStorage ----------

class MemoryStorage {
  data = new Map<string, string>();
  failWrites = false;
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
  clear() {
    this.data.clear();
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  get length() {
    return this.data.size;
  }
}

describe("store", () => {
  let mem: MemoryStorage;
  const g = globalThis as unknown as { localStorage?: unknown; window?: unknown };
  let unsubs: (() => void)[] = [];

  beforeEach(() => {
    mem = new MemoryStorage();
    g.localStorage = mem;
    reloadProgress();
  });

  afterEach(() => {
    unsubs.forEach((u) => u());
    unsubs = [];
    delete g.localStorage;
    delete g.window;
  });

  it("loads empty progress when nothing is saved or the data is damaged", () => {
    expect(loadProgress()).toEqual(emptyProgress());
    mem.setItem(STORAGE_KEY, "{oops");
    expect(loadProgress()).toEqual(emptyProgress());
  });

  it("works without localStorage at all", () => {
    delete g.localStorage;
    expect(loadProgress()).toEqual(emptyProgress());
    expect(saveProgress(emptyProgress())).toBe(false);
  });

  it("saveProgress survives a failing storage", () => {
    mem.failWrites = true;
    expect(saveProgress(emptyProgress())).toBe(false);
  });

  it("updateProgress saves, notifies and keeps a stable snapshot", () => {
    let calls = 0;
    unsubs.push(subscribe(() => calls++));
    const first = getProgress();
    expect(getProgress()).toBe(first);
    const next = updateProgress((d) => addXp(d, KEY, 12));
    expect(calls).toBe(1);
    expect(getProgress()).toBe(next);
    expect(getProgress()).toBe(getProgress());
    expect(JSON.parse(mem.getItem(STORAGE_KEY)!).xp[KEY]).toBe(12);
    // returning the same object is a no-op
    updateProgress((d) => d);
    expect(calls).toBe(1);
  });

  it("keeps working in memory when storage writes fail", () => {
    mem.failWrites = true;
    updateProgress((d) => addXp(d, KEY, 3));
    expect(getProgress().xp[KEY]).toBe(3);
  });

  it("unsubscribe stops notifications", () => {
    let calls = 0;
    const off = subscribe(() => calls++);
    off();
    updateProgress((d) => addXp(d, KEY, 1));
    expect(calls).toBe(0);
  });

  it("resetProgress keeps settings", () => {
    updateProgress((d) => ({
      ...completeLesson(addXp(d, KEY, 5), "c", "u/l", 90, ["a"], TODAY, KEY),
      settings: { ...d.settings, sound: false },
    }));
    const r = resetProgress();
    expect(r.courses).toEqual({});
    expect(r.xp).toEqual({});
    expect(r.settings.sound).toBe(false);
    expect(loadProgress()).toEqual(r);
  });

  it("replaceProgress stores imported data", () => {
    const imported = addXp(emptyProgress(), KEY, 7);
    replaceProgress(imported);
    expect(loadProgress().xp[KEY]).toBe(7);
  });

  it("picks up changes from other tabs through storage events", () => {
    const win = new EventTarget();
    g.window = win;
    let calls = 0;
    unsubs.push(subscribe(() => calls++));
    mem.setItem(STORAGE_KEY, JSON.stringify(addXp(emptyProgress(), KEY, 40)));
    win.dispatchEvent(Object.assign(new Event("storage"), { key: "something-else" }));
    expect(calls).toBe(0);
    win.dispatchEvent(Object.assign(new Event("storage"), { key: STORAGE_KEY }));
    expect(calls).toBe(1);
    expect(getProgress().xp[KEY]).toBe(40);
  });
});
