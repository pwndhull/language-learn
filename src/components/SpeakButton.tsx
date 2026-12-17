import { useEffect, useRef, useState } from "react";
import { speak, speechSupported, stopSpeaking } from "../speech";

/** A small speaker button that reads `text` aloud in `lang`. Tap again to stop. */
export function SpeakButton({
  text,
  lang,
  rate = 1,
  label,
  active = false,
}: {
  text: string;
  lang: string;
  rate?: number;
  /** Accessible name, e.g. "Listen: Ciao". */
  label?: string;
  /** Show as speaking, e.g. while "Play all" reaches this row. */
  active?: boolean;
}) {
  const [speaking, setSpeaking] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  if (!speechSupported()) return null;

  const onClick = async () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    await speak(text, lang, { rate });
    if (mounted.current) setSpeaking(false);
  };

  const on = speaking || active;
  return (
    <button
      type="button"
      className={`speak${on ? " speaking" : ""}`}
      onClick={onClick}
      aria-label={label ?? `Listen: ${text}`}
      aria-pressed={on}
      title={on ? "Stop" : "Listen"}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <path
          className="waves"
          d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
