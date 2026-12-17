import { useEffect, useRef, useState } from "react";
import type { Course, Lesson, Unit } from "../course/types";
import { languageInfo } from "../course/languages";
import { href } from "../router";
import { useStoredState } from "../preferences";
import { SpeakButton } from "../components/SpeakButton";
import { speak, speechSupported, stopSpeaking, voiceStatus, type VoiceStatus } from "../speech";
import { Credits } from "./Credits";

const SLOW_RATE = 0.7;

/**
 * Step 1 shows a lesson's content, with tap-to-listen pronunciation. Interactive
 * exercises and spaced repetition review are added in step 2 (the core learning loop).
 */
export function LessonPage({ course, unit, lesson }: { course: Course; unit: Unit; lesson: Lesson }) {
  const [slow, setSlow] = useStoredState("speech-slow", "0");
  const rate = slow === "1" ? SLOW_RATE : 1;
  const [status, setStatus] = useState<VoiceStatus>("checking");
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const playRun = useRef(0);
  const languageName = languageInfo(course.target).name;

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

  return (
    <>
      <a className="back" href={href.course(course.id)}>← {course.name}: {unit.title}</a>
      <h1>{lesson.title}</h1>
      {lesson.intro && <p className="intro">{lesson.intro}</p>}
      <h2>New words</h2>
      {speechSupported() && lesson.vocabulary.length > 0 && (
        <div className="listen-bar">
          <button type="button" className="button" onClick={playAll} aria-pressed={playingIndex !== null}>
            {playingIndex !== null ? "■ Stop" : "▶ Play all"}
          </button>
          <label className="slow-toggle">
            <input type="checkbox" checked={slow === "1"} onChange={(e) => setSlow(e.target.checked ? "1" : "0")} />
            Slow
          </label>
          <span className="muted">Tap 🔊 to hear each one.</span>
        </div>
      )}
      <VoiceHelp status={status} languageName={languageName} />
      <table className="vocab">
        <thead>
          <tr>
            <th scope="col">{course.name}</th>
            <th scope="col">Meaning</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {lesson.vocabulary.map((v, i) => (
            <tr key={v.id} className={playingIndex === i ? "playing" : undefined}>
              <td lang={course.target}>
                <span className="term">
                  <SpeakButton
                    text={v.term}
                    lang={course.target}
                    rate={rate}
                    label={`Listen: ${v.term}`}
                    active={playingIndex === i}
                  />
                  <strong>{v.term}</strong>
                </span>
              </td>
              <td lang={course.source}>{v.translation}</td>
              <td className="muted">
                {v.notes}
                {v.attribution && (
                  <small className="attribution">
                    {v.sourceUrl ? <a href={v.sourceUrl} target="_blank" rel="noreferrer">{v.attribution}</a> : v.attribution}
                  </small>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="card coming-soon">
        <strong>Practice is coming soon.</strong> This lesson has {lesson.exercises.length} exercises ready; the
        interactive practice mode is the next part we're building.
      </div>
      <Credits credits={course.credits} />
    </>
  );
}

/** Explains what to do when this device can't speak the course language. */
function VoiceHelp({ status, languageName }: { status: VoiceStatus; languageName: string }) {
  if (status === "unsupported") {
    return (
      <p className="voice-help card">
        This browser can't read text aloud. Try Chrome, Safari or Edge to hear pronunciation.
      </p>
    );
  }
  if (status !== "no-voice") return null;
  return (
    <details className="voice-help card">
      <summary>No {languageName} voice found on this device. Tap 🔊 to try anyway, or add one.</summary>
      <ul>
        <li>
          <strong>Android:</strong> open Settings, search for "Text-to-speech", tap the gear next to Speech Services by
          Google, choose Install voice data, then download {languageName}.
        </li>
        <li>
          <strong>iPhone or iPad:</strong> Settings › Accessibility › Spoken Content › Voices, then add {languageName}.
        </li>
        <li>
          <strong>Windows:</strong> Settings › Time &amp; language › Speech, then add {languageName} voices.
        </li>
        <li>
          <strong>Mac:</strong> System Settings › Accessibility › Spoken Content › System voice › Manage voices.
        </li>
      </ul>
      <p className="muted">Reload this page after adding a voice.</p>
    </details>
  );
}
