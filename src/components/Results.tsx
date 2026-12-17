import type { ReactNode } from "react";
import { formatNumber, useT } from "../i18n";
import { SpeakButton } from "./SpeakButton";
import { Stars } from "./Stats";
import type { Mistake } from "./Session";

/** The screen after a practice or review session. */
export function Results({
  title,
  accuracy,
  xp,
  stars,
  words,
  goalReached,
  mistakes,
  targetLang,
  children,
}: {
  title: string;
  accuracy: number;
  xp: number;
  stars?: number;
  words?: number;
  goalReached: boolean;
  mistakes: { prompt: string; expected: string; lang: string }[] | Mistake[];
  targetLang: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results-head">
        <div className="results-badge" aria-hidden="true">{accuracy === 100 ? "🏆" : accuracy >= 70 ? "🎉" : "💪"}</div>
        <h1 id="results-title" tabIndex={-1}>
          {title}
        </h1>
        {stars !== undefined && <Stars n={stars} label={t("course.stars", { n: stars })} />}
        {accuracy === 100 && <p className="good-text">{t("res.perfect")}</p>}
        {goalReached && <p className="good-text">🎯 {t("res.goal")}</p>}
      </div>
      <dl className="stat-tiles">
        <div className="stat">
          <dt>{t("res.accuracy")}</dt>
          <dd>{formatNumber(accuracy, t.lang)}%</dd>
        </div>
        <div className="stat">
          <dt>{t("res.xp")}</dt>
          <dd>+{formatNumber(xp, t.lang)}</dd>
        </div>
        {words !== undefined && words > 0 && (
          <div className="stat">
            <dt>{t("res.words")}</dt>
            <dd>{formatNumber(words, t.lang)}</dd>
          </div>
        )}
      </dl>
      {mistakes.length > 0 && (
        <section className="mistakes">
          <h2 className="h2">{t("res.mistakes")}</h2>
          <ul className="word-list">
            {mistakes.map((m, i) => (
              <li key={i}>
                <span className="word-text">
                  <span lang={m.lang}>
                    <strong>{m.expected || m.prompt}</strong>
                  </span>
                  {m.expected && m.prompt !== m.expected && <span className="muted small">{m.prompt}</span>}
                </span>
                {m.lang === targetLang && m.expected && (
                  <SpeakButton text={m.expected} lang={targetLang} label={t("common.listen", { text: m.expected })} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="actions">{children}</div>
    </section>
  );
}
