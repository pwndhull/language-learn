import type { Credit } from "../course/types";
import { useT } from "../i18n";

export function Credits({ credits }: { credits?: Credit[] }) {
  const t = useT();
  if (!credits?.length) return null;
  return (
    <p className="muted credits">
      {t("common.materialFrom")}{" "}
      {credits.map((c, i) => (
        <span key={c.name}>
          {i > 0 && ", "}
          <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a> ({c.license})
        </span>
      ))}
      .
    </p>
  );
}
