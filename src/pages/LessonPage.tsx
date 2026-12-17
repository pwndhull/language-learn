import { useEffect, useRef, useState } from "react";
import type { Course, Lesson, Unit } from "../course/types";
import { href } from "../router";
import { languageName, useT } from "../i18n";
import { useSpeechRate } from "../preferences";
import { SpeakButton } from "../components/SpeakButton";
import { speak, speechSupported, stopSpeaking, voiceStatus, type VoiceStatus } from "../speech";
import { lessonAfter, lessonKey, useProgress } from "../learn/progress";
import { buildPractice, seededRng } from "../learn/session";
import { Stars } from "../components/Stats";
import { Credits } from "./Credits";

/** A lesson's words with tap-to-listen pronunciation, and the way into practice. */
export function LessonPage({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  const t = useT();
  const progress = useProgress();
  const [rate, slow, setSlow] = useSpeechRate();
  const [status, setStatus] = useState<VoiceStatus>("checking");
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const playRun = useRef(0);
  const target = languageName(course.target, t.lang);
  const record = progress.courses[course.id]?.lessons[lessonKey(unit.id, lesson.id)];
  const after = lessonAfter(course, unit.id, lesson.id);
  const questionCount = buildPractice(lesson, course, seededRng(1)).length;

  useEffect(() => {
    let live = true;
    voiceStatus(course.target).then((s) => {
      if (live) setStatus(s);
    });
    return () => {
      live = false;
    };
  }, [course.target]);

  // Stop talking when leaving the lesson.
  useEffect(
    () => () => {
      playRun.current++;
      stopSpeaking();
      setPlayingIndex(null);
    },
    [lesson.id],
  );

  const playAll = async () => {
    if (playingIndex !== null) {
      playRun.current++;
      stopSpeaking();
      setPlayingIndex(null);
      return;
    }
    const run = ++playRun.current;
    for (let i = 0; i < lesson.vocabulary.length; i++) {
      if (playRun.current !== run) return;
      setPlayingIndex(i);
      const finished = await speak(lesson.vocabulary[i].term, course.target, { rate });
      // Stop the run if a single 🔊 tap or Stop took over.
      if (playRun.current !== run) return;
      if (!finished) {
        setPlayingIndex(null);
        return;
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    if (playRun.current === run) setPlayingIndex(null);
  };

  const practiceLink = (
    <a className="button big" href={href.practice(course.id, unit.id, lesson.id)}>
      {record ? t("lesson.practiceAgain") : t("lesson.practice")}
    </a>
  );

  return (
    <>
      <a className="back" href={href.course(course.id)}>← {unit.title}</a>
      <h1>{lesson.title}</h1>
      {record && (
        <p className="muted">
          <Stars n={record.stars} label={t("course.stars", { n: record.stars })} /> {t("lesson.best", { pct: record.best })}
        </p>
      )}
      {lesson.intro && <p className="intro">{lesson.intro}</p>}
      <div className="practice-cta card">
        {practiceLink}
        <span className="muted">{t("lesson.practiceInfo", { n: questionCount, m: Math.max(1, Math.round(questionCount / 4)) })}</span>
      </div>
      <h2>{t("lesson.newWords")}</h2>
      {speechSupported() && lesson.vocabulary.length > 0 && (
        <div className="listen-bar">
          <button type="button" className="button" onClick={playAll} aria-pressed={playingIndex !== null}>
            {playingIndex !== null ? t("lesson.stop") : t("lesson.playAll")}
          </button>
          <label className="slow-toggle">
            <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />
            {t("lesson.slow")}
          </label>
          <span className="muted">{t("lesson.tapToHear")}</span>
        </div>
      )}
      <VoiceHelp status={status} languageName={target} />
      <ul className="vocab-list">
        {lesson.vocabulary.map((v, i) => (
          <li key={v.id} className={playingIndex === i ? "playing" : undefined}>
            <SpeakButton
              text={v.term}
              lang={course.target}
              rate={rate}
              label={t("common.listen", { text: v.term })}
              active={playingIndex === i}
            />
            <div className="vocab-text">
              <strong lang={course.target}>{v.term}</strong>
              <span lang={course.source}>
                {v.translation}
                {v.alternatives?.length ? <span className="muted"> · {v.alternatives.join(" · ")}</span> : null}
              </span>
              {v.notes && <span className="muted small">{v.notes}</span>}
              {v.attribution && (
                <small className="attribution">
                  {v.sourceUrl ? (
                    <a href={v.sourceUrl} target="_blank" rel="noreferrer">
                      {v.attribution}
                    </a>
                  ) : (
                    v.attribution
                  )}
                </small>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="actions">
        {practiceLink}
        {after && (
          <a className="button secondary" href={href.lesson(course.id, after.unit.id, after.lesson.id)}>
            {t("lesson.next")}: {after.lesson.title}
          </a>
        )}
      </div>
      <Credits credits={course.credits} />
    </>
  );
}

/** Explains what to do when this device can't speak the course language. */
function VoiceHelp({ status, languageName }: { status: VoiceStatus; languageName: string }) {
  const t = useT();
  if (status === "unsupported") return <p className="voice-help card">{t("voice.unsupported")}</p>;
  if (status !== "no-voice") return null;
  const lang = languageName;
  return (
    <details className="voice-help card">
      <summary>{t("voice.missing", { lang })}</summary>
      <ul>
        <li>{t("voice.android", { lang })}</li>
        <li>{t("voice.ios", { lang })}</li>
        <li>{t("voice.windows", { lang })}</li>
        <li>{t("voice.mac")}</li>
      </ul>
      <p className="muted">{t("voice.reload")}</p>
    </details>
  );
}
