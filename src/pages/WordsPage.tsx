import { useId, useMemo, useState } from "react";
import type { Course } from "../course/types";
import { href } from "../router";
import { languageName, useT } from "../i18n";
import { useProgress } from "../learn/progress";
import { allVocabulary } from "../learn/session";
import { normalizeAnswer, stripAccents } from "../learn/check";
import { dayNumber, isDue, strength } from "../learn/srs";
import { SpeakButton } from "../components/SpeakButton";
import { useSpeechRate } from "../preferences";

type Filter = "all" | "learned" | "due";

export function WordsPage({ course }: { course: Course }) {
  const t = useT();
  const searchId = useId();
  const progress = useProgress();
  const [rate] = useSpeechRate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const cards = progress.courses[course.id]?.cards ?? {};
  const today = dayNumber();
  const all = useMemo(() => allVocabulary(course), [course]);
  const q = stripAccents(normalizeAnswer(query));
  const shown = all.filter(({ item }) => {
    const card = cards[item.id];
    if (filter === "learned" && !card) return false;
    if (filter === "due" && !(card && isDue(card, today))) return false;
    if (!q) return true;
    return [item.term, item.translation, ...(item.alternatives ?? [])].some((s) => stripAccents(normalizeAnswer(s)).includes(q));
  });
  const limit = 300;

  return (
    <>
      <a className="back" href={href.course(course.id)}>← {languageName(course.target, t.lang)}</a>
      <h1>{t("words.title")}</h1>
      <div className="word-tools">
        <label htmlFor={searchId} className="visually-hidden">{t("words.search")}</label>
        <input
          id={searchId}
          type="search"
          placeholder={t("words.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <div className="segmented" role="group">
          {(["all", "learned", "due"] as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {t(f === "all" ? "words.filterAll" : f === "learned" ? "words.filterLearned" : "words.filterDue")}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small" aria-live="polite">{shown.length}</p>
      {shown.length === 0 && <p>{t("words.none")}</p>}
      <ul className="word-list">
        {shown.slice(0, limit).map(({ item }) => {
          const card = cards[item.id];
          const s = card ? strength(card, today) : -1;
          return (
            <li key={item.id}>
              <SpeakButton text={item.term} lang={course.target} rate={rate} label={t("common.listen", { text: item.term })} />
              <span className="word-text">
                <strong lang={course.target}>{item.term}</strong>
                <span lang={course.source}>{item.translation}</span>
              </span>
              <span
                className="strength"
                role="img"
                aria-label={s < 0 ? t("words.new") : t("words.strength", { n: s })}
                title={s < 0 ? t("words.new") : t("words.strength", { n: s })}
              >
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={i <= s ? "on" : undefined} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
