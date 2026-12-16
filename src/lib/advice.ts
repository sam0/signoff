import { humanize } from "@/lib/labels";
import type { GroupRow, Post, Stats } from "@/lib/stats";

// Plain-English recommendations, computed from the numbers the agent reports
// (Instagram views, follows, follower counts). No AI: fixed rules with
// thresholds, so every recommendation can show its own math.

const TZ = "America/Los_Angeles";
const DAY = 86_400_000;
const MIN_POSTS = 2; // a format needs at least this many posts to be judged
const LIFT = 1.3; // "clearly better" means 30% above average
const DROP = 0.7; // "clearly worse" means 30% below average
const POSTS_PER_WEEK = 7;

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

function avgFollows(posts: Post[]): number | null {
  const v = posts.map((p) => p.follows).filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function judged(rows: GroupRow[]): GroupRow[] {
  return rows.filter((r) => r.posts >= MIN_POSTS && r.avgFollows !== null);
}

function daysSince(d: Date, now: Date): number {
  return Math.floor((now.getTime() - d.getTime()) / DAY);
}

// Followers we expect from one post, using the best information we have.
export function expectedFollows(
  p: PendingLite,
  stats: Stats,
): number | null {
  if (p.predictionValue !== null && p.predictionMetric) {
    if (p.predictionMetric === "follows") return p.predictionValue;
    if ((p.predictionMetric === "views" || p.predictionMetric === "reach") && stats.totals.followsPer1k !== null) {
      return (p.predictionValue * stats.totals.followsPer1k) / 1000;
    }
  }
  if (p.format) {
    const row = stats.byFormat.find((r) => r.key === p.format && r.posts >= MIN_POSTS);
    if (row?.avgFollows != null) return row.avgFollows;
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

export function recommendations(stats: Stats, now = new Date()): Reco[] {
  const posts = stats.posts; // newest first
  const recos: Reco[] = [];
  const base = avgFollows(posts);
  const last10 = posts.slice(0, 10);
  const formats = judged(stats.byFormat);

  // Not enough history to learn from yet.
  if (posts.length < 4 || base === null) {
    recos.push({
      id: "backfill",
      title: "Load your past posts",
      why: `Signoff has ${posts.length} post${posts.length === 1 ? "" : "s"} with Instagram numbers. It needs about 6 to spot what works.`,
      whyNow: "Every recommendation here gets sharper with more history, and the agent already has it.",
      forGoal: "Tells you which formats actually bring followers, so every post counts toward 1,000.",
      gainPerWeek: 0,
    });
  }

  // 1. Double down on the format that brings the most followers.
  const best = formats[0];
  if (best && base && best.avgFollows! >= base * LIFT) {
    const recent = last10.filter((p) => (p.format ?? p.actionType) === best.key).length;
    const lastOne = posts.find((p) => (p.format ?? p.actionType) === best.key);
    const swaps = Math.max(1, Math.min(3, Math.ceil(POSTS_PER_WEEK / 2) - Math.round((recent / Math.max(1, last10.length)) * POSTS_PER_WEEK)));
    const gain = swaps * (best.avgFollows! - base);
    if (recent / Math.max(1, last10.length) < 0.5) {
      recos.push({
        id: "double-down",
        title: `Post more ${formatName(best.key)}`,
        why: `It brings ${one(best.avgFollows!)} new followers per post, ${(best.avgFollows! / base).toFixed(1)}x your average of ${one(base)} (${best.posts} posts).`,
        whyNow:
          lastOne && daysSince(lastOne.postedAt, now) >= 3
            ? `The last one went out ${daysSince(lastOne.postedAt, now)} days ago, and only ${recent} of your last ${last10.length} posts used it.`
            : `Only ${recent} of your last ${last10.length} posts used it.`,
        forGoal: `Make ${swaps} of this week's posts ${formatName(best.key)}: about +${round(gain)} followers a week.`,
        gainPerWeek: gain,
      });
    }
  }

  // 2. Drop the format that drags.
  const worst = formats.at(-1);
  if (worst && best && worst !== best && base && worst.avgFollows! <= base * DROP) {
    const recent = last10.filter((p) => (p.format ?? p.actionType) === worst.key).length;
    if (recent > 0) {
      const gain = recent * 0.7 * (best.avgFollows! - worst.avgFollows!); // ~7 posts a week vs 10 posts looked at
      recos.push({
        id: "drop",
        title: `Cut back on ${formatName(worst.key)}`,
        why: `It brings ${one(worst.avgFollows!)} followers per post, ${Math.round((1 - worst.avgFollows! / base) * 100)}% below your average (${worst.posts} posts).`,
        whyNow: `${recent} of your last ${last10.length} posts were ${formatName(worst.key)}. That slot could go to ${formatName(best.key)}.`,
        forGoal: `Each swap is worth about +${round(best.avgFollows! - worst.avgFollows!)} followers.`,
        gainPerWeek: gain,
      });
    }
  }

  // 3. Post every day.
  const { missed, of } = stats.missedDays;
  if (base && missed >= 3) {
    const gain = (missed / of) * POSTS_PER_WEEK * base;
    recos.push({
      id: "consistency",
      title: "Post every day",
      why: `You skipped ${missed} of the last ${of} days. Every post brings about ${one(base)} followers.`,
      whyNow: posts[0] && daysSince(posts[0].postedAt, now) >= 1 ? `Nothing has gone out in ${daysSince(posts[0].postedAt, now)} day${daysSince(posts[0].postedAt, now) === 1 ? "" : "s"}.` : "The streak is how the algorithm learns to show you.",
      forGoal: `Filling the gaps is about +${round(gain)} followers a week.`,
      gainPerWeek: gain,
    });
  }

  // 5. Timing: one time slot clearly beats the rest.
  const bySlot = new Map<string, Post[]>();
  for (const p of posts) if (p.follows !== null) bySlot.set(slotOf(p.postedAt).key, [...(bySlot.get(slotOf(p.postedAt).key) ?? []), p]);
  const slots = [...bySlot.entries()]
    .filter(([, ps]) => ps.length >= 3)
    .map(([key, ps]) => ({ key, n: ps.length, avg: avgFollows(ps)! }))
    .sort((a, b) => b.avg - a.avg);
  if (slots.length >= 2 && base && slots[0].avg >= slots[1].avg * 1.25) {
    const s = SLOTS.find((x) => x.key === slots[0].key)!;
    const share = (bySlot.get(s.key)?.length ?? 0) / posts.length;
    if (share < 0.6) {
      const gain = POSTS_PER_WEEK * (1 - share) * (slots[0].avg - base) * 0.5;
      recos.push({
        id: "timing",
        title: `Post in the ${s.key.toLowerCase()} (${s.range} PT)`,
        why: `${s.key} posts bring ${one(slots[0].avg)} followers each vs ${one(slots[1].avg)} for the next best slot (${slots[0].n} posts).`,
        whyNow: `Only ${Math.round(share * 100)}% of your posts go out then.`,
        forGoal: `Moving posts to that window is about +${round(gain)} followers a week.`,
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
      gainPerWeek: 0.5,
    });
  }

  return recos.sort((a, b) => b.gainPerWeek - a.gainPerWeek).slice(0, 3);
}

export function learnings(stats: Stats, now = new Date()): Learning[] {
  const out: Learning[] = [];
  const week = stats.posts.filter((p) => now.getTime() - p.postedAt.getTime() <= 7 * DAY && p.follows !== null);
  const top = [...week].sort((a, b) => (b.follows ?? 0) - (a.follows ?? 0))[0];
  if (top) {
    out.push({
      label: "Best post this week",
      value: `+${top.follows} followers`,
      detail: `${top.title}${top.views !== null ? ` · ${top.views.toLocaleString("en-US")} views` : ""}`,
      href: `/proposals/${top.id}`,
    });
  }
  const best = judged(stats.byFormat)[0];
  if (best) {
    out.push({
      label: "Best format",
      value: formatName(best.key),
      detail: `${one(best.avgFollows!)} followers per post over ${best.posts} posts`,
      href: "/stats",
    });
  }
  const sig = judged(stats.bySignal)[0];
  if (sig) {
    out.push({
      label: "Best topic",
      value: `#${sig.key}`,
      detail: `${one(sig.avgFollows!)} followers per post over ${sig.posts} posts`,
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
