import type { Course, Lesson, Unit } from "../course/types";
import { href } from "../router";
import { Credits } from "./Credits";

/**
 * Step 1 shows a lesson's content. Interactive exercises and spaced repetition
 * review are added in step 2 (the core learning loop).
 */
export function LessonPage({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  return (
    <>
      <a className="back" href={href.course(course.id)}>← {course.name}: {unit.title}</a>
      <h1>{lesson.title}</h1>
      {lesson.intro && <p className="intro">{lesson.intro}</p>}
      <h2>New words</h2>
      <table className="vocab">
        <thead>
          <tr>
            <th scope="col">{course.name}</th>
            <th scope="col">Meaning</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {lesson.vocabulary.map((v) => (
            <tr key={v.id}>
              <td lang={course.target}><strong>{v.term}</strong></td>
              <td lang={course.source}>{v.translation}</td>
              <td className="muted">
                {v.notes}
                {v.attribution && (
                  <small className="attribution">
                    {v.sourceUrl ? <a href={v.sourceUrl} target="_blank" rel="noreferrer">{v.attribution}</a> : v.attribution}
                  </small>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="card coming-soon">
        <strong>Practice is coming soon.</strong> This lesson has {lesson.exercises.length} exercises ready; the
        interactive practice mode is the next part we're building.
      </div>
      <Credits credits={course.credits} />
    </>
  );
}
