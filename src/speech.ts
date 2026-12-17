/**
 * Read-aloud using the browser's own speech engine (Web Speech API).
 *
 * No server, no account and no audio files: the phone or computer speaks the
 * text with a voice it already has. Works in Chrome (Android and desktop),
 * Safari (iPhone, iPad, Mac) and Edge. When a device has no voice for a
 * language, we still ask the engine to speak it (Android often fetches one on
 * demand) and the page shows how to install a voice.
 */

/** The parts of SpeechSynthesisVoice we use, so tests can pass plain objects. */
export interface VoiceLike {
  lang: string;
  name: string;
  localService: boolean;
  default: boolean;
}

/** Usual region for each language when a device has several, e.g. Italian from Italy rather than Switzerland. */
const PREFERRED_REGION: Record<string, string> = {
  it: "it-it",
  es: "es-es",
  fr: "fr-fr",
  de: "de-de",
  pt: "pt-br",
  en: "en-us",
  hi: "hi-in",
};

/** "it_IT" (older Android) and "it-IT" both become "it-it". */
export function normalizeLang(lang: string): string {
  return lang.trim().replace(/_/g, "-").toLowerCase();
}

/** Language part only: "it-IT" -> "it". */
export function baseLang(lang: string): string {
  return normalizeLang(lang).split("-")[0];
}

/**
 * The best voice for a language, or undefined when the device has none.
 * Prefers the exact locale asked for, then the language's usual region,
 * then voices that work offline, then the device's default.
 */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], lang: string): V | undefined {
  const wanted = normalizeLang(lang);
  const base = baseLang(lang);
  const preferred = wanted.includes("-") ? wanted : PREFERRED_REGION[base];
  const matches = voices.filter((v) => baseLang(v.lang) === base);
  if (matches.length === 0) return undefined;
  const score = (v: V) =>
    (normalizeLang(v.lang) === wanted ? 8 : 0) +
    (preferred && normalizeLang(v.lang) === preferred ? 4 : 0) +
    (v.localService ? 2 : 0) +
    (v.default ? 1 : 0);
  return [...matches].sort((a, b) => score(b) - score(a))[0];
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

let voicesPromise: Promise<SpeechSynthesisVoice[]> | undefined;

/**
 * Voices load late in Chrome, especially on Android: getVoices() is empty at
 * first and fills in after a "voiceschanged" event. Wait a little for them.
 */
export function loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  voicesPromise ??= new Promise((resolve) => {
    let done = false;
    let timedOut = false;
    let poll: ReturnType<typeof setInterval> | undefined;
    const finish = () => {
      if (done) return;
      const list = synth.getVoices();
      if (list.length === 0 && !timedOut) return;
      done = true;
      synth.removeEventListener("voiceschanged", finish);
      clearInterval(poll);
      // Let a later call try again if none had loaded yet.
      if (list.length === 0) voicesPromise = undefined;
      resolve(list);
    };
    synth.addEventListener("voiceschanged", finish);
    // Some browsers never fire the event, so also check now and then.
    poll = setInterval(finish, 250);
    setTimeout(() => {
      timedOut = true;
      finish();
    }, timeoutMs);
  });
  return voicesPromise;
}

export interface SpeakOptions {
  /** 1 is normal speed. 0.7 is a good "slow" for learners. */
  rate?: number;
}

let speechId = 0;

/**
 * Speak `text` in `lang`. Stops anything already speaking first.
 * Resolves true when the text was spoken to the end, false when something
 * else stopped or replaced it. Never rejects.
 */
export async function speak(text: string, lang: string, { rate = 1 }: SpeakOptions = {}): Promise<boolean> {
  if (!speechSupported() || !text.trim()) return false;
  const id = ++speechId;
  const synth = window.speechSynthesis;
  // Use the voice list straight away when it's there: iPhone Safari only
  // speaks when speak() runs soon after the tap.
  const ready = synth.getVoices();
  const voice = pickVoice(ready.length > 0 ? ready : await loadVoices(), lang);
  if (id !== speechId) return false;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  // Set both: some Android engines ignore `voice` but follow `lang`.
  utterance.lang = voice?.lang.replace(/_/g, "-") ?? lang;
  if (voice) utterance.voice = voice;
  utterance.rate = rate;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const end = () => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve(id === speechId);
    };
    utterance.onend = end;
    utterance.onerror = end;
    // Android Chrome sometimes never fires onend; don't leave the button stuck.
    const guard = setTimeout(end, 8000 + (text.length * 200) / rate);
    synth.speak(utterance);
    // Chrome can get stuck paused after the tab was in the background.
    if (synth.paused) synth.resume();
  });
}

export function stopSpeaking(): void {
  speechId++;
  if (speechSupported()) window.speechSynthesis.cancel();
}

export type VoiceStatus = "checking" | "ready" | "no-voice" | "unsupported";

/** Whether this device can speak `lang`, for showing help when it can't. */
export async function voiceStatus(lang: string): Promise<Exclude<VoiceStatus, "checking">> {
  if (!speechSupported()) return "unsupported";
  const voices = await loadVoices();
  return pickVoice(voices, lang) ? "ready" : "no-voice";
}
