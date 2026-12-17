import { href } from "../router";
import { useT } from "../i18n";

export function NotFound() {
  const t = useT();
  return (
    <>
      <h1>{t("notFound.title")}</h1>
      <p>
        <a href={href.home()}>{t("notFound.back")}</a>
      </p>
    </>
  );
}
