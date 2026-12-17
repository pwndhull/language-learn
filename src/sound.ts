/** Short feedback tones made with the Web Audio API, so there are no sound files to download. */
let ctx: AudioContext | undefined;

function tone(freqs: number[], duration = 0.12, type: OscillatorType = "sine") {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    let t = ctx.currentTime;
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
      t += duration * 0.8;
    }
  } catch {
    /* audio not available */
  }
}

export const sounds = {
  correct: () => tone([660, 880]),
  wrong: () => tone([300, 220], 0.16, "triangle"),
  done: () => tone([523, 659, 784, 1047], 0.14),
};

/** A tiny vibration on phones that support it (Android Chrome). */
export function buzz(ms = 30) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}
