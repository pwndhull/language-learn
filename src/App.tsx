import { useEffect, useState } from "react";
import { courses, findCourse } from "./course/loader";
import { href, useRoute, type Route } from "./router";
import { I18nProvider, pickUiLanguage, useT } from "./i18n";
import { browserLanguage, NATIVE_KEY, useStoredValue } from "./preferences";
import { useProgress } from "./learn/progress";
import { HomePage } from "./pages/HomePage";
import { CoursePage } from "./pages/CoursePage";
import { LessonPage } from "./pages/LessonPage";
import { PracticePage } from "./pages/PracticePage";
import { ReviewHomePage, ReviewPage } from "./pages/ReviewPage";
import { NotesPage } from "./pages/NotesPage";
import { WordsPage } from "./pages/WordsPage";
import { ProgressPage } from "./pages/ProgressPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AboutPage } from "./pages/AboutPage";
import { NotFound } from "./pages/NotFound";

export function App() {
  const route = useRoute();
  const progress = useProgress();
  const native = useStoredValue(NATIVE_KEY);
  const lang = pickUiLanguage(progress.settings.uiLanguage, native, browserLanguage());

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nProvider lang={lang}>
      <Shell route={route} />
    </I18nProvider>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <HomePage courses={courses} />;
    case "progress":
      return <ProgressPage />;
    case "settings":
      return <SettingsPage />;
    case "about":
      return <AboutPage />;
    case "review-home":
      return <ReviewHomePage />;
    case "not-found":
      return <NotFound />;
  }
  const course = findCourse(route.courseId);
  if (!course) return <NotFound />;
  switch (route.name) {
    case "course":
      return <CoursePage course={course} />;
    case "review":
      return <ReviewPage key={course.id} course={course} />;
    case "notes":
      return <NotesPage course={course} />;
    case "words":
      return <WordsPage course={course} />;
  }
  const unit = course.unitData.find((u) => u.id === route.unitId);
  const lesson = unit?.lessons.find((l) => l.id === route.lessonId);
  if (!unit || !lesson) return <NotFound />;
  return route.name === "practice" ? (
    <PracticePage key={`${unit.id}/${lesson.id}`} course={course} unit={unit} lesson={lesson} />
  ) : (
    <LessonPage course={course} unit={unit} lesson={lesson} />
  );
}

const ICONS = {
  learn: "M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z",
  review: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4",
  progress: "M5 20V11M12 20V5M19 20v-6",
  settings: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
};

function Shell({ route }: { route: Route }) {
  const t = useT();
  const online = useOnline();
  const focus = route.name === "practice" || route.name === "review";
  const tab =
    route.name === "progress"
      ? "progress"
      : route.name === "settings" || route.name === "about"
        ? "settings"
        : route.name === "review-home"
          ? "review"
          : "learn";
  const links = [
    { id: "learn", label: t("nav.learn"), to: href.home() },
    { id: "review", label: t("nav.review"), to: href.reviewHome() },
    { id: "progress", label: t("nav.progress"), to: href.progress() },
    { id: "settings", label: t("nav.settings"), to: href.settings() },
  ] as const;

  return (
    <div className={`app${focus ? " focus-mode" : ""}`}>
      <a className="skip-link" href="#main" onClick={(e) => {
        e.preventDefault();
        document.getElementById("main")?.focus();
      }}>
        {t("nav.main")}
      </a>
      <header className="site-header">
        <a className="brand" href={href.home()}>
          Lingua <span>Aperta</span>
        </a>
        {!focus && (
          <nav className="top-nav" aria-label={t("nav.main")}>
            {links.map((l) => (
              <a key={l.id} href={l.to} aria-current={tab === l.id ? "page" : undefined}>
                {l.label}
              </a>
            ))}
          </nav>
        )}
      </header>
      {!online && (
        <p className="offline-banner" role="status">
          {t("offline.banner")}
        </p>
      )}
      <main id="main" tabIndex={-1}>
        <Page route={route} />
      </main>
      {!focus && (
        <footer className="site-footer">
          <p>{t("footer.text")}</p>
          <p>
            <a href={href.about()}>{t("nav.about")}</a> ·{" "}
            <a href="https://github.com/pwndhull/language-learn" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </p>
        </footer>
      )}
      {!focus && (
        <nav className="bottom-nav" aria-label={t("nav.main")}>
          {links.map((l) => (
            <a key={l.id} href={l.to} aria-current={tab === l.id ? "page" : undefined}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
                <path d={ICONS[l.id]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}
