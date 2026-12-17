import { useT } from "../i18n";

const REPO = "https://github.com/pwndhull/language-learn";

export function AboutPage() {
  const t = useT();
  return (
    <article className="about">
      <h1>{t("about.title")}</h1>
      <p>{t("about.text")}</p>

      <h2 className="h2">{t("about.privacyTitle")}</h2>
      <p>{t("about.privacy")}</p>

      <h2 className="h2">{t("about.licenseTitle")}</h2>
      <ul>
        <li>
          <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
            {t("about.licenseCode")}
          </a>
        </li>
        <li>
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            {t("about.licenseContent")}
          </a>
        </li>
      </ul>

      <h2 className="h2">{t("about.creditsTitle")}</h2>
      <ul>
        <li>
          <a href="https://tatoeba.org" target="_blank" rel="noreferrer">
            Tatoeba
          </a>
          : {t("about.creditsTatoeba")}
        </li>
        <li>{t("about.creditsCore")}</li>
        <li>{t("about.creditsVoices")}</li>
      </ul>

      <h2 className="h2">{t("about.helpTitle")}</h2>
      <p>{t("about.help")}</p>
      <div className="actions">
        <a className="button" href={`${REPO}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer">
          {t("about.guide")}
        </a>
        <a className="button secondary" href={`${REPO}/issues/new/choose`} target="_blank" rel="noreferrer">
          {t("about.report")}
        </a>
        <a className="button secondary" href={REPO} target="_blank" rel="noreferrer">
          {t("about.source")}
        </a>
      </div>
    </article>
  );
}
