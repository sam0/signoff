import { bestTimes, formatName, num, rankedFormats, recommendations, type Reco } from "@/lib/advice";
import { DAY, commentless, health, medianViews, scope, settledPosts, shortDate, type Health } from "@/lib/insights";
import type { Post, Stats } from "@/lib/stats";

// The week in plain words: what happened, what we learned, what changes next.

export type Lesson = { title: string; text: string; small: boolean };

export type Report = {
  headline: string;
  sub: string;
  tone: "good" | "bad" | "flat";
  posts: number;
  views: number;
  typical: number | null;
  typicalBefore: number | null;
  followersGained: number | null;
  best: Post | null;
  worst: Post | null;
  accuracy: { hits: number; scored: number; medianRatio: number | null };
  lessons: Lesson[];
  next: Reco[];
  health: Health;
};

const within = (posts: Post[], from: number, to: number) =>
  posts.filter((p) => p.postedAt.getTime() > from && p.postedAt.getTime() <= to);

export function lessons(stats: Stats, h: Health, now = new Date()): Lesson[] {
  const posts = scope(stats, h, now);
  const out: Lesson[] = [];
  const formats = rankedFormats(posts);
  const [best, worst] = [formats[0], formats.at(-1)];
  if (best && worst && best !== worst && best.medViews! >= worst.medViews! * 1.4) {
    out.push({
      title: `${formatName(best.key)} beats ${formatName(worst.key)}`,
      text: `${num(best.medViews!)} views a post against ${num(worst.medViews!)}.`,
      small: Math.min(best.posts, worst.posts) < 4,
    });
  }
  const [t1, t2] = bestTimes(posts);
  if (t1 && t2 && t1.views >= t2.views * 1.25) {
    out.push({
      title: `${t1.key} works best`,
      text: `Posts from ${t1.range} PT get ${num(t1.views)} views, against ${num(t2.views)} at the next best time.`,
      small: Math.min(t1.posts, t2.posts) < 4,
    });
  }
  const c = commentless(posts.slice(0, 10));
  if (c.of >= 6) {
    const got = c.of - c.none;
    out.push({
      title: got <= c.of * 0.3 ? "People watch, but don't talk" : "People are talking",
      text: `${got} of your last ${c.of} posts got a comment.`,
      small: false,
    });
  }
  const pr = stats.predictions;
  if (pr.scored >= 4 && pr.medianRatio !== null) {
    const p = Math.round(pr.medianRatio * 100);
    out.push({
      title: p < 70 ? "The agent is too hopeful" : p > 150 ? "The agent is too careful" : "The agent's predictions are close",
      text: `Posts land at ${p}% of what it predicts, across ${pr.scored} posts.`,
      small: pr.scored < 6,
    });
  }
  return out;
}

export function weeklyReport(stats: Stats, now = new Date()): Report {
  const h = health(stats, now);
  const t = now.getTime();
  const week = within(stats.posts, t - 7 * DAY, t);
  const settled = settledPosts(stats, now);
  const thisWeek = within(settled, t - 7 * DAY, t);
  const before = within(settled, t - 14 * DAY, t - 7 * DAY);
  const typical = medianViews(thisWeek);
  const typicalBefore = medianViews(before);
  const byViews = [...thisWeek].sort((a, b) => b.views! - a.views!);
  const gained = stats.followers.change7d;

  let headline = "A quiet week";
  let sub = "Nothing went out in the last 7 days.";
  let tone: Report["tone"] = "flat";
  if (typical !== null) {
    const r = typicalBefore ? typical / typicalBefore : null;
    if (h.state === "dropped") {
      headline = `Views dropped ${Math.abs(h.pct!)}%`;
      sub = `A typical reel gets ${num(h.recent!)} views since ${shortDate(h.since!, now)}. It was ${num(h.before!)}.`;
      tone = "bad";
    } else if (r !== null && r >= 1.2) {
      headline = `Views are up ${Math.round((r - 1) * 100)}%`;
      sub = `A typical reel got ${num(typical)} views this week, up from ${num(typicalBefore!)}.`;
      tone = "good";
    } else if (r !== null && r <= 0.8) {
      headline = `Views are down ${Math.round((1 - r) * 100)}%`;
      sub = `A typical reel got ${num(typical)} views this week, down from ${num(typicalBefore!)}.`;
      tone = "bad";
    } else {
      headline = "A steady week";
      sub = `A typical reel got ${num(typical)} views.`;
    }
  } else if (week.length > 0) {
    headline = "Too early to call";
    sub = "This week's posts need a day before the numbers mean anything.";
  }

  return {
    headline,
    sub,
    tone,
    posts: week.length,
    views: week.reduce((s, p) => s + (p.views ?? 0), 0),
    typical,
    typicalBefore,
    followersGained: gained,
    best: byViews[0] ?? null,
    worst: byViews.length >= 2 ? byViews.at(-1)! : null,
    accuracy: { hits: stats.predictions.hits, scored: stats.predictions.scored, medianRatio: stats.predictions.medianRatio },
    lessons: lessons(stats, h, now),
    next: recommendations(stats, now, h),
    health: h,
  };
}

