import { courses } from "../course/loader";
import { href } from "../router";
import { formatNumber, languageName, useT } from "../i18n";
import { courseStats, streak, useProgress, weekXp } from "../learn/progress";
import { dateKey, dayFromKey, dayNumber } from "../learn/srs";
import { GoalBar, StatTiles } from "../components/Stats";

function weekdayName(key: string, lang: string): string {
  const [y, m, d] = key.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat(lang, { weekday: "short" }).format(new Date(y, m - 1, d));
  } catch {
    return key.slice(5);
  }
}

export function ProgressPage() {
  const t = useT();
  const progress = useProgress();
  const todayKey = dateKey();
  const today = dayNumber();
  const s = streak(progress, todayKey);
  const week = weekXp(progress, todayKey);
  const max = Math.max(progress.settings.dailyGoal, ...week.map((w) => w.xp));
  const totalXp = Object.values(progress.xp).reduce((n, x) => n + x, 0);
  const started = courses
    .map((c) => ({ c, st: courseStats(progress, c.id, today) }))
    .filter((x) => x.st.lessonsDone > 0 || x.st.wordsLearned > 0);
  const goal = progress.settings.dailyGoal;

  return (
    <>
      <h1>{t("progress.title")}</h1>
      <GoalBar data={progress} todayKey={todayKey} />
      <StatTiles
        items={[
          { label: "stats.streak", value: s.current, icon: "🔥" },
          { label: "stats.bestStreak", value: s.best },
          { label: "stats.xpToday", value: progress.xp[todayKey] ?? 0 },
          { label: "stats.totalXp", value: totalXp },
        ]}
      />

      <section className="card">
        <h2 className="h2">{t("progress.week")}</h2>
        <ol className="week-chart">
          {week.map((w) => {
            const day = weekdayName(w.key, t.lang);
            const isToday = dayFromKey(w.key) === dayFromKey(todayKey);
            return (
              <li key={w.key} className={`${w.xp >= goal ? "met" : ""}${isToday ? " today" : ""}`}>
                <span className="bar-wrap" aria-hidden="true">
                  <span className="bar" style={{ height: `${max > 0 ? Math.max(w.xp > 0 ? 6 : 0, (w.xp / max) * 100) : 0}%` }} />
                  <span className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }} />
                </span>
                <span className="day" aria-hidden="true">{day}</span>
                <span className="visually-hidden">{t("progress.dayXp", { day, xp: formatNumber(w.xp, t.lang) })}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <h2 className="h2">{t("progress.byCourse")}</h2>
      {started.length === 0 ? (
        <div className="card empty">
          <p>{t("progress.empty")}</p>
          <a className="button" href={href.home()}>
            {t("nav.learn")}
          </a>
        </div>
      ) : (
        <ul className="units">
          {started.map(({ c, st }) => {
            const total = c.unitData.reduce((n, u) => n + u.lessons.length, 0);
            return (
              <li key={c.id} className="card">
                <a className="course-row" href={href.course(c.id)}>
                  <span className="icon" aria-hidden="true">{c.icon}</span>
                  <strong>
                    {languageName(c.target, t.lang)} <span className="muted">({languageName(c.source, t.lang)})</span>
                  </strong>
                </a>
                <progress max={total} value={st.lessonsDone} aria-label={t("course.lessonsDone", { done: st.lessonsDone, total })} />
                <p className="muted small">{t("course.lessonsDone", { done: st.lessonsDone, total })}</p>
                <StatTiles
                  items={[
                    { label: "stats.words", value: st.wordsLearned },
                    { label: "stats.due", value: st.due },
                    { label: "stats.mastered", value: st.mastered },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted small">{t("progress.local")}</p>
    </>
  );
}
