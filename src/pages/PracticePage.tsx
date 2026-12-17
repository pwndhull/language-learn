import { useCallback, useEffect, useMemo, useState } from "react";
import type { Course, Lesson, Unit } from "../course/types";
import { href } from "../router";
import { useT } from "../i18n";
import { buildPractice, seededRng } from "../learn/session";
import { addXp, completeLesson, lessonAfter, lessonKey, starsFor, updateProgress, useProgress, xpFor } from "../learn/progress";
import { dateKey, dayNumber } from "../learn/srs";
import { Session, type SessionResult } from "../components/Session";
import { Results } from "../components/Results";

export function PracticePage({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  const t = useT();
  const [round, setRound] = useState(0);
  const questions = useMemo(
    () => buildPractice(lesson, course, seededRng((Date.now() + round * 7919) >>> 0)),
    // A new set each round; stable while answering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson, course, round],
  );
  const [result, setResult] = useState<{ r: SessionResult; xp: number; goalBefore: number; goalAfter: number; newWords: number } | null>(
    null,
  );
  const progress = useProgress();
  const goal = progress.settings.dailyGoal;

  const onFinish = useCallback(
    (r: SessionResult) => {
      const today = dayNumber();
      const todayKey = dateKey();
      const pct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 100;
      const ids = lesson.vocabulary.map((v) => v.id);
      const xp = xpFor(r.correct, r.total);
      let before = 0;
      let newWords = 0;
      const after = updateProgress((d) => {
        before = d.xp[todayKey] ?? 0;
        const known = d.courses[course.id]?.cards ?? {};
        newWords = ids.filter((id) => !known[id]).length;
        return addXp(completeLesson(d, course.id, lessonKey(unit.id, lesson.id), pct, ids, today, todayKey), todayKey, xp);
      });
      setResult({ r, xp, goalBefore: before, goalAfter: after.xp[todayKey] ?? 0, newWords });
    },
    [course.id, unit.id, lesson],
  );

  useEffect(() => {
    if (result) document.getElementById("results-title")?.focus();
  }, [result]);

  const exit = href.lesson(course.id, unit.id, lesson.id);

  if (result) {
    const { r } = result;
    const pct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 100;
    const next = lessonAfter(course, unit.id, lesson.id);
    return (
      <Results
        title={t("res.lessonDone")}
        accuracy={pct}
        xp={result.xp}
        stars={starsFor(pct)}
        words={result.newWords}
        goalReached={result.goalBefore < goal && result.goalAfter >= goal}
        mistakes={r.mistakes}
        targetLang={course.target}
      >
        {next ? (
          <a className="button big" href={href.lesson(course.id, next.unit.id, next.lesson.id)}>
            {t("res.next")}: {next.lesson.title}
          </a>
        ) : (
          <a className="button big" href={href.course(course.id)}>
            {t("res.course")}
          </a>
        )}
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setResult(null);
            setRound((n) => n + 1);
          }}
        >
          {t("res.again")}
        </button>
        {next && (
          <a className="button secondary" href={href.course(course.id)}>
            {t("res.course")}
          </a>
        )}
      </Results>
    );
  }

  return <Session key={round} questions={questions} course={course} exitHref={exit} onFinish={onFinish} />;
}
