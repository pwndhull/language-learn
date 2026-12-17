import { courses, findCourse } from "./course/loader";
import { href, useRoute } from "./router";
import { HomePage } from "./pages/HomePage";
import { CoursePage } from "./pages/CoursePage";
import { LessonPage } from "./pages/LessonPage";
import { NotFound } from "./pages/NotFound";

export function App() {
  const route = useRoute();

  let page;
  if (route.name === "home") page = <HomePage courses={courses} />;
  else if (route.name === "course") {
    const course = findCourse(route.courseId);
    page = course ? <CoursePage course={course} /> : <NotFound />;
  } else if (route.name === "lesson") {
    const course = findCourse(route.courseId);
    const unit = course?.unitData.find((u) => u.id === route.unitId);
    const lesson = unit?.lessons.find((l) => l.id === route.lessonId);
    page = course && unit && lesson ? <LessonPage course={course} unit={unit} lesson={lesson} /> : <NotFound />;
  } else page = <NotFound />;

  return (
    <>
      <header className="site-header">
        <a className="brand" href={href.home()}>
          Lingua <span>Aperta</span>
        </a>
        <nav>
          <a href="https://github.com/pwndhull/language-learn" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
      </header>
      <main>{page}</main>
      <footer className="site-footer">
        Free and open source. Code under MIT, courses under CC BY-SA 4.0.
      </footer>
    </>
  );
}
