import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { METRIC_NAMES } from "@/db/schema";
import { currentGoal, type CurrentGoal } from "@/lib/goal";
import { IMPORTED_BY } from "@/lib/proposals";

// Creator analytics, computed from what agents report. No AI here: plain
// arithmetic over decisions, outcomes and metric snapshots.

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number] | null; // null = all time
const MISSED_DAYS_WINDOW = 14;
// A prediction is only scored once its latest snapshot is this old, so a
// 1-hour snapshot doesn't count as a miss.
const SCORE_AFTER_HOURS = 72;
const TZ = "America/Los_Angeles";

type PostedRow = {
  id: string;
  title: string;
  action_type: string;
  format: string | null;
  signal_tags: string[];
  prediction_metric: (typeof METRIC_NAMES)[number] | null;
  prediction_value: number | null;
  posted_at: string;
  result_url: string | null;
  metrics_at: string | null;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  follows: number | null;
  avg_watch_seconds: number | null;
};

export type Post = {
  id: string;
  title: string;
  actionType: string;
  // payload_json.format when the agent sends one (e.g. guess_the_player); groups "What's working".
  format: string | null;
  signalTags: string[];
  postedAt: Date;
  resultUrl: string | null;
  views: number | null;
  follows: number | null;
  shares: number | null;
  saves: number | null;
  comments: number | null;
  avgWatchSeconds: number | null;
  metricsAt: Date | null;
  prediction: { metric: string; value: number; actual: number | null; scored: boolean; hit: boolean | null } | null;
};

export type GroupRow = {
  key: string;
  posts: number;
  avgViews: number | null;
  // Median: one breakout post doesn't make a format look good.
  medViews: number | null;
  avgFollows: number | null;
  hitRate: number | null;
  scored: number;
};

export type Stats = {
  followers: {
    agent: string | null;
    latest: number | null;
    change7d: number | null;
    series: { at: Date; followers: number }[];
  };
  goal: CurrentGoal;
  // Newest Instagram number the agent sent (followers or post metrics).
  syncedAt: Date | null;
  window: Range;
  posts: Post[];
  totals: {
    posts: number;
    avgViews: number | null;
    followsPer1k: number | null;
    shareRate: number | null;
    saveRate: number | null;
    zeroCommentRate: number | null;
    avgWatchSeconds: number | null;
  };
  predictions: { scored: number; hits: number; waiting: number; medianRatio: number | null };
  decisions: {
    approved: number;
    edited: number;
    rejected: number;
    expired: number;
    noted: number; // decisions where you left a note
    medianMinutesToDecide: number | null;
  };
  missedDays: { missed: number; of: number };
  byFormat: GroupRow[];
  bySignal: GroupRow[];
};

const n = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function avg(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

// sum(num) / sum(den) over posts where both are known.
function ratio(posts: Post[], num: keyof Post, den: keyof Post): number | null {
  let a = 0;
  let b = 0;
  for (const p of posts) {
    const x = p[num];
    const y = p[den];
    if (typeof x === "number" && typeof y === "number" && y > 0) {
      a += x;
      b += y;
    }
  }
  return b > 0 ? a / b : null;
}

function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

export function group(posts: Post[], keysOf: (p: Post) => string[]): GroupRow[] {
  const map = new Map<string, Post[]>();
  for (const p of posts) for (const k of keysOf(p)) map.set(k, [...(map.get(k) ?? []), p]);
  return [...map.entries()]
    .map(([key, ps]) => {
      const scored = ps.filter((p) => p.prediction?.scored);
      return {
        key,
        posts: ps.length,
        avgViews: avg(ps.map((p) => p.views)),
        medViews: median(ps.map((p) => p.views).filter((v): v is number => v !== null)),
        avgFollows: avg(ps.map((p) => p.follows)),
        scored: scored.length,
        hitRate: scored.length ? scored.filter((p) => p.prediction?.hit).length / scored.length : null,
      };
    })
    .sort((a, b) => (b.medViews ?? -1) - (a.medViews ?? -1));
}

export async function getStats(days: Range = 30, now = new Date()): Promise<Stats> {
  const db = getDb();
  const since = (days === null ? new Date(0) : new Date(now.getTime() - days * 86_400_000)).toISOString();
  const followersSince = (days === null ? new Date(0) : new Date(now.getTime() - Math.max(days, 30) * 86_400_000)).toISOString();

  const [postedRows, decisionRows, followerRows, goal] = await Promise.all([
    db.execute(sql`
      WITH o AS (
        SELECT DISTINCT ON (proposal_id) proposal_id, status, result_url, reported_at
        FROM outcomes ORDER BY proposal_id, reported_at DESC
      ),
      m AS (
        SELECT DISTINCT ON (proposal_id) *
        FROM metrics ORDER BY proposal_id, recorded_at DESC
      )
      SELECT p.id, p.title, p.action_type, p.payload_json->>'format' AS format, p.signal_tags, p.prediction_metric, p.prediction_value,
             o.reported_at AS posted_at, o.result_url, m.recorded_at AS metrics_at,
             m.views, m.reach, m.likes, m.comments, m.shares, m.saves, m.follows, m.avg_watch_seconds
      FROM proposals p
      JOIN o ON o.proposal_id = p.id AND o.status = 'done'
      LEFT JOIN m ON m.proposal_id = p.id
      WHERE o.reported_at > ${since}
        -- Content only. Comment replies and growth ideas are proposals too, but not posts.
        AND (m.views IS NOT NULL OR p.action_type ~ '_(reel|post|story|carousel|short|video)$')
      ORDER BY o.reported_at DESC
    `),
    db.execute(sql`
      SELECT d.decision, d.edited_body IS NOT NULL AS edited, nullif(trim(d.note), '') IS NOT NULL AS noted,
             EXTRACT(EPOCH FROM (d.decided_at - p.created_at)) / 60 AS minutes
      FROM decisions d JOIN proposals p ON p.id = d.proposal_id
      WHERE d.decided_at > ${since} AND d.decided_by <> ${IMPORTED_BY}
    `),
    db.execute(sql`
      WITH latest AS (
        SELECT agent_id FROM account_stats ORDER BY recorded_at DESC LIMIT 1
      )
      SELECT s.followers, s.recorded_at, a.name AS agent
      FROM account_stats s JOIN latest l ON l.agent_id = s.agent_id
      JOIN agents a ON a.id = s.agent_id
      WHERE s.recorded_at > ${followersSince}
      ORDER BY s.recorded_at
    `),
    currentGoal(),
  ]);

  const [expiredRow] = (await db.execute(sql`
    SELECT count(*)::int AS c FROM proposals
    WHERE status = 'expired' AND expires_at > ${since}
  `)) as unknown as { c: number }[];

  const posts: Post[] = (postedRows as unknown as PostedRow[]).map((r) => {
    const metricsAt = r.metrics_at ? new Date(r.metrics_at) : null;
    const postedAt = new Date(r.posted_at);
    let prediction: Post["prediction"] = null;
    if (r.prediction_metric && r.prediction_value !== null) {
      const actual = n((r as unknown as Record<string, unknown>)[r.prediction_metric]);
      const scored =
        actual !== null && !!metricsAt && metricsAt.getTime() - postedAt.getTime() >= SCORE_AFTER_HOURS * 3_600_000;
      prediction = {
        metric: r.prediction_metric,
        value: Number(r.prediction_value),
        actual,
        scored,
        hit: scored ? (actual as number) >= Number(r.prediction_value) : null,
      };
    }
    return {
      id: r.id,
      title: r.title,
      actionType: r.action_type,
      format: r.format ?? null,
      signalTags: r.signal_tags ?? [],
      postedAt,
      resultUrl: r.result_url,
      views: n(r.views),
      follows: n(r.follows),
      shares: n(r.shares),
      saves: n(r.saves),
      comments: n(r.comments),
      avgWatchSeconds: n(r.avg_watch_seconds),
      metricsAt,
      prediction,
    };
  });

  // Followers
  const series = (followerRows as unknown as { followers: number; recorded_at: string; agent: string }[]).map((r) => ({
    at: new Date(r.recorded_at),
    followers: Number(r.followers),
  }));
  const latest = series.at(-1) ?? null;
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const base = [...series].reverse().find((s) => s.at.getTime() <= weekAgo) ?? series[0] ?? null;
  const change7d = latest && base && base !== latest ? latest.followers - base.followers : null;

  // Predictions
  const withPrediction = posts.filter((p) => p.prediction);
  const scored = withPrediction.filter((p) => p.prediction!.scored);
  const ratios = scored
    .filter((p) => p.prediction!.value > 0)
    .map((p) => (p.prediction!.actual as number) / p.prediction!.value);

  // Decisions
  const drows = decisionRows as unknown as { decision: string; edited: boolean; noted: boolean; minutes: string }[];
  const approved = drows.filter((d) => d.decision === "approved");

  // Missed days: days in the last two weeks with nothing posted.
  const postedDays = new Set(posts.map((p) => dayKey(p.postedAt)));
  let missed = 0;
  for (let i = 1; i <= MISSED_DAYS_WINDOW; i++) {
    if (!postedDays.has(dayKey(new Date(now.getTime() - i * 86_400_000)))) missed++;
  }

  const withComments = posts.filter((p) => p.comments !== null);

  return {
    followers: {
      agent: (followerRows as unknown as { agent: string }[])[0]?.agent ?? null,
      latest: latest?.followers ?? null,
      change7d,
      series,
    },
    goal,
    syncedAt: (() => {
      const times = [latest?.at.getTime() ?? 0, ...posts.map((p) => p.metricsAt?.getTime() ?? 0)];
      const max = Math.max(...times);
      return max > 0 ? new Date(max) : null;
    })(),
    window: days,
    posts,
    totals: {
      posts: posts.length,
      avgViews: avg(posts.map((p) => p.views)),
      followsPer1k: (() => {
        const r = ratio(posts, "follows", "views");
        return r === null ? null : r * 1000;
      })(),
      shareRate: ratio(posts, "shares", "views"),
      saveRate: ratio(posts, "saves", "views"),
      zeroCommentRate: withComments.length
        ? withComments.filter((p) => p.comments === 0).length / withComments.length
        : null,
      avgWatchSeconds: avg(posts.map((p) => p.avgWatchSeconds)),
    },
    predictions: {
      scored: scored.length,
      hits: scored.filter((p) => p.prediction!.hit).length,
      waiting: withPrediction.length - scored.length,
      medianRatio: median(ratios),
    },
    decisions: {
      approved: approved.length,
      edited: approved.filter((d) => d.edited).length,
      rejected: drows.filter((d) => d.decision === "rejected").length,
      expired: expiredRow?.c ?? 0,
      noted: drows.filter((d) => d.noted).length,
      medianMinutesToDecide: median(drows.map((d) => Number(d.minutes))),
    },
    missedDays: { missed, of: MISSED_DAYS_WINDOW },
    byFormat: group(posts, (p) => [p.format ?? p.actionType]),
    bySignal: group(posts, (p) => p.signalTags),
  };
}
