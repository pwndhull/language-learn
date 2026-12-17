import type { Course } from "../course/types";
import { href } from "../router";
import { languageName, useT } from "../i18n";

export function NotesPage({ course }: { course: Course }) {
  const t = useT();
  const units = course.unitData
    .map((u) => ({ unit: u, lessons: u.lessons.filter((l) => l.intro) }))
    .filter((x) => x.lessons.length > 0);
  return (
    <>
      <a className="back" href={href.course(course.id)}>← {languageName(course.target, t.lang)}</a>
      <h1>{t("notes.title")}</h1>
      {units.length === 0 && <p>{t("notes.empty")}</p>}
      {units.map(({ unit, lessons }) => (
        <section key={unit.id} className="card notes-unit">
          <h2>{unit.title}</h2>
          {lessons.map((l) => (
            <div key={l.id} className="note">
              <h3>
                <a href={href.lesson(course.id, unit.id, l.id)}>{l.title}</a>
              </h3>
              <p>{l.intro}</p>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
