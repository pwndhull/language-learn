import { useCallback, useEffect, useMemo, useState } from "react";
import type { Course } from "../course/types";
import { courses } from "../course/loader";
import { href } from "../router";
import { formatNumber, languageName, useT } from "../i18n";
import { allVocabulary, buildReview, seededRng, type Question } from "../learn/session";
import type { Verdict } from "../learn/check";
import { addXp, applyReview, courseStats, getProgress, updateProgress, useProgress, xpFor } from "../learn/progress";
import { dateKey, dayNumber, isDue, type Grade } from "../learn/srs";
import { Session, type SessionResult } from "../components/Session";
import { Results } from "../components/Results";
import { GoalBar } from "../components/Stats";

const GRADE: Record<Verdict, Grade> = { correct: "good", accent: "good", typo: "hard", wrong: "again" };

/** The review tab: every course with words due, or a nudge to start one. */
export function ReviewHomePage() {
  const t = useT();
  const progress = useProgress();
  const today = dayNumber();
  const started = courses
    .map((c) => ({ c, s: courseStats(progress, c.id, today) }))
    .filter((x) => x.s.wordsLearned > 0)
    .sort((a, b) => b.s.due - a.s.due);
  const totalDue = started.reduce((n, x) => n + x.s.due, 0);
  return (
    <>
      <h1>{t("review.title")}</h1>
      <p className="muted">{t("review.intro")}</p>
      {started.length > 0 && <GoalBar data={progress} todayKey={dateKey()} />}
      {started.length === 0 ? (
        <div className="card empty">
          <p>{t("review.noCourses")}</p>
          <a className="button" href={href.home()}>
            {t("nav.learn")}
          </a>
        </div>
      ) : (
        <>
          {totalDue === 0 && <p className="card empty">✅ {t("review.empty")}</p>}
          <ul className="course-grid">
            {started.map(({ c, s }) => (
              <li key={c.id}>
                <a className="card course-card" href={s.due > 0 ? href.review(c.id) : href.course(c.id)}>
                  <span className="icon" aria-hidden="true">{c.icon}</span>
                  <strong>
                    {languageName(c.target, t.lang)} <span className="muted">({languageName(c.source, t.lang)})</span>
                  </strong>
                  <span className={s.due > 0 ? "due-badge" : "muted"}>
                    {s.due > 0 ? t("course.review", { n: formatNumber(s.due, t.lang) }) : t("course.reviewNone")}
                  </span>
                  <span className="muted small">{t("course.words", { n: formatNumber(s.wordsLearned, t.lang) })}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** A review session for one course. */
export function ReviewPage({ course }: { course: Course }) {
  const t = useT();
  const [round, setRound] = useState(0);
  const vocab = useMemo(() => allVocabulary(course).map((v) => v.item), [course]);
  // Questions are fixed when the session starts, so grading along the way doesn't reshuffle them.
  const questions = useMemo<Question[]>(() => {
    const today = dayNumber();
    const cards = getProgress().courses[course.id]?.cards ?? {};
    const due = vocab.filter((v) => cards[v.id] && isDue(cards[v.id], today));
    return buildReview(due, cards, course, vocab, seededRng((Date.now() + round) >>> 0), today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course, vocab, round]);
  const [result, setResult] = useState<{ r: SessionResult; xp: number; goalReached: boolean } | null>(null);
  const progress = useProgress();
  const dueNow = courseStats(progress, course.id, dayNumber()).due;

  const onFirstAnswer = useCallback(
    (q: Question, verdict: Verdict) => {
      const today = dayNumber();
      updateProgress((d) => q.itemIds.reduce((acc, id) => applyReview(acc, course.id, id, GRADE[verdict], today), d));
    },
    [course.id],
  );

  const onFinish = useCallback(
    (r: SessionResult) => {
      const todayKey = dateKey();
      const xp = xpFor(r.correct, r.total);
      let before = 0;
      const after = updateProgress((d) => {
        before = d.xp[todayKey] ?? 0;
        return addXp({ ...d, lastCourse: course.id }, todayKey, xp);
      });
      const goal = after.settings.dailyGoal;
      setResult({ r, xp, goalReached: before < goal && (after.xp[todayKey] ?? 0) >= goal });
    },
    [course.id],
  );

  useEffect(() => {
    if (result) document.getElementById("results-title")?.focus();
  }, [result]);

  if (result) {
    const { r } = result;
    const pct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 100;
    return (
      <Results
        title={t("res.reviewDone")}
        accuracy={pct}
        xp={result.xp}
        goalReached={result.goalReached}
        mistakes={r.mistakes}
        targetLang={course.target}
      >
        {dueNow > 0 ? (
          <button
            type="button"
            className="button big"
            onClick={() => {
              setResult(null);
              setRound((n) => n + 1);
            }}
          >
            {t("res.reviewMore")} ({formatNumber(dueNow, t.lang)})
          </button>
        ) : (
          <p className="muted">{t("review.empty")}</p>
        )}
        <a className={`button ${dueNow > 0 ? "secondary" : "big"}`} href={href.course(course.id)}>
          {t("res.course")}
        </a>
      </Results>
    );
  }

  if (questions.length === 0)
    return (
      <>
        <a className="back" href={href.course(course.id)}>
          ← {languageName(course.target, t.lang)}
        </a>
        <h1>{t("review.title")}</h1>
        <p className="card empty">✅ {t("review.empty")}</p>
        <a className="button" href={href.course(course.id)}>
          {t("res.course")}
        </a>
      </>
    );

  return (
    <Session
      key={round}
      questions={questions}
      course={course}
      exitHref={href.course(course.id)}
      onFirstAnswer={onFirstAnswer}
      onFinish={onFinish}
    />
  );
}
