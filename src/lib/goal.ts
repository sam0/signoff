import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { GOAL_METRICS } from "@/db/schema";

export type GoalMetric = (typeof GOAL_METRICS)[number];

export type CurrentGoal = {
  metric: GoalMetric;
  target: number;
  by: Date | null;
  focus: string | null;
  // null until you set one; until then the default is used.
  setAt: Date | null;
};

const DEFAULT_TARGET = Number(process.env.FOLLOWER_GOAL ?? 1000);

export async function currentGoal(): Promise<CurrentGoal> {
  const [row] = await getDb().select().from(schema.goals).orderBy(desc(schema.goals.createdAt)).limit(1);
  if (!row) return { metric: "followers", target: DEFAULT_TARGET, by: null, focus: null, setAt: null };
  return { metric: row.metric, target: row.target, by: row.byDate, focus: row.focus, setAt: row.createdAt };
}

export const goalUnit = (m: GoalMetric) => (m === "followers" ? "followers" : "views a month");
