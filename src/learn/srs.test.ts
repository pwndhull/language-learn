import { describe, expect, it } from "vitest";
import {
  MAX_INTERVAL,
  MIN_EASE,
  dateKey,
  dayFromKey,
  dayNumber,
  dueCount,
  isDue,
  keyFromDay,
  newCard,
  reviewCard,
  strength,
  type Card,
  type Grade,
} from "./srs";

const T = 20000;

function run(grades: Grade[], start = T): Card {
  let card = newCard("x", start);
  let today = start;
  for (const g of grades) {
    card = reviewCard(card, g, today);
    today = card.due;
  }
  return card;
}

describe("dates", () => {
  it("dayNumber uses the local calendar day", () => {
    expect(dayNumber(new Date(1970, 0, 1, 0, 0, 1))).toBe(0);
    expect(dayNumber(new Date(1970, 0, 1, 23, 59, 59))).toBe(0);
    expect(dayNumber(new Date(1970, 0, 2, 0, 0, 0))).toBe(1);
    expect(dayNumber(new Date(2026, 11, 17, 23, 30))).toBe(dayNumber(new Date(2026, 11, 17, 0, 5)));
  });

  it("dateKey formats the local date", () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(dateKey(new Date(2026, 11, 17, 0, 0))).toBe("2026-12-17");
  });

  it("dayFromKey and keyFromDay agree with dayNumber and dateKey", () => {
    const d = new Date(2026, 2, 29, 12); // around a DST change in many zones
    expect(dayFromKey(dateKey(d))).toBe(dayNumber(d));
    expect(keyFromDay(dayNumber(d))).toBe(dateKey(d));
    expect(dayFromKey("1970-01-01")).toBe(0);
    expect(keyFromDay(0)).toBe("1970-01-01");
    expect(dayFromKey("2024-03-01") - dayFromKey("2024-02-28")).toBe(2); // leap year
  });

  it("dayFromKey returns NaN for bad keys", () => {
    expect(dayFromKey("yesterday")).toBeNaN();
    expect(dayFromKey("2026-1-5")).toBeNaN();
  });
});

describe("newCard", () => {
  it("is due today with default ease", () => {
    expect(newCard("ciao", T)).toEqual({ id: "ciao", due: T, interval: 0, ease: 2.5, reps: 0, lapses: 0, last: T });
  });
});

describe("reviewCard", () => {
  it("good: 1 day, 3 days, then interval × ease", () => {
    let c = newCard("x", T);
    c = reviewCard(c, "good", T);
    expect(c).toMatchObject({ interval: 1, due: T + 1, reps: 1, ease: 2.5, last: T });
    c = reviewCard(c, "good", T + 1);
    expect(c).toMatchObject({ interval: 3, due: T + 4, reps: 2 });
    c = reviewCard(c, "good", T + 4);
    expect(c).toMatchObject({ interval: 8, due: T + 12, reps: 3 }); // round(3 × 2.5) = 8
    c = reviewCard(c, "good", T + 12);
    expect(c.interval).toBe(20);
  });

  it("again: lapse, due tomorrow, ease down", () => {
    const c = reviewCard(run(["good", "good", "good"]), "again", T + 50);
    expect(c).toMatchObject({ interval: 0, due: T + 51, reps: 0, lapses: 1, ease: 2.3, last: T + 50 });
    // after a lapse the ladder starts again
    expect(reviewCard(c, "good", T + 51).interval).toBe(1);
  });

  it("ease never drops below the minimum", () => {
    let c = newCard("x", T);
    for (let i = 0; i < 20; i++) c = reviewCard(c, "again", T + i);
    expect(c.ease).toBe(MIN_EASE);
    expect(c.lapses).toBe(20);
    for (let i = 0; i < 5; i++) c = reviewCard(c, "hard", T + 30 + i);
    expect(c.ease).toBe(MIN_EASE);
  });

  it("hard: interval × 1.2, at least 1, ease −0.15", () => {
    const fresh = reviewCard(newCard("x", T), "hard", T);
    expect(fresh).toMatchObject({ interval: 1, due: T + 1, reps: 1, ease: 2.35 });
    const c = { ...newCard("x", T), interval: 10, reps: 4 };
    expect(reviewCard(c, "hard", T).interval).toBe(12);
  });

  it("easy: longer than good and ease up", () => {
    const first = reviewCard(newCard("x", T), "easy", T);
    expect(first.interval).toBe(2);
    expect(first.ease).toBe(2.65);
    const c: Card = { ...newCard("x", T), interval: 10, reps: 4 };
    const good = reviewCard(c, "good", T).interval;
    const easy = reviewCard(c, "easy", T).interval;
    expect(good).toBe(25);
    expect(easy).toBe(33); // round(25 × 1.3)
  });

  it("good always grows the interval, even at minimum ease", () => {
    const c: Card = { ...newCard("x", T), interval: 1, reps: 3, ease: MIN_EASE };
    expect(reviewCard(c, "good", T).interval).toBe(2);
  });

  it("caps the interval at a year", () => {
    const c: Card = { ...newCard("x", T), interval: 300, reps: 10, ease: 3 };
    expect(reviewCard(c, "good", T).interval).toBe(MAX_INTERVAL);
    expect(reviewCard(c, "easy", T).due).toBe(T + MAX_INTERVAL);
  });

  it("does not mutate the card", () => {
    const c = newCard("x", T);
    reviewCard(c, "good", T);
    expect(c).toEqual(newCard("x", T));
  });
});

describe("due and strength", () => {
  it("isDue and dueCount", () => {
    const a = newCard("a", T);
    const b = reviewCard(newCard("b", T), "good", T); // due T+1
    expect(isDue(a, T)).toBe(true);
    expect(isDue(b, T)).toBe(false);
    expect(isDue(b, T + 1)).toBe(true);
    expect(dueCount({ a, b }, T)).toBe(1);
    expect(dueCount({ a, b }, T + 1)).toBe(2);
    expect(dueCount({}, T)).toBe(0);
  });

  it("strength follows the interval", () => {
    const at = (interval: number, reps = 3): Card => ({ ...newCard("x", T), interval, reps, due: T + interval });
    expect(strength(newCard("x", T), T)).toBe(0);
    expect(strength(at(1), T)).toBe(1);
    expect(strength(at(3), T)).toBe(2);
    expect(strength(at(7), T)).toBe(3);
    expect(strength(at(20), T)).toBe(3);
    expect(strength(at(21), T)).toBe(4);
    expect(strength(reviewCard(at(30), "again", T), T)).toBe(0);
  });

  it("strength drops a level when long overdue", () => {
    const c: Card = { ...newCard("x", T), interval: 21, reps: 5, due: T };
    expect(strength(c, T + 21)).toBe(4);
    expect(strength(c, T + 22)).toBe(3);
    const weak: Card = { ...newCard("x", T), interval: 1, reps: 1, due: T };
    expect(strength(weak, T + 100)).toBe(1);
  });
});
