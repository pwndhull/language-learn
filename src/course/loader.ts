import type { Course, CourseManifest, Unit } from "./types";

/**
 * Discovers every course in /courses at build time. Vite bundles the JSON,
 * so a new folder in courses/ shows up in the app with no code changes.
 */
const manifests = import.meta.glob<CourseManifest>("../../courses/*/course.json", {
  eager: true,
  import: "default",
});
const unitFiles = import.meta.glob<Unit>("../../courses/*/units/*.json", {
  eager: true,
  import: "default",
});

function folderOf(path: string): string {
  return path.split("/courses/")[1].split("/")[0];
}

export function loadCourses(): Course[] {
  return Object.entries(manifests)
    .map(([path, manifest]) => {
      const folder = folderOf(path);
      const unitData = manifest.units
        .map((unitId) => unitFiles[`../../courses/${folder}/units/${unitId}.json`])
        .filter((u): u is Unit => Boolean(u));
      return { ...manifest, unitData };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const courses: Course[] = loadCourses();

export function findCourse(id: string): Course | undefined {
  return courses.find((c) => c.id === id);
}
