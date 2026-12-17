import { useId } from "react";
import type { Course } from "../course/types";
import { findCourse } from "../course/loader";
import { languageInfo } from "../course/languages";
import { browserLanguage, LEARN_KEY, NATIVE_KEY, useStoredState } from "../preferences";
import { href } from "../router";
import { languageName, useT } from "../i18n";
import { courseStats, nextLesson, streak, useProgress } from "../learn/progress";
import { dateKey, dayNumber } from "../learn/srs";
import { GoalBar, StatTiles } from "../components/Stats";

const unique = (xs: string[]) => [...new Set(xs)];

export function HomePage({ courses }: { courses: Course[] }) {
  const t = useT();
  const nativeId = useId();
  const learnId = useId();
  const progress = useProgress();
  const byName = (a: string, b: string) => languageName(a, t.lang).localeCompare(languageName(b, t.lang));
  const nativeOptions = unique(courses.map((c) => c.source)).sort(byName);
  const defaultNative = nativeOptions.includes(browserLanguage()) ? browserLanguage() : nativeOptions[0] ?? "en";
  const [nativeRaw, setNative] = useStoredState(NATIVE_KEY, defaultNative);
  const native = nativeOptions.includes(nativeRaw) ? nativeRaw : defaultNative;
  const [learn, setLearn] = useStoredState(LEARN_KEY, "it");

  const forNative = courses.filter((c) => c.source === native);
  const learnOptions = unique(forNative.map((c) => c.target)).sort(byName);
  const selected = forNative.find((c) => c.target === learn) ?? forNative[0];

  const todayKey = dateKey();
  const today = dayNumber();
  const last = progress.lastCourse ? findCourse(progress.lastCourse) : undefined;
  const lastStats = last ? courseStats(progress, last.id, today) : undefined;
  const next = last ? nextLesson(progress, last) : undefined;
  const totalWords = Object.values(progress.courses).reduce((n, c) => n + Object.keys(c.cards).length, 0);

  return (
    <>
      {last && lastStats ? (
        <section className="card continue-card" aria-labelledby="continue-title">
          <h1 id="continue-title" className="h2">{t("home.continueTitle")}</h1>
          <GoalBar data={progress} todayKey={todayKey} />
          <StatTiles
            items={[
              { label: "stats.streak", value: streak(progress, todayKey).current, icon: "🔥" },
              { label: "stats.words", value: totalWords },
              { label: "stats.due", value: lastStats.due },
            ]}
          />
          <div className="actions">
            <a className="button" href={next ? href.lesson(last.id, next.unit.id, next.lesson.id) : href.course(last.id)}>
              {last.icon} {t("home.continue")}: {next ? next.lesson.title : last.name}
            </a>
            {lastStats.due > 0 && (
              <a className="button secondary" href={href.review(last.id)}>
                {t("course.review", { n: lastStats.due })}
              </a>
            )}
          </div>
        </section>
      ) : (
        <section className="hero">
          <h1>{t("home.title")}</h1>
          <p>{t("home.text")}</p>
        </section>
      )}

      <form className="card picker" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={nativeId}>{t("home.iSpeak")}</label>
        <select id={nativeId} value={native} onChange={(e) => setNative(e.target.value)}>
          {nativeOptions.map((code) => (
            <option key={code} value={code}>
              {languageInfo(code).nativeName}
              {languageName(code, t.lang) !== languageInfo(code).nativeName ? ` (${languageName(code, t.lang)})` : ""}
            </option>
          ))}
        </select>
        <label htmlFor={learnId}>{t("home.iWantToLearn")}</label>
        <select id={learnId} value={selected?.target ?? ""} onChange={(e) => setLearn(e.target.value)}>
          {learnOptions.map((code) => (
            <option key={code} value={code}>
              {languageInfo(code).icon} {languageName(code, t.lang)} ({languageInfo(code).nativeName})
            </option>
          ))}
        </select>
        {selected ? (
          <a className="button" href={href.course(selected.id)}>
            {t("home.start", { name: languageName(selected.target, t.lang) })}
          </a>
        ) : (
          <p className="muted">{t("home.noCourses")}</p>
        )}
      </form>

      <h2>{t("home.allCourses", { lang: languageName(native, t.lang) })}</h2>
      <ul className="course-grid">
        {forNative.map((c) => {
          const s = courseStats(progress, c.id, today);
          const total = c.unitData.reduce((n, u) => n + u.lessons.length, 0);
          return (
            <li key={c.id}>
              <a className="card course-card" href={href.course(c.id)} onClick={() => setLearn(c.target)}>
                <span className="icon" aria-hidden="true">{c.icon ?? "🌍"}</span>
                <strong>{languageName(c.target, t.lang)}</strong>
                <span className="muted">
                  {c.nativeName} · {c.level}
                </span>
                <span>{c.description}</span>
                {s.lessonsDone > 0 && (
                  <>
                    <progress max={total} value={s.lessonsDone} aria-hidden="true" />
                    <span className="muted small">{t("course.lessonsDone", { done: s.lessonsDone, total })}</span>
                  </>
                )}
              </a>
            </li>
          );
        })}
      </ul>
      <p className="muted">
        {t("home.addLanguage")}{" "}
        <a href="https://github.com/pwndhull/language-learn/blob/main/CONTRIBUTING.md" target="_blank" rel="noreferrer">
          {t("home.learnHow")}
        </a>
      </p>
    </>
  );
}
