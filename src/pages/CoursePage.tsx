import type { Course } from "../course/types";
import { href } from "../router";
import { languageName, useT } from "../i18n";
import { courseStats, lessonKey, nextLesson, useProgress } from "../learn/progress";
import { dateKey, dayNumber } from "../learn/srs";
import { GoalBar, Stars, StatTiles } from "../components/Stats";
import { Credits } from "./Credits";

export function CoursePage({ course }: { course: Course }) {
  const t = useT();
  const progress = useProgress();
  const today = dayNumber();
  const stats = courseStats(progress, course.id, today);
  const done = progress.courses[course.id]?.lessons ?? {};
  const next = nextLesson(progress, course);
  const total = course.unitData.reduce((n, u) => n + u.lessons.length, 0);
  const hasNotes = course.unitData.some((u) => u.lessons.some((l) => l.intro));
  const started = stats.lessonsDone > 0;

  return (
    <>
      <a className="back" href={href.home()}>← {t("course.all")}</a>
      <h1>
        {course.icon} {languageName(course.target, t.lang)} <span className="muted">({course.level})</span>
      </h1>
      <p>{course.description}</p>
      <p className="muted">{t("course.taughtIn", { lang: languageName(course.source, t.lang) })}</p>

      <section className="card course-summary">
        {started && <GoalBar data={progress} todayKey={dateKey()} />}
        {started && (
          <StatTiles
            items={[
              { label: "stats.lessons", value: stats.lessonsDone },
              { label: "stats.words", value: stats.wordsLearned },
              { label: "stats.due", value: stats.due },
              { label: "stats.mastered", value: stats.mastered },
            ]}
          />
        )}
        <progress max={total} value={stats.lessonsDone} aria-label={t("course.lessonsDone", { done: stats.lessonsDone, total })} />
        <p className="muted small">{t("course.lessonsDone", { done: stats.lessonsDone, total })}</p>
        <div className="actions">
          {next ? (
            <a className="button" href={href.lesson(course.id, next.unit.id, next.lesson.id)}>
              {t(started ? "course.continue" : "course.start", { lesson: next.lesson.title })}
            </a>
          ) : (
            <p>{t("course.finished")}</p>
          )}
          {stats.due > 0 ? (
            <a className="button secondary" href={href.review(course.id)}>
              {t("course.review", { n: stats.due })}
            </a>
          ) : (
            started && <span className="muted">{t("course.reviewNone")}</span>
          )}
        </div>
        <p className="links">
          {hasNotes && <a href={href.notes(course.id)}>{t("course.notes")}</a>}
          <a href={href.words(course.id)}>{t("course.wordList")}</a>
        </p>
      </section>

      <ol className="units">
        {course.unitData.map((unit, i) => {
          const unitDone = unit.lessons.filter((l) => done[lessonKey(unit.id, l.id)]).length;
          return (
            <li key={unit.id} className="card">
              <p className="eyebrow">{t("course.unit", { n: i + 1 })}</p>
              <h2>{unit.title}</h2>
              {unit.description && <p className="muted">{unit.description}</p>}
              <progress max={unit.lessons.length} value={unitDone} aria-hidden="true" />
              <ul className="lessons">
                {unit.lessons.map((lesson) => {
                  const rec = done[lessonKey(unit.id, lesson.id)];
                  const isNext = next?.lesson === lesson && next.unit === unit;
                  return (
                    <li key={lesson.id} className={`${rec ? "done" : ""}${isNext ? " next" : ""}`}>
                      <a href={href.lesson(course.id, unit.id, lesson.id)}>
                        <span className="check" aria-hidden="true">{rec ? "✓" : isNext ? "▶" : "○"}</span>
                        <span className="title">{lesson.title}</span>
                        <span className="meta">
                          {rec ? (
                            <Stars n={rec.stars} label={`${t("course.completed")}, ${t("course.stars", { n: rec.stars })}`} />
                          ) : (
                            <span className="muted">{t("course.words", { n: lesson.vocabulary.length })}</span>
                          )}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
      <Credits credits={course.credits} />
    </>
  );
}
