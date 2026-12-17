import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { I18nProvider, UI_LANGUAGES } from "./i18n";
import { courses } from "./course/loader";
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

/** Renders every page once per interface language, to catch crashes and missing text. */
describe("pages render", () => {
  for (const lang of UI_LANGUAGES) {
    it(`in ${lang}`, () => {
      const wrap = (el: React.ReactNode) => renderToString(<I18nProvider lang={lang}>{el}</I18nProvider>);
      const c = courses.find((x) => x.id === "it-en")!;
      const unit = c.unitData[0];
      const lesson = unit.lessons[0];
      const pages = [
        <HomePage courses={courses} />,
        <CoursePage course={c} />,
        <LessonPage course={c} unit={unit} lesson={lesson} />,
        <PracticePage course={c} unit={unit} lesson={lesson} />,
        <ReviewHomePage />,
        <ReviewPage course={c} />,
        <NotesPage course={c} />,
        <WordsPage course={c} />,
        <ProgressPage />,
        <SettingsPage />,
        <AboutPage />,
        <NotFound />,
      ];
      for (const p of pages) {
        const html = wrap(p);
        expect(html.length).toBeGreaterThan(20);
        expect(html).not.toMatch(/\b(?:nav|home|q|fb|res|settings|about)\.[a-zA-Z]+\b(?![^<]*>)/);
      }
    });
  }
});

describe("every lesson's practice renders", () => {
  for (const c of courses) {
    it(c.id, () => {
      for (const unit of c.unitData)
        for (const lesson of unit.lessons) {
          const html = renderToString(
            <I18nProvider lang={c.source}>
              <PracticePage course={c} unit={unit} lesson={lesson} />
              <LessonPage course={c} unit={unit} lesson={lesson} />
            </I18nProvider>,
          );
          expect(html).toContain("session");
        }
    });
  }
});
