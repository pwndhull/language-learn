import { formatNumber, useT, type MessageKey } from "../i18n";
import { streak, type ProgressData } from "../learn/progress";

export function Stars({ n, label }: { n: number; label?: string }) {
  return (
    <span className="stars" role="img" aria-label={label}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? "on" : undefined} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

export function StatTiles({ items }: { items: { label: MessageKey; value: number; icon?: string }[] }) {
  const t = useT();
  return (
    <dl className="stat-tiles">
      {items.map((s) => (
        <div key={s.label} className="stat">
          <dt>{t(s.label)}</dt>
          <dd>
            {s.icon && <span aria-hidden="true">{s.icon} </span>}
            {formatNumber(s.value, t.lang)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Today's XP against the daily goal, as a bar. */
export function GoalBar({ data, todayKey }: { data: ProgressData; todayKey: string }) {
  const t = useT();
  const xp = data.xp[todayKey] ?? 0;
  const goal = data.settings.dailyGoal;
  const met = xp >= goal;
  return (
    <div className="goal">
      <div className="goal-label">
        <span>{met ? t("goal.met") : t("goal.progress", { xp, goal })}</span>
        <span aria-hidden="true">🔥 {streak(data, todayKey).current}</span>
      </div>
      <progress max={goal} value={Math.min(xp, goal)} aria-label={t("goal.progress", { xp, goal })} />
    </div>
  );
}
