import type { Credit } from "../course/types";

export function Credits({ credits }: { credits?: Credit[] }) {
  if (!credits?.length) return null;
  return (
    <p className="muted credits">
      Material from{" "}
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
