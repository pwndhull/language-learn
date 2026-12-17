import { href } from "../router";

export function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p><a href={href.home()}>Back to all courses</a></p>
    </>
  );
}
