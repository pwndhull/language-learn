import { useEffect, useState } from "react";

/**
 * Minimal hash router. Hash URLs (#/course/it-en) work on any static host,
 * including GitHub Pages, without server rewrites.
 */
export type Route =
  | { name: "home" }
  | { name: "course"; courseId: string }
  | { name: "review"; courseId: string }
  | { name: "notes"; courseId: string }
  | { name: "words"; courseId: string }
  | { name: "lesson"; courseId: string; unitId: string; lessonId: string }
  | { name: "practice"; courseId: string; unitId: string; lessonId: string }
  | { name: "review-home" }
  | { name: "progress" }
  | { name: "settings" }
  | { name: "about" }
  | { name: "not-found" };

const PAGES = ["progress", "settings", "about"] as const;
const COURSE_PAGES = ["review", "notes", "words"] as const;

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { name: "home" };
  if (parts.length === 1 && (PAGES as readonly string[]).includes(parts[0]))
    return { name: parts[0] as (typeof PAGES)[number] };
  if (parts.length === 1 && parts[0] === "review") return { name: "review-home" };
  if (parts[0] !== "course") return { name: "not-found" };
  const [, courseId, a, b, c] = parts;
  if (parts.length === 2) return { name: "course", courseId };
  if (parts.length === 3 && (COURSE_PAGES as readonly string[]).includes(a))
    return { name: a as (typeof COURSE_PAGES)[number], courseId };
  if (parts.length === 4) return { name: "lesson", courseId, unitId: a, lessonId: b };
  if (parts.length === 5 && c === "practice") return { name: "practice", courseId, unitId: a, lessonId: b };
  return { name: "not-found" };
}

const enc = (...xs: string[]) => xs.map(encodeURIComponent).join("/");

export const href = {
  home: () => "#/",
  course: (courseId: string) => `#/course/${enc(courseId)}`,
  review: (courseId: string) => `#/course/${enc(courseId)}/review`,
  notes: (courseId: string) => `#/course/${enc(courseId)}/notes`,
  words: (courseId: string) => `#/course/${enc(courseId)}/words`,
  lesson: (courseId: string, unitId: string, lessonId: string) => `#/course/${enc(courseId, unitId, lessonId)}`,
  practice: (courseId: string, unitId: string, lessonId: string) =>
    `#/course/${enc(courseId, unitId, lessonId)}/practice`,
  reviewHome: () => "#/review",
  progress: () => "#/progress",
  settings: () => "#/settings",
  about: () => "#/about",
};

export function navigate(to: string) {
  window.location.hash = to;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
