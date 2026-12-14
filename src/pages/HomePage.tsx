import type { Course } from "../course/types";
import { href } from "../router";

export function HomePage({ courses }: { courses: Course[] }) {
  return (
    <>
      <section className="hero">
        <h1>Learn a language, free and open.</h1>
        <p>Short lessons, real practice, no account needed. Built by learners and teachers, for everyone.</p>
      </section>
      <h2>Courses</h2>
      <ul className="course-grid">
        {courses.map((c) => (
          <li key={c.id}>
            <a className="card course-card" href={href.course(c.id)}>
              <span className="icon" aria-hidden>{c.icon ?? "🌍"}</span>
              <strong>{c.name}</strong>
              <span className="muted">
                {c.nativeName} · {c.level}
              </span>
              <span>{c.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
