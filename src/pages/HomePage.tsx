import { useId } from "react";
import type { Course } from "../course/types";
import { languageInfo } from "../course/languages";
import { browserLanguage, useStoredState } from "../preferences";
import { href } from "../router";

const unique = (xs: string[]) => [...new Set(xs)];
const byName = (a: string, b: string) => languageInfo(a).name.localeCompare(languageInfo(b).name);

export function HomePage({ courses }: { courses: Course[] }) {
  const nativeId = useId();
  const learnId = useId();
  const nativeOptions = unique(courses.map((c) => c.source)).sort(byName);
  const defaultNative = nativeOptions.includes(browserLanguage()) ? browserLanguage() : nativeOptions[0] ?? "en";
  const [native, setNative] = useStoredState("lingua-aperta.native", defaultNative);
  const [learn, setLearn] = useStoredState("lingua-aperta.learn", "it");

  const forNative = courses.filter((c) => c.source === native);
  const learnOptions = unique(forNative.map((c) => c.target)).sort(byName);
  const selected = forNative.find((c) => c.target === learn) ?? forNative[0];

  return (
    <>
      <section className="hero">
        <h1>Learn a language, free and open.</h1>
        <p>Short lessons, real practice, no account needed. Built by learners and teachers, for everyone.</p>
      </section>

      <form className="card picker" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={nativeId}>I speak</label>
        <select id={nativeId} value={native} onChange={(e) => setNative(e.target.value)}>
          {nativeOptions.map((code) => (
            <option key={code} value={code}>
              {languageInfo(code).nativeName} ({languageInfo(code).name})
            </option>
          ))}
        </select>
        <label htmlFor={learnId}>I want to learn</label>
        <select id={learnId} value={selected?.target ?? ""} onChange={(e) => setLearn(e.target.value)}>
          {learnOptions.map((code) => (
            <option key={code} value={code}>
              {languageInfo(code).icon} {languageInfo(code).name} ({languageInfo(code).nativeName})
            </option>
          ))}
        </select>
        {selected ? (
          <a className="button" href={href.course(selected.id)}>
            Start {selected.name}
          </a>
        ) : (
          <p className="muted">No courses for this language yet.</p>
        )}
      </form>

      <h2>All courses from {languageInfo(native).name}</h2>
      <ul className="course-grid">
        {forNative.map((c) => (
          <li key={c.id}>
            <a className="card course-card" href={href.course(c.id)} onClick={() => setLearn(c.target)}>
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
      <p className="muted">
        Don't see your language? Courses are plain files anyone can add.{" "}
        <a href="https://github.com/pwndhull/language-learn#adding-a-language">Learn how</a>.
      </p>
    </>
  );
}
