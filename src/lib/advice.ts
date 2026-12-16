import { compactNumber, humanize } from "@/lib/labels";
import type { GroupRow, Post, Stats } from "@/lib/stats";

// Plain-English recommendations, computed from the numbers the agent reports
// (Instagram views, follows, follower counts). No AI: fixed rules with
// thresholds, so every recommendation can show its own math.

const TZ = "America/Los_Angeles";
const DAY = 86_400_000;
const MIN_POSTS = 2; // a format needs at least this many posts to be judged
const LIFT = 1.3; // "clearly better" means 30% above average
const DROP = 0.7; // "clearly worse" means 30% below average

export type Pace = {
  perDay: number | null;
  goalDate: Date | null; // null when not growing, or already there
  reached: boolean;
};

export type Reco = {
  id: string;
  title: string;
  why: string;
  whyNow: string;
  forGoal: string;
  gainPerWeek: number; // estimated extra followers per week, for ranking
};

export type Learning = { label: string; value: string; detail: string; href?: string };

export type PendingLite = {
  format: string | null;
  expiresAt: Date | null;
  predictionMetric: string | null;
  predictionValue: number | null;
};

const SMALL = new Set(["the", "a", "an", "of", "on", "in", "vs", "and", "to"]);

export function formatName(key: string): string {
  return humanize(key)
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

const round = (v: number) => Math.round(v);
const one = (v: number) => (v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, ""));

export function pace(stats: Stats, now = new Date()): Pace {
  const f = stats.followers;
  if (f.latest === null) return { perDay: null, goalDate: null, reached: false };
  if (f.latest >= f.goal) return { perDay: null, goalDate: null, reached: true };
  // Growth over the last week (same window as "this week"), at least 3 days.
  const cutoff = now.getTime() - 7 * DAY;
  const start = [...f.series].reverse().find((p) => p.at.getTime() <= cutoff) ?? f.series[0];
  const end = f.series.at(-1)!;
  const days = (end.at.getTime() - start.at.getTime()) / DAY;
  if (days < 3) return { perDay: null, goalDate: null, reached: false };
  const perDay = (end.followers - start.followers) / days;
  if (perDay <= 0) return { perDay, goalDate: null, reached: false };
  const goalDate = new Date(end.at.getTime() + ((f.goal - end.followers) / perDay) * DAY);
  return { perDay, goalDate, reached: false };
}

export function shortDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: TZ }).format(d);
}

// The yardstick: follows per post when Instagram gives them, otherwise views.
// Instagram often doesn't report follows per reel, so views is the usual one.
type Yard = {
  metric: "follows" | "views";
  unit: string; // "followers" or "views"
  post: (p: Post) => number | null;
  row: (r: GroupRow) => number | null;
  fmt: (v: number) => string;
  // Converts yardstick units to followers; null when we can't tell.
  toFollowers: ((v: number) => number) | null;
};

function yardstick(stats: Stats): Yard {
  const posts = stats.posts;
  const withFollows = posts.filter((p) => p.follows !== null).length;
  if (posts.length > 0 && withFollows / posts.length >= 0.5) {
    return {
      metric: "follows",
      unit: "followers",
      post: (p) => p.follows,
      row: (r) => r.avgFollows,
      fmt: one,
      toFollowers: (v) => v,
    };
  }
  const rate = followersPerView(stats);
  return {
    metric: "views",
    unit: "views",
    post: (p) => p.views,
    row: (r) => r.avgViews,
    fmt: (v) => compactNumber(v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v)),
    toFollowers: rate === null ? null : (v) => v * rate,
  };
}

// Account-level conversion: followers gained per view, over the span we have
// both follower counts and posts for.
export function followersPerView(stats: Stats): number | null {
  if (stats.totals.followsPer1k !== null && stats.posts.filter((p) => p.follows !== null).length >= 5) {
    return stats.totals.followsPer1k / 1000;
  }
  const s = stats.followers.series;
  if (s.length < 2) return null;
  const from = s[0].at.getTime();
  const to = s.at(-1)!.at.getTime();
  const gained = s.at(-1)!.followers - s[0].followers;
  const views = stats.posts
    .filter((p) => p.postedAt.getTime() >= from && p.postedAt.getTime() <= to)
    .reduce((sum, p) => sum + (p.views ?? 0), 0);
  return gained > 0 && views > 0 ? gained / views : null;
}

function avgOf(posts: Post[], y: Yard): number | null {
  const v = posts.map(y.post).filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function judged(rows: GroupRow[], y: Yard): GroupRow[] {
  return rows.filter((r) => r.posts >= MIN_POSTS && y.row(r) !== null).sort((a, b) => y.row(b)! - y.row(a)!);
}

// "+3,400 views a week, about +6 followers" or "+12 followers a week".
function goalLine(perWeek: number, y: Yard, lead: string): string {
  if (y.metric === "follows") return `${lead} about +${round(perWeek)} followers a week.`;
  const f = y.toFollowers?.(perWeek);
  return f !== undefined && f >= 1
    ? `${lead} about +${y.fmt(perWeek)} views a week, roughly +${round(f)} followers.`
    : `${lead} about +${y.fmt(perWeek)} views a week, and reach is what brings followers.`;
}

function daysSince(d: Date, now: Date): number {
  return Math.floor((now.getTime() - d.getTime()) / DAY);
}

// Followers we expect from one post, using the best information we have.
export function expectedFollows(p: PendingLite, stats: Stats): number | null {
  if (p.predictionValue !== null && p.predictionMetric) {
    if (p.predictionMetric === "follows") return p.predictionValue;
    if (p.predictionMetric === "views" || p.predictionMetric === "reach") {
      const rate = followersPerView(stats);
      if (rate !== null) return p.predictionValue * rate;
    }
  }
  if (p.format) {
    const row = stats.byFormat.find((r) => r.key === p.format && r.posts >= MIN_POSTS);
    if (row?.avgFollows != null) return row.avgFollows;
    const rate = followersPerView(stats);
    if (row?.avgViews != null && rate !== null) return row.avgViews * rate;
  }
  return null;
}

const SLOTS = [
  { key: "Morning", from: 5, to: 12, range: "5am to noon" },
  { key: "Afternoon", from: 12, to: 17, range: "noon to 5pm" },
  { key: "Evening", from: 17, to: 22, range: "5 to 10pm" },
  { key: "Late night", from: 22, to: 29, range: "10pm to 5am" },
];

function slotOf(d: Date) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(d));
  const hh = h < 5 ? h + 24 : h;
  return SLOTS.find((s) => hh >= s.from && hh < s.to)!;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function recommendations(stats: Stats, now = new Date()): Reco[] {
  const posts = stats.posts; // newest first
  const y = yardstick(stats);
  const recos: Reco[] = [];
  const base = avgOf(posts, y);
  const last10 = posts.slice(0, 10);
  const formats = judged(stats.byFormat, y);
  // Real posting rate over the last two weeks, at least one a week.
  const perWeek = Math.max(1, posts.filter((p) => now.getTime() - p.postedAt.getTime() <= 14 * DAY).length / 2);
  const keyOf = (p: Post) => p.format ?? p.actionType;

  if (posts.length < 4 || base === null) {
    recos.push({
      id: "backfill",
      title: "Load your past posts",
      why: `Signoff has ${plural(posts.length, "post")} with Instagram numbers. It needs about 6 to spot what works.`,
      whyNow: "Every recommendation here gets sharper with more history, and the agent already has it.",
      forGoal: "Shows which formats actually grow the account, so every post counts toward the goal.",
      gainPerWeek: 0,
    });
    return recos;
  }

  // 1. Double down on the format that performs best.
  const best = formats[0];
  if (best && y.row(best)! >= base * LIFT) {
    const recent = last10.filter((p) => keyOf(p) === best.key).length;
    const share = recent / last10.length;
    if (share < 0.5) {
      const lastOne = posts.find((p) => keyOf(p) === best.key);
      const swaps = Math.max(1, Math.round(perWeek * (0.5 - share)));
      const gain = swaps * (y.row(best)! - base);
      recos.push({
        id: "double-down",
        title: `Post more ${formatName(best.key)}`,
        why: `It gets ${y.fmt(y.row(best)!)} ${y.unit} per post, ${(y.row(best)! / base).toFixed(1)}x your average of ${y.fmt(base)} (${best.posts} posts).`,
        whyNow:
          lastOne && daysSince(lastOne.postedAt, now) >= 3
            ? `The last one went out ${daysSince(lastOne.postedAt, now)} days ago. Only ${recent} of your last ${last10.length} posts used it.`
            : `Only ${recent} of your last ${last10.length} posts used it.`,
        forGoal: goalLine(gain, y, `Make ${plural(swaps, "more post")} a week ${formatName(best.key)}:`),
        gainPerWeek: gain,
      });
    }
  }

  // 2. Cut the format that drags.
  const worst = formats.at(-1);
  if (worst && best && worst !== best && y.row(worst)! <= base * DROP) {
    const recent = last10.filter((p) => keyOf(p) === worst.key).length;
    if (recent > 0) {
      const swaps = Math.max(1, Math.round(perWeek * (recent / last10.length)));
      const gain = swaps * (y.row(best)! - y.row(worst)!);
      recos.push({
        id: "drop",
        title: `Cut back on ${formatName(worst.key)}`,
        why: `It gets ${y.fmt(y.row(worst)!)} ${y.unit} per post, ${Math.round((1 - y.row(worst)! / base) * 100)}% below your average (${worst.posts} posts).`,
        whyNow: `${recent} of your last ${last10.length} posts were ${formatName(worst.key)}. Those slots could go to ${formatName(best.key)}.`,
        forGoal: goalLine(gain, y, "Swapping them is"),
        gainPerWeek: gain,
      });
    }
  }

  // 3. Lean into the best topic.
  const topics = judged(stats.bySignal, y);
  const topic = topics[0];
  if (topic && topics.length >= 2 && y.row(topic)! >= base * LIFT) {
    const recent = last10.filter((p) => p.signalTags.includes(topic.key)).length;
    if (recent / last10.length < 0.4) {
      const swaps = Math.max(1, Math.round(perWeek * 0.3));
      const gain = swaps * (y.row(topic)! - base);
      recos.push({
        id: "topic",
        title: `Lean into #${topic.key}`,
        why: `Posts tagged #${topic.key} get ${y.fmt(y.row(topic)!)} ${y.unit} each, ${(y.row(topic)! / base).toFixed(1)}x average (${topic.posts} posts).`,
        whyNow: `Only ${recent} of your last ${last10.length} posts touched it.`,
        forGoal: goalLine(gain, y, `${plural(swaps, "post")} a week on it is`),
        gainPerWeek: gain,
      });
    }
  }

  // 4. Post every day.
  const { missed, of } = stats.missedDays;
  if (missed >= 3) {
    const gain = (missed / of) * 7 * base;
    const quiet = posts[0] ? daysSince(posts[0].postedAt, now) : 0;
    recos.push({
      id: "consistency",
      title: "Post every day",
      why: `You skipped ${missed} of the last ${of} days. Every post gets about ${y.fmt(base)} ${y.unit}.`,
      whyNow: quiet >= 1 ? `Nothing has gone out in ${plural(quiet, "day")}.` : "A steady streak is how the algorithm learns to show you.",
      forGoal: goalLine(gain, y, "Filling the gaps is"),
      gainPerWeek: gain,
    });
  }

  // 5. Timing: one time slot clearly beats the rest.
  const bySlot = new Map<string, Post[]>();
  for (const p of posts) {
    if (y.post(p) === null) continue;
    const k = slotOf(p.postedAt).key;
    bySlot.set(k, [...(bySlot.get(k) ?? []), p]);
  }
  const slots = [...bySlot.entries()]
    .filter(([, ps]) => ps.length >= 3)
    .map(([key, ps]) => ({ key, n: ps.length, avg: avgOf(ps, y)! }))
    .sort((a, b) => b.avg - a.avg);
  if (slots.length >= 2 && slots[0].avg >= slots[1].avg * 1.25) {
    const s = SLOTS.find((x) => x.key === slots[0].key)!;
    const share = slots[0].n / posts.filter((p) => y.post(p) !== null).length;
    if (share < 0.6) {
      const gain = perWeek * (1 - share) * (slots[0].avg - base) * 0.5;
      recos.push({
        id: "timing",
        title: `Post in the ${s.key.toLowerCase()} (${s.range} PT)`,
        why: `${s.key} posts get ${y.fmt(slots[0].avg)} ${y.unit} each vs ${y.fmt(slots[1].avg)} for the next best time (${slots[0].n} posts).`,
        whyNow: `Only ${Math.round(share * 100)}% of your posts go out then.`,
        forGoal: goalLine(gain, y, "Moving posts to that window is"),
        gainPerWeek: gain,
      });
    }
  }

  // 6. The agent's predictions are off: trust them less.
  const pr = stats.predictions;
  if (pr.scored >= 4 && pr.medianRatio !== null && (pr.medianRatio < 0.7 || pr.medianRatio > 1.5)) {
    const over = pr.medianRatio < 1;
    recos.push({
      id: "calibrate",
      title: over ? "Discount the agent's predictions" : "The agent is too cautious",
      why: `Posts land at ${Math.round(pr.medianRatio * 100)}% of what it predicts (${pr.scored} posts scored).`,
      whyNow: "You're judging today's ideas by those numbers.",
      forGoal: over ? "Pick ideas on real format results, not promised views." : "Approve bolder ideas: they're beating their targets.",
      gainPerWeek: 0,
    });
  }

  return recos.sort((a, b) => b.gainPerWeek - a.gainPerWeek).slice(0, 3);
}

export function learnings(stats: Stats, now = new Date()): Learning[] {
  const y = yardstick(stats);
  const out: Learning[] = [];
  const week = stats.posts.filter((p) => now.getTime() - p.postedAt.getTime() <= 7 * DAY && y.post(p) !== null);
  const top = [...week].sort((a, b) => y.post(b)! - y.post(a)!)[0];
  if (top) {
    out.push({
      label: "Best post this week",
      value: y.metric === "follows" ? `+${top.follows} followers` : `${compactNumber(top.views)} views`,
      detail: top.title,
      href: `/proposals/${top.id}`,
    });
  }
  const best = judged(stats.byFormat, y)[0];
  if (best) {
    out.push({
      label: "Best format",
      value: formatName(best.key),
      detail: `${y.fmt(y.row(best)!)} ${y.unit} per post over ${best.posts} posts`,
      href: "/stats",
    });
  }
  const sig = judged(stats.bySignal, y)[0];
  if (sig) {
    out.push({
      label: "Best topic",
      value: `#${sig.key}`,
      detail: `${y.fmt(y.row(sig)!)} ${y.unit} per post over ${sig.posts} posts`,
      href: "/stats",
    });
  }
  const rate = followersPerView(stats);
  if (y.metric === "views" && rate !== null) {
    out.push({
      label: "Views to followers",
      value: `~${(rate * 10000).toFixed(rate * 10000 >= 10 ? 0 : 1)} per 10K views`,
      detail: "New followers per 10,000 views, across the account",
      href: "/stats",
    });
  }
  const pr = stats.predictions;
  if (pr.scored > 0) {
    out.push({
      label: "Agent's hit rate",
      value: `${pr.hits} of ${pr.scored}`,
      detail: "posts beat the agent's prediction",
      href: "/stats",
    });
  }
  return out;
}
