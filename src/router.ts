import { useEffect, useState } from "react";

/**
 * Minimal hash router. Hash URLs (#/course/it-en) work on any static host,
 * including GitHub Pages, without server rewrites.
 */
export type Route =
  | { name: "home" }
  | { name: "course"; courseId: string }
  | { name: "lesson"; courseId: string; unitId: string; lessonId: string }
  | { name: "not-found" };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { name: "home" };
  if (parts[0] === "course" && parts.length === 2) return { name: "course", courseId: parts[1] };
  if (parts[0] === "course" && parts.length === 4)
    return { name: "lesson", courseId: parts[1], unitId: parts[2], lessonId: parts[3] };
  return { name: "not-found" };
}

export const href = {
  home: () => "#/",
  course: (courseId: string) => `#/course/${encodeURIComponent(courseId)}`,
  lesson: (courseId: string, unitId: string, lessonId: string) =>
    `#/course/${[courseId, unitId, lessonId].map(encodeURIComponent).join("/")}`,
};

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
