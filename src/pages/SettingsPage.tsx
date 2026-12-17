import { useRef, useState, type ReactNode } from "react";
import { languageName, UI_LANGUAGES, useT, type MessageKey } from "../i18n";
import {
  exportProgress,
  importProgress,
  replaceProgress,
  resetProgress,
  updateProgress,
  useProgress,
  type Settings,
} from "../learn/progress";
import { isIos, useInstallPrompt } from "../pwa";
import { useSpeechRate } from "../preferences";
import { dateKey } from "../learn/srs";

const GOALS: { xp: number; key: MessageKey }[] = [
  { xp: 10, key: "settings.goalCasual" },
  { xp: 30, key: "settings.goalRegular" },
  { xp: 50, key: "settings.goalSerious" },
  { xp: 80, key: "settings.goalIntense" },
];

function set<K extends keyof Settings>(key: K, value: Settings[K]) {
  updateProgress((d) => ({ ...d, settings: { ...d.settings, [key]: value } }));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card settings-section">
      <h2 className="h2">{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function SettingsPage() {
  const t = useT();
  const progress = useProgress();
  const settings = progress.settings;
  const [, slow, setSlow] = useSpeechRate();
  const install = useInstallPrompt();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string>("");

  const download = () => {
    const blob = new Blob([exportProgress(progress)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lingua-aperta-backup-${dateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restore = async (file: File | undefined) => {
    if (!file) return;
    try {
      replaceProgress(importProgress(await file.text()));
      setMessage(t("settings.importDone"));
    } catch (e) {
      setMessage(t("settings.importError", { msg: e instanceof Error ? e.message : String(e) }));
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <h1>{t("settings.title")}</h1>

      <Section title={t("settings.language")}>
        <select
          className="select"
          aria-label={t("settings.language")}
          value={settings.uiLanguage}
          onChange={(e) => set("uiLanguage", e.target.value)}
        >
          <option value="">{t("settings.followSpeak")}</option>
          {UI_LANGUAGES.map((code) => (
            <option key={code} value={code} lang={code}>
              {languageName(code, code)}
            </option>
          ))}
        </select>
      </Section>

      <Section title={t("settings.goal")}>
        <div className="radio-list" role="radiogroup" aria-label={t("settings.goal")}>
          {GOALS.map((g) => (
            <label key={g.xp} className={`radio-row${settings.dailyGoal === g.xp ? " on" : ""}`}>
              <input type="radio" name="goal" checked={settings.dailyGoal === g.xp} onChange={() => set("dailyGoal", g.xp)} />
              {t(g.key)}
            </label>
          ))}
        </div>
      </Section>

      <Section title={t("settings.input")}>
        <div className="segmented" role="radiogroup" aria-label={t("settings.input")}>
          {(["tiles", "keyboard"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={settings.inputMode === m}
              className={settings.inputMode === m ? "on" : undefined}
              onClick={() => set("inputMode", m)}
            >
              {t(m === "tiles" ? "settings.inputTiles" : "settings.inputKeyboard")}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t("settings.audio")}>
        <Toggle label={t("settings.autoplay")} checked={settings.autoplay} onChange={(v) => set("autoplay", v)} />
        <Toggle label={t("settings.slow")} checked={slow} onChange={setSlow} />
        <Toggle label={t("settings.sound")} checked={settings.sound} onChange={(v) => set("sound", v)} />
      </Section>

      <Section title={t("settings.install")}>
        {install.installed ? (
          <p>✅ {t("settings.installed")}</p>
        ) : (
          <>
            <p className="muted">{t("settings.installText")}</p>
            {install.canInstall ? (
              <button type="button" className="button" onClick={() => void install.install()}>
                {t("settings.installButton")}
              </button>
            ) : (
              <p>{isIos() ? t("settings.installIos") : t("settings.installOther")}</p>
            )}
          </>
        )}
      </Section>

      <Section title={t("settings.backup")}>
        <p className="muted">{t("settings.backupText")}</p>
        <div className="actions">
          <button type="button" className="button secondary" onClick={download}>
            ⬇ {t("settings.export")}
          </button>
          <button type="button" className="button secondary" onClick={() => fileRef.current?.click()}>
            ⬆ {t("settings.import")}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => void restore(e.target.files?.[0])}
          />
          <button
            type="button"
            className="button danger"
            onClick={() => {
              if (window.confirm(t("settings.resetConfirm"))) {
                resetProgress();
                setMessage(t("settings.resetDone"));
              }
            }}
          >
            {t("settings.reset")}
          </button>
        </div>
        <p role="status" aria-live="polite" className="small">
          {message}
        </p>
      </Section>
    </>
  );
}
