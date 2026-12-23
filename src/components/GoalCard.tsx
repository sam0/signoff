import { GoalEditor } from "@/components/GoalEditor";
import { formatNumber } from "@/lib/format";
import { DAY, type GoalStatus } from "@/lib/insights";
import type { CurrentGoal } from "@/lib/goal";

// Where you are, where you're going, and whether you'll make it.
export function GoalCard({ goal, status: g, now }: { goal: CurrentGoal; status: GoalStatus; now: Date }) {
  return (
    <section className="card goal" aria-label="Your goal">
      <div className="goal-top">
        <span className="goal-now">
          <span className="glance-num">{g.current === null ? "–" : formatNumber(g.current)}</span>
          <span className="glance-unit">
            of {formatNumber(g.target)} {g.unit}
          </span>
        </span>
        <GoalEditor
          metric={goal.metric}
          target={goal.target}
          by={goal.by?.toISOString().slice(0, 10) ?? null}
          focus={goal.focus}
          isSet={goal.setAt !== null}
          tomorrow={new Date(now.getTime() + DAY).toISOString().slice(0, 10)}
        />
      </div>
      <div
        className="goal-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={g.target}
        aria-valuenow={Math.min(g.current ?? 0, g.target)}
        aria-label={`${formatNumber(g.current ?? 0)} of ${formatNumber(g.target)} ${g.unit}`}
      >
        <div className="goal-fill" style={{ width: `${Math.max(g.progress * 100, 1)}%` }} />
      </div>
      <p className={`goal-line${g.behind ? " behind" : ""}`}>{g.line}</p>
    </section>
  );
}
