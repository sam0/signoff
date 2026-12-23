import { compactNumber, humanize } from "@/lib/labels";
import { median, type Post, type Stats } from "@/lib/stats";

// The shared arithmetic behind Home, Report and Ask. Pure functions over Stats,
// no AI: every sentence the app says can be traced to a number here.

const TZ = "America/Los_Angeles";
export const DAY = 86_400_000;
// Reels get most of their views in the first day. Younger posts aren't judged.
const SETTLE_MS = DAY;

const DROP = 0.6; // recent median at 60% of before, or less
const MIN_RECENT = 6;
const MAX_RECENT = 15;
const MIN_BEFORE = 8;
const BEFORE = 20;

export type Health = {
  state: "dropped" | "steady" | "up" | "unknown";
  recent: number | null; // median views, recent posts
  before: number | null; // median views, the posts before those
  pct: number | null; // change, e.g. -82
  since: Date | null; // when the recent stretch started
  recentPosts: Post[];
  beforePosts: Post[];
  // True when every format you kept posting fell, so no single format is to blame.
  broad: boolean;
};

const viewsOf = (posts: Post[]) => posts.map((p) => p.views).filter((v): v is number => v !== null);
export const medianViews = (posts: Post[]) => median(viewsOf(posts));
export const formatKey = (p: Post) => p.format ?? p.actionType;

export function settledPosts(stats: Stats, now = new Date()): Post[] {
  return stats.posts.filter((p) => p.views !== null && now.getTime() - p.postedAt.getTime() >= SETTLE_MS);
}

// Finds where the views changed level: of every split between the newest 6 to 15
// posts and the 20 before them, the one that leaves the least spread on both
// sides. Log scale, so one breakout post can't move the line.
export function health(stats: Stats, now = new Date()): Health {
  const posts = settledPosts(stats, now);
  const at = (k: number) => {
    const recentPosts = posts.slice(0, k);
    const beforePosts = posts.slice(k, k + BEFORE);
    return { recentPosts, beforePosts, recent: medianViews(recentPosts), before: medianViews(beforePosts) };
  };
  const last = Math.min(MAX_RECENT, posts.length - MIN_BEFORE);
  if (last < MIN_RECENT) {
    return { ...at(posts.length), state: "unknown", pct: null, since: null, broad: false, before: null };
  }
  const pool = posts.slice(0, last + MIN_BEFORE).map((p) => Math.log((p.views ?? 0) + 1));
  const spread = (xs: number[]) => {
    const m = median(xs)!;
    return xs.reduce((s, x) => s + Math.abs(x - m), 0);
  };
  let k = MIN_RECENT;
  let least = Infinity;
  for (let i = MIN_RECENT; i <= last; i++) {
    const cost = spread(pool.slice(0, i)) + spread(pool.slice(i));
    if (cost < least) [k, least] = [i, cost];
  }
  const ratio = (w: ReturnType<typeof at>) => (w.before ? (w.recent ?? 0) / w.before : 1);
  const ten = at(Math.min(10, last));
  // The plain last-10 view has to agree, so one odd split can't raise an alarm.
  const dropped = ratio(at(k)) <= DROP && ratio(ten) <= DROP + 0.1;
  const w = dropped ? at(k) : ten;
  const r = ratio(w);
  return {
    state: dropped ? "dropped" : r >= 1.5 ? "up" : "steady",
    recent: w.recent,
    before: w.before,
    pct: Math.round((r - 1) * 100),
    since: w.recentPosts.at(-1)?.postedAt ?? null,
    recentPosts: w.recentPosts,
    beforePosts: w.beforePosts,
    broad: dropped && everyFormatFell(w.recentPosts, w.beforePosts),
  };
}

function everyFormatFell(recent: Post[], before: Post[]): boolean {
  const shared = [...new Set(recent.map(formatKey))].filter((k) => before.some((p) => formatKey(p) === k));
  if (shared.length < 2) return false;
  return shared.every((k) => {
    const a = medianViews(recent.filter((p) => formatKey(p) === k));
    const b = medianViews(before.filter((p) => formatKey(p) === k));
    return a !== null && b !== null && a <= b * 0.8;
  });
}

// Is advice judged on the stretch since a drop, or on the wider recent window?
const sinceDrop = (h: Health) => h.state === "dropped" && h.recentPosts.length >= 8;

// The posts worth judging today: the recent stretch if things changed, else the
// last 30 days, else everything.
export function scope(stats: Stats, h: Health, now = new Date()): Post[] {
  if (sinceDrop(h)) return h.recentPosts;
  const settled = settledPosts(stats, now);
  const month = settled.filter((p) => now.getTime() - p.postedAt.getTime() <= 30 * DAY);
  return month.length >= 8 ? month : settled;
}

export const scopeLabel = (h: Health, now = new Date()) =>
  sinceDrop(h) && h.since ? `since ${shortDate(h.since, now)}` : "lately";

function nice(v: number): number {
  if (v >= 1000) return Math.round(v / 100) * 100;
  if (v >= 100) return Math.round(v / 10) * 10;
  return Math.round(v);
}

function quantile(sorted: number[], q: number): number {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo);
}

export type Forecast = { low: number; mid: number; high: number; basis: string };

// What a post like this is likely to get: the middle half of comparable recent posts.
export function forecast(format: string | null, stats: Stats, h: Health, now = new Date()): Forecast | null {
  const pool = scope(stats, h, now).slice(0, 20);
  const same = format ? pool.filter((p) => formatKey(p) === format) : [];
  const used = same.length >= 3 ? same : pool;
  const v = viewsOf(used).sort((a, b) => a - b);
  if (v.length < 3) return null;
  return {
    low: nice(quantile(v, 0.25)),
    mid: nice(quantile(v, 0.5)),
    high: nice(quantile(v, 0.75)),
    basis:
      used === same
        ? `your last ${v.length} ${humanize(format!).toLowerCase()} posts`
        : `your last ${v.length} posts`,
  };
}

// Followers gained per view. Per-post follows when Instagram gives real ones,
// otherwise account growth over views in the same span.
export function followersPerView(stats: Stats): number | null {
  const withFollows = stats.posts.filter((p) => p.follows !== null);
  const follows = withFollows.reduce((s, p) => s + p.follows!, 0);
  if (follows >= 20) {
    const views = withFollows.reduce((s, p) => s + (p.views ?? 0), 0);
    if (views > 0) return follows / views;
  }
  const g = growth(stats);
  return g && g.gained > 0 && g.views > 0 ? g.gained / g.views : null;
}

export function growth(stats: Stats): { gained: number; views: number; from: Date } | null {
  const s = stats.followers.series;
  if (s.length < 2) return null;
  const from = s[0].at;
  const to = s.at(-1)!.at.getTime();
  const views = stats.posts
    .filter((p) => p.postedAt >= from && p.postedAt.getTime() <= to)
    .reduce((sum, p) => sum + (p.views ?? 0), 0);
  return { gained: s.at(-1)!.followers - s[0].followers, views, from };
}

// Followers a day over the last week, once there are at least 3 days of counts.
export function followersPerDay(stats: Stats): number | null {
  const s = stats.followers.series;
  const end = s.at(-1);
  if (!end) return null;
  const weekBefore = end.at.getTime() - 7 * DAY;
  const start = [...s].reverse().find((x) => x.at.getTime() <= weekBefore) ?? s[0];
  const days = (end.at.getTime() - start.at.getTime()) / DAY;
  return days >= 3 ? (end.followers - start.followers) / days : null;
}

export type GoalStatus = {
  current: number | null;
  target: number;
  unit: string;
  progress: number; // 0..1
  perDay: number | null;
  needPerDay: number | null;
  eta: Date | null;
  reached: boolean;
  behind: boolean;
  line: string;
};

export const rate = (v: number) => (Math.abs(v) >= 10 ? compactNumber(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ""));

export function goalStatus(stats: Stats, now = new Date()): GoalStatus {
  const g = stats.goal;
  const by = g.by ? shortDate(g.by, now) : null;
  const daysLeft = g.by ? Math.max(1, (g.by.getTime() - now.getTime()) / DAY) : null;

  if (g.metric === "monthly_views") {
    const within = (days: number) =>
      stats.posts
        .filter((p) => now.getTime() - p.postedAt.getTime() <= days * DAY)
        .reduce((s, p) => s + (p.views ?? 0), 0);
    const current = stats.posts.length ? within(30) : null;
    const perDay = within(7) / 7;
    const need = g.target / 30;
    const reached = current !== null && current >= g.target;
    return {
      current,
      target: g.target,
      unit: "views in 30 days",
      progress: current === null ? 0 : Math.min(1, current / g.target),
      perDay,
      needPerDay: need,
      eta: null,
      reached,
      behind: !reached && perDay < need,
      line: reached
        ? "Goal reached."
        : `Getting ${rate(perDay)} views a day. You need ${rate(need)} a day${by ? ` by ${by}` : ""}.`,
    };
  }

  const current = stats.followers.latest;
  const perDay = followersPerDay(stats);
  const left = current === null ? null : g.target - current;
  const reached = left !== null && left <= 0;
  const needPerDay = left !== null && !reached && daysLeft ? left / daysLeft : null;
  const eta =
    left !== null && !reached && perDay !== null && perDay > 0 ? new Date(now.getTime() + (left / perDay) * DAY) : null;
  let line = "";
  if (current === null) line = "Follower counts show up once the agent sends them.";
  else if (reached) line = "Goal reached.";
  else if (perDay !== null && perDay <= 0)
    line = needPerDay
      ? `No growth this week. You need ${rate(needPerDay)} a day to make it by ${by}.`
      : `No growth this week. ${compactNumber(left)} to go.`;
  else if (perDay !== null && needPerDay)
    line =
      perDay >= needPerDay
        ? `Adding ${rate(perDay)} a day. On track for ${by}.`
        : `Adding ${rate(perDay)} a day. You need ${rate(needPerDay)} to make it by ${by}.`;
  else if (eta) line = `Adding ${rate(perDay!)} a day. That gets you there by ${shortDate(eta, now)}.`;
  else line = `${compactNumber(left)} to go.`;

  return {
    current,
    target: g.target,
    unit: "followers",
    progress: current === null ? 0 : Math.min(1, current / g.target),
    perDay,
    needPerDay,
    eta,
    reached,
    behind: !reached && perDay !== null && (perDay <= 0 || (needPerDay !== null && perDay < needPerDay)),
    line,
  };
}

// "Jan 7", or "Mar 2029" once the year stops being obvious.
export function shortDate(d: Date, now = new Date()): string {
  const far = d.getTime() - now.getTime() > 330 * DAY || now.getTime() - d.getTime() > 330 * DAY;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    ...(far ? { year: "numeric" as const } : { day: "numeric" as const }),
    timeZone: TZ,
  }).format(d);
}

export function commentless(posts: Post[]): { none: number; of: number } {
  const known = posts.filter((p) => p.comments !== null);
  return { none: known.filter((p) => p.comments === 0).length, of: known.length };
}

// Titles arrive as "Post reel: X (Thu 12:15 IST, 30s)". Keep the X.
export function shortTitle(title: string): string {
  const short = title
    .replace(/^(post|publish)\s+(reel|post|carousel|short|story)s?:\s*/i, "")
    .replace(/\s*\([^()]*(\d{1,2}:\d{2}|\d(\.\d+)?s\b)[^()]*\)/g, "")
    .replace(/[\s.,]*\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.? \d{1,2}:\d{2}( [A-Z]{2,4})?\s*$/i, "")
    .trim();
  return short ? short.charAt(0).toUpperCase() + short.slice(1) : title;
}

// Content that gets views, as opposed to replies and growth ideas.
export const isContent = (actionType: string) => /_(reel|post|story|carousel|short|video)$/.test(actionType);
