import type { Course } from "../course/types";
import { href } from "../router";
import { languageInfo } from "../course/languages";
import { Credits } from "./Credits";

export function CoursePage({ course }: { course: Course }) {
  return (
    <>
      <a className="back" href={href.home()}>← All courses</a>
      <h1>
        {course.icon} {course.name} <span className="muted">({course.level})</span>
      </h1>
      <p>{course.description}</p>
      <p className="muted">Taught in {languageInfo(course.source).name}.</p>
      <ol className="units">
        {course.unitData.map((unit, i) => (
          <li key={unit.id} className="card">
            <h2>
              Unit {i + 1}: {unit.title}
            </h2>
            {unit.description && <p className="muted">{unit.description}</p>}
            <ul className="lessons">
              {unit.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <a href={href.lesson(course.id, unit.id, lesson.id)}>{lesson.title}</a>
                  <span className="muted"> · {lesson.vocabulary.length} words</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <Credits credits={course.credits} />
    </>
  );
}
