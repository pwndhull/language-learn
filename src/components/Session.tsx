import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import type { Course } from "../course/types";
import type { ChoiceQuestion, ListenQuestion, MatchQuestion, Question, TypeQuestion } from "../learn/session";
import { shuffle, seededRng } from "../learn/session";
import { checkAnswer, type Verdict } from "../learn/check";
import { updateProgress, useProgress } from "../learn/progress";
import { languageName, useT, type MessageKey } from "../i18n";
import { speak, speechSupported, stopSpeaking } from "../speech";
import { useSpeechRate, SLOW_RATE } from "../preferences";
import { sounds, buzz } from "../sound";
import { SpeakButton } from "./SpeakButton";

export interface Mistake {
  prompt: string;
  expected: string;
  lang: string;
}

export interface SessionResult {
  /** Questions that counted (skipped listening questions don't). */
  total: number;
  /** Answered right the first time. */
  correct: number;
  mistakes: Mistake[];
}

interface Feedback {
  verdict: Verdict;
  expected: string;
  expectedLang: string;
  /** Match questions finish with a count of wrong taps instead of a single answer. */
  matchMistakes?: number;
}

interface Entry {
  q: Question;
  retry: boolean;
  key: number;
}

/** Plays a practice or review session: one question at a time, with feedback, retries and a final score. */
export function Session({
  questions,
  course,
  exitHref,
  onFirstAnswer,
  onFinish,
}: {
  questions: Question[];
  course: Course;
  exitHref: string;
  onFirstAnswer?: (q: Question, verdict: Verdict) => void;
  onFinish: (r: SessionResult) => void;
}) {
  const t = useT();
  const progress = useProgress();
  const settings = progress.settings;
  const initial = useMemo(
    () =>
      questions
        .filter((q) => q.kind !== "listen" || speechSupported())
        .map((q, i): Entry => ({ q, retry: false, key: i })),
    [questions],
  );
  const [queue, setQueue] = useState<Entry[]>(initial);
  const [pos, setPos] = useState(0);
  const [total, setTotal] = useState(initial.length);
  const [answered, setAnswered] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [value, setValue] = useState<string | number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const entry = queue[pos];

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    if (feedback) continueRef.current?.focus();
  }, [feedback]);

  useEffect(() => {
    if (!entry && !finished.current) {
      finished.current = true;
      if (settings.sound) sounds.done();
      onFinish({ total, correct, mistakes });
    }
  }, [entry, total, correct, mistakes, onFinish, settings.sound]);

  if (!entry) return null;
  const q = entry.q;

  const resolve = (fb: Feedback, prompt: string) => {
    setFeedback(fb);
    const ok = fb.verdict !== "wrong";
    if (settings.sound) (ok ? sounds.correct : sounds.wrong)();
    if (!ok) buzz(60);
    if (!entry.retry) {
      setAnswered((n) => n + 1);
      if (ok) setCorrect((n) => n + 1);
      else setMistakes((m) => [...m, { prompt, expected: fb.expected, lang: fb.expectedLang }]);
      onFirstAnswer?.(q, fb.verdict);
    }
    // A wrong answer comes back once at the end (match questions don't, the pairs were all practised).
    if (!ok && !entry.retry && q.kind !== "match")
      setQueue((qs) => [...qs, { q, retry: true, key: qs.length + 1000 }]);
    if (settings.autoplay && fb.expectedLang === course.target && fb.expected && q.kind !== "listen")
      void speak(fb.expected, course.target);
  };

  const check = (e?: FormEvent) => {
    e?.preventDefault();
    if (feedback || value === null || value === "") return;
    if (q.kind === "choice") {
      const verdict: Verdict = value === q.answer ? "correct" : "wrong";
      resolve({ verdict, expected: q.choices[q.answer], expectedLang: q.choicesLang }, q.prompt);
    } else if (q.kind === "type" || q.kind === "listen") {
      const r = checkAnswer(String(value), q.answers);
      const lang = q.kind === "type" ? q.answerLang : q.lang;
      resolve({ verdict: r.verdict, expected: r.expected, expectedLang: lang }, q.kind === "type" ? q.prompt : q.text);
    }
  };

  const next = () => {
    stopSpeaking();
    setFeedback(null);
    setValue(null);
    setPos((p) => p + 1);
  };

  const skipListening = () => {
    stopSpeaking();
    const rest = queue.slice(pos);
    const dropped = rest.filter((e) => e.q.kind === "listen" && !e.retry).length;
    setQueue([...queue.slice(0, pos), ...rest.filter((e) => e.q.kind !== "listen")]);
    setTotal((n) => n - dropped);
    setValue(null);
  };

  const quit = (e: React.MouseEvent) => {
    if (answered > 0 && !window.confirm(t("q.quitConfirm"))) e.preventDefault();
  };

  const instruction = instructionText(q, course, t);
  // While feedback shows, the question just answered still counts as the current one.
  const shown = Math.min(answered + (feedback && !entry.retry ? 0 : 1), total);

  return (
    <div className="session">
      <div className="session-top">
        <a className="quit" href={exitHref} onClick={quit} aria-label={t("q.quit")} title={t("q.quit")}>
          ✕
        </a>
        <progress
          max={Math.max(total, 1)}
          value={answered}
          aria-label={t("q.progress", { n: shown, total })}
        />
        <span className="muted small" aria-hidden="true">
          {shown}/{total}
        </span>
      </div>

      <form className="question" onSubmit={check} key={entry.key}>
        <h1 className="instruction">{instruction}</h1>
        {entry.retry && <p className="muted small">{t("q.retry")}</p>}
        {q.kind === "choice" && (
          <ChoiceView q={q} course={course} value={value as number | null} onChange={setValue} onSubmit={() => check()} locked={!!feedback} feedback={feedback} />
        )}
        {q.kind === "type" && (
          <TypeView q={q} course={course} value={(value as string) ?? ""} onChange={setValue} locked={!!feedback} />
        )}
        {q.kind === "listen" && (
          <ListenView q={q} course={course} value={(value as string) ?? ""} onChange={setValue} locked={!!feedback} />
        )}
        {q.kind === "match" && (
          <MatchView
            q={q}
            locked={!!feedback}
            onDone={(wrongTaps) =>
              resolve(
                { verdict: wrongTaps === 0 ? "correct" : "wrong", expected: "", expectedLang: course.source, matchMistakes: wrongTaps },
                q.pairs.map((p) => p.term).join(", "),
              )
            }
          />
        )}

        {!feedback && q.kind !== "match" && (
          <div className="check-bar">
            {q.kind === "listen" && (
              <button type="button" className="button ghost" onClick={skipListening}>
                {t("q.skipListening")}
              </button>
            )}
            <button type="submit" className="button big" disabled={value === null || value === ""}>
              {t("q.check")}
            </button>
          </div>
        )}
      </form>

      {feedback && (
        <div className={`feedback ${feedback.verdict === "wrong" ? "bad" : "good"}`} role="status" aria-live="polite">
          <div className="feedback-text">
            <strong>{feedbackTitle(feedback, t)}</strong>
            {feedback.verdict !== "correct" && feedback.expected && (
              <span className="expected" lang={feedback.expectedLang}>
                {feedback.expected}
                {feedback.expectedLang === course.target && (
                  <SpeakButton text={feedback.expected} lang={course.target} label={t("common.listen", { text: feedback.expected })} />
                )}
              </span>
            )}
            {feedback.verdict === "wrong" && !entry.retry && q.kind !== "match" && (
              <span className="small">{t("fb.again")}</span>
            )}
          </div>
          <button type="button" className="button big" ref={continueRef} onClick={next}>
            {t("q.continue")}
          </button>
        </div>
      )}
    </div>
  );
}

function feedbackTitle(fb: Feedback, t: ReturnType<typeof useT>): string {
  if (fb.matchMistakes !== undefined) return fb.matchMistakes === 0 ? t("fb.correct") : t("fb.matchMistakes");
  const key: Record<Verdict, MessageKey> = { correct: "fb.correct", accent: "fb.accent", typo: "fb.typo", wrong: "fb.wrong" };
  return t(key[fb.verdict]);
}

function instructionText(q: Question, course: Course, t: ReturnType<typeof useT>): string {
  switch (q.instruction) {
    case "choose-meaning":
      return t("q.chooseMeaning");
    case "choose-term":
      return t("q.chooseTerm", { lang: languageName(course.target, t.lang) });
    case "translate-to-target":
    case "translate-to-source":
      return t("q.translateTo", { lang: languageName(q.kind === "type" ? q.answerLang : course.target, t.lang) });
    case "listen":
      return t("q.listen");
    case "match":
      return t("q.match");
    default:
      return q.kind === "type"
        ? t("q.translateTo", { lang: languageName(q.answerLang, t.lang) })
        : t("q.custom");
  }
}

/** Speaks text once when a question appears, if the learner wants that. */
function useAutoplay(text: string | undefined, lang: string, enabled: boolean) {
  const [rate] = useSpeechRate();
  useEffect(() => {
    if (!enabled || !text) return;
    const id = setTimeout(() => void speak(text, lang, { rate }), 250);
    return () => clearTimeout(id);
    // Only when the question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lang]);
}

function Prompt({ text, lang, course, speakable }: { text: string; lang: string; course: Course; speakable: boolean }) {
  const t = useT();
  const [rate] = useSpeechRate();
  return (
    <p className="prompt">
      {speakable && lang === course.target && (
        <SpeakButton text={text} lang={lang} rate={rate} label={t("common.listen", { text })} />
      )}
      <span lang={lang}>{text}</span>
    </p>
  );
}

function ChoiceView({
  q,
  course,
  value,
  onChange,
  onSubmit,
  locked,
  feedback,
}: {
  q: ChoiceQuestion;
  course: Course;
  value: number | null;
  onChange: (v: number) => void;
  onSubmit: () => void;
  locked: boolean;
  feedback: Feedback | null;
}) {
  const settings = useProgress().settings;
  const speakable = q.speakPrompt || q.promptLang === course.target;
  useAutoplay(speakable && q.promptLang === course.target ? q.prompt : undefined, course.target, settings.autoplay);
  const groupId = useId();

  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      // Enter checks the picked answer, unless a button has focus and handles Enter itself.
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        onSubmit();
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= q.choices.length) onChange(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, q.choices.length, onChange, onSubmit]);

  return (
    <>
      <Prompt text={q.prompt} lang={q.promptLang} course={course} speakable={speakable} />
      <div className="choices" role="radiogroup" aria-labelledby={groupId}>
        <span id={groupId} hidden>
          {q.prompt}
        </span>
        {q.choices.map((c, i) => {
          const state = feedback ? (i === q.answer ? "right" : i === value ? "wrong" : "") : value === i ? "picked" : "";
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={value === i}
              className={`choice ${state}`}
              disabled={locked}
              onClick={() => {
                onChange(i);
                if (q.choicesLang === course.target && settings.autoplay) void speak(c, course.target);
              }}
              lang={q.choicesLang}
            >
              <span className="key" aria-hidden="true">{i + 1}</span>
              {c}
            </button>
          );
        })}
      </div>
    </>
  );
}

const ACCENTS: Record<string, string[]> = {
  it: ["à", "è", "é", "ì", "ò", "ù"],
  es: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  fr: ["à", "â", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "ù", "û"],
  de: ["ä", "ö", "ü", "ß"],
  pt: ["á", "â", "ã", "à", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"],
};

/** Answer by tapping word tiles or by typing, as the learner prefers. */
function AnswerInput({
  tiles,
  lang,
  value,
  onChange,
  locked,
}: {
  tiles: string[];
  lang: string;
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
}) {
  const t = useT();
  const settings = useProgress().settings;
  const [picked, setPicked] = useState<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const useTiles = settings.inputMode === "tiles" && tiles.length > 0;
  const inputId = useId();

  const setMode = (mode: "tiles" | "keyboard") => {
    updateProgress((d) => ({ ...d, settings: { ...d.settings, inputMode: mode } }));
    setPicked([]);
    onChange("");
  };

  useEffect(() => {
    if (!useTiles && !locked) inputRef.current?.focus({ preventScroll: true });
  }, [useTiles, locked]);

  const pickTiles = (next: number[]) => {
    setPicked(next);
    onChange(next.map((i) => tiles[i]).join(" "));
  };

  const insert = (ch: string) => {
    const el = inputRef.current;
    if (!el) return onChange(value + ch);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + ch + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  return (
    <div className="answer-input">
      {useTiles ? (
        <>
          <div className="tile-answer" aria-label={t("q.yourAnswer")} lang={lang}>
            {picked.length === 0 && <span className="muted">{t("q.tilesHelp")}</span>}
            {picked.map((ti, i) => (
              <button
                key={`${ti}-${i}`}
                type="button"
                className="tile"
                disabled={locked}
                onClick={() => pickTiles(picked.filter((_, j) => j !== i))}
              >
                {tiles[ti]}
              </button>
            ))}
          </div>
          <div className="tile-bank" lang={lang}>
            {tiles.map((tile, i) => (
              <button
                key={i}
                type="button"
                className="tile"
                disabled={locked || picked.includes(i)}
                aria-hidden={picked.includes(i) || undefined}
                onClick={() => pickTiles([...picked, i])}
              >
                {tile}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <label htmlFor={inputId} className="visually-hidden">
            {t("q.yourAnswer")}
          </label>
          <input
            id={inputId}
            ref={inputRef}
            className="answer-box"
            lang={lang}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={locked}
            placeholder={t("q.typeHere")}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
          />
          {ACCENTS[lang] && !locked && (
            <div className="accent-keys">
              {ACCENTS[lang].map((ch) => (
                <button key={ch} type="button" className="tile small" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(ch)}>
                  {ch}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {!locked && (
        <div className="input-mode">
          {useTiles ? (
            <>
              <button type="button" className="linkish" onClick={() => setMode("keyboard")}>
                ⌨ {t("q.useKeyboard")}
              </button>
              {picked.length > 0 && (
                <button type="button" className="linkish" onClick={() => pickTiles([])}>
                  {t("q.clear")}
                </button>
              )}
            </>
          ) : (
            tiles.length > 0 && (
              <button type="button" className="linkish" onClick={() => setMode("tiles")}>
                ▦ {t("q.useTiles")}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

function TypeView({
  q,
  course,
  value,
  onChange,
  locked,
}: {
  q: TypeQuestion;
  course: Course;
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
}) {
  const settings = useProgress().settings;
  const speakable = q.speakPrompt || q.promptLang === course.target;
  useAutoplay(q.promptLang === course.target ? q.prompt : undefined, course.target, settings.autoplay && speakable);
  return (
    <>
      <Prompt text={q.prompt} lang={q.promptLang} course={course} speakable={speakable} />
      <AnswerInput tiles={q.tiles} lang={q.answerLang} value={value} onChange={onChange} locked={locked} />
    </>
  );
}

function ListenView({
  q,
  course,
  value,
  onChange,
  locked,
}: {
  q: ListenQuestion;
  course: Course;
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
}) {
  const t = useT();
  const [rate] = useSpeechRate();
  const [playing, setPlaying] = useState<"normal" | "slow" | null>(null);
  const play = async (which: "normal" | "slow") => {
    setPlaying(which);
    await speak(q.text, q.lang, { rate: which === "slow" ? SLOW_RATE : rate });
    setPlaying(null);
  };
  useEffect(() => {
    const id = setTimeout(() => void play("normal"), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.text]);
  return (
    <>
      <div className="listen-buttons">
        <button type="button" className={`listen-big${playing === "normal" ? " speaking" : ""}`} onClick={() => play("normal")} aria-label={t("q.play")}>
          <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
            <path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" className={`listen-slow${playing === "slow" ? " speaking" : ""}`} onClick={() => play("slow")} aria-label={t("q.playSlow")}>
          🐢
        </button>
      </div>
      {locked && (
        <p className="prompt" lang={q.lang}>
          {q.text}
        </p>
      )}
      <AnswerInput tiles={q.tiles} lang={course.target} value={value} onChange={onChange} locked={locked} />
    </>
  );
}

function MatchView({ q, locked, onDone }: { q: MatchQuestion; locked: boolean; onDone: (wrongTaps: number) => void }) {
  const right = useMemo(() => shuffle(q.pairs, seededRng(q.pairs.length * 7919 + q.pairs[0].id.length)), [q.pairs]);
  const [leftPick, setLeftPick] = useState<string | null>(null);
  const [rightPick, setRightPick] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [wrongTaps, setWrongTaps] = useState(0);
  const settings = useProgress().settings;

  useEffect(() => {
    if (!leftPick || !rightPick) return;
    if (leftPick === rightPick) {
      const next = [...matched, leftPick];
      setMatched(next);
      if (settings.sound) sounds.correct();
      if (next.length === q.pairs.length) setTimeout(() => onDone(wrongTaps), 250);
    } else {
      setWrongTaps((n) => n + 1);
      setWrong([leftPick, rightPick]);
      if (settings.sound) sounds.wrong();
      buzz(40);
      setTimeout(() => setWrong([]), 500);
    }
    setLeftPick(null);
    setRightPick(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftPick, rightPick]);

  const cls = (id: string, picked: boolean, side: string) =>
    `tile match ${matched.includes(id) ? "matched" : ""} ${picked ? "picked" : ""} ${wrong.includes(id) && side ? "shake" : ""}`;

  return (
    <div className="match-grid">
      <div className="match-col" lang={q.targetLang}>
        {q.pairs.map((p) => (
          <button
            key={p.id}
            type="button"
            className={cls(p.id, leftPick === p.id, "l")}
            disabled={locked || matched.includes(p.id)}
            aria-pressed={leftPick === p.id}
            onClick={() => {
              setLeftPick(p.id);
              if (settings.autoplay) void speak(p.term, q.targetLang);
            }}
          >
            {p.term}
          </button>
        ))}
      </div>
      <div className="match-col" lang={q.sourceLang}>
        {right.map((p) => (
          <button
            key={p.id}
            type="button"
            className={cls(p.id, rightPick === p.id, "r")}
            disabled={locked || matched.includes(p.id)}
            aria-pressed={rightPick === p.id}
            onClick={() => setRightPick(p.id)}
          >
            {p.meaning}
          </button>
        ))}
      </div>
    </div>
  );
}
