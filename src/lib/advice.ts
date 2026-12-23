import { compactNumber, humanize } from "@/lib/labels";
import {
  DAY,
  commentless,
  followersPerView,
  formatKey,
  growth,
  health,
  medianViews,
  rate,
  scope,
  scopeLabel,
  type Health,
} from "@/lib/insights";
import { group, type Post, type Stats } from "@/lib/stats";

// Plain-English recommendations from the numbers the agent reports. No AI:
// fixed rules with thresholds, so each one can show its own math.
// Formats and times are judged on recent posts only. All-time averages hide a
// change, which is exactly when advice matters.

const TZ = "America/Los_Angeles";
const MIN_POSTS = 2;
const LIFT = 1.3; // "clearly better" means 30% above the typical post
const DROP = 0.7; // "clearly worse" means 30% below it

export type Reco = {
  id: string;
  title: string;
  why: string;
  whyNow: string;
  forGoal: string;
  // Who acts on it. Agent ones are also sent to the agent in GET /api/brief.
  who: "you" | "agent";
  priority: number;
  viewsPerWeek: number;
};

const SMALL = new Set(["the", "a", "an", "of", "on", "in", "vs", "and", "to"]);

export function formatName(key: string): string {
  return humanize(key)
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export const num = (v: number) => compactNumber(v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const daysSince = (d: Date, now: Date) => Math.floor((now.getTime() - d.getTime()) / DAY);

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

export type SlotRow = { key: string; range: string; posts: number; views: number };

export function bestTimes(posts: Post[]): SlotRow[] {
  return SLOTS.map((s) => {
    const ps = posts.filter((p) => slotOf(p.postedAt).key === s.key);
    return { key: s.key, range: s.range, posts: ps.length, views: medianViews(ps) ?? 0 };
  })
    .filter((s) => s.posts >= MIN_POSTS)
    .sort((a, b) => b.views - a.views);
}

export function rankedFormats(posts: Post[]) {
  return group(posts, (p) => [formatKey(p)]).filter((r) => r.posts >= MIN_POSTS && r.medViews !== null);
}

export function recommendations(stats: Stats, now = new Date(), h: Health = health(stats, now)): Reco[] {
  const posts = scope(stats, h, now);
  const recos: Reco[] = [];
  const add = (r: Omit<Reco, "viewsPerWeek"> & { viewsPerWeek?: number }) => recos.push({ viewsPerWeek: 0, ...r });
  const typical = medianViews(posts);

  if (posts.length < 4 || typical === null) {
    add({
      id: "backfill",
      title: "Load your past posts",
      why: `Signoff has ${plural(posts.length, "post")} with numbers. It needs about 6 to spot what works.`,
      whyNow: "The agent already has the history.",
      forGoal: "Shows which formats move you toward the goal.",
      who: "agent",
      priority: 100,
    });
    return recos;
  }

  const lately = scopeLabel(h, now);
  const perWeek = Math.max(1, stats.posts.filter((p) => now.getTime() - p.postedAt.getTime() <= 14 * DAY).length / 2);
  const last10 = posts.slice(0, 10);

  // The account, not the content.
  if (h.state === "dropped" && h.broad) {
    add({
      id: "account-check",
      title: "Check Account Status on Instagram",
      why: `Every format fell at once: ${num(h.recent!)} views a post, down from ${num(h.before!)}. One bad idea can't do that.`,
      whyNow: "In the Instagram app, open Settings and search for Account Status. It says if your reels can be recommended.",
      forGoal: "If recommendations are off, no quiz will reach new people until it's fixed.",
      who: "you",
      priority: 100,
    });
  }

  // The agent only learns taste from a no.
  const d = stats.decisions;
  if (d.approved >= 8 && d.rejected === 0 && d.noted === 0) {
    add({
      id: "say-no",
      title: "Say no to ideas you wouldn't watch",
      why: `You approved ${d.approved} of ${d.approved} ideas and left no notes.`,
      whyNow: "A yes to everything tells the agent every idea was good.",
      forGoal: "Each no, with a reason, makes the next batch better.",
      who: "you",
      priority: 90,
    });
  }

  // Views that don't turn into followers.
  const perView = followersPerView(stats);
  const g = growth(stats);
  if (stats.goal.metric === "followers" && perView !== null && perView < 0.001 && g && g.views >= 10_000 && stats.followers.latest !== null) {
    const left = stats.goal.target - stats.followers.latest;
    if (left > 0) {
      add({
        id: "reason-to-follow",
        title: "Give people a reason to follow",
        why: `${num(g.views)} views brought ${g.gained} followers. That's ${rate(perView * 1000)} per 1,000 views.`,
        whyNow: `At that rate, ${compactNumber(left)} more followers takes about ${compactNumber(Math.round(left / perView / 10_000) * 10_000)} views.`,
        forGoal: "Try a series people come back for, or a voice and opinion they can't get elsewhere.",
        who: "agent",
        priority: 80,
      });
    }
  }

  // Nobody is talking.
  const c = commentless(last10);
  if (c.of >= 6 && c.none / c.of >= 0.7) {
    add({
      id: "argue",
      title: "Ask something people will argue about",
      why: `${c.none} of your last ${c.of} posts got zero comments.`,
      whyNow: "Trivia has one right answer, so there's nothing to say. An opinion starts a conversation.",
      forGoal: "Comments and shares are how Instagram decides to show a reel to more people.",
      who: "agent",
      priority: 70,
    });
  }

  // Formats, judged on recent posts.
  const formats = rankedFormats(posts);
  const best = formats[0];
  const worst = formats.at(-1);
  if (best && best.medViews! >= typical * LIFT) {
    const recent = last10.filter((p) => formatKey(p) === best.key).length;
    const share = recent / last10.length;
    if (share < 0.5) {
      const swaps = Math.max(1, Math.round(perWeek * (0.5 - share)));
      add({
        id: "double-down",
        title: `Make more ${formatName(best.key)}`,
        why: `${num(best.medViews!)} views a post ${lately}, against ${num(typical)} for your typical post (${best.posts} posts).`,
        whyNow: `Only ${recent} of your last ${last10.length} used it.`,
        forGoal: `${plural(swaps, "more")} a week is about +${num(swaps * (best.medViews! - typical))} views.`,
        who: "agent",
        priority: 60,
        viewsPerWeek: swaps * (best.medViews! - typical),
      });
    }
  }
  if (worst && best && worst !== best && worst.medViews! <= typical * DROP) {
    const recent = last10.filter((p) => formatKey(p) === worst.key).length;
    if (recent > 0) {
      add({
        id: "drop",
        title: `Stop making ${formatName(worst.key)}`,
        why: `${num(worst.medViews!)} views a post ${lately}, against ${num(typical)} for your typical post (${worst.posts} posts).`,
        whyNow: `${recent} of your last ${last10.length} used it.`,
        forGoal: `Give those slots to ${formatName(best.key)}.`,
        who: "agent",
        priority: 55,
        viewsPerWeek: recent * (typical - worst.medViews!),
      });
    }
  }

  // Timing.
  const slots = bestTimes(posts);
  if (slots.length >= 2 && slots[0].posts >= 3 && slots[0].views >= slots[1].views * 1.25) {
    const share = slots[0].posts / posts.length;
    if (share < 0.6) {
      add({
        id: "timing",
        title: `Post in the ${slots[0].key.toLowerCase()} (${slots[0].range} PT)`,
        why: `${num(slots[0].views)} views a post then, ${num(slots[1].views)} at the next best time (${slots[0].posts} posts).`,
        whyNow: `Only ${Math.round(share * 100)}% of your recent posts went out then.`,
        forGoal: "Same work, more views.",
        who: "agent",
        priority: 40,
      });
    }
  }

  // Posting more only helps when posts are landing.
  const { missed, of } = stats.missedDays;
  if (missed >= 3 && h.state !== "dropped") {
    const last = stats.posts[0];
    const quiet = last ? daysSince(last.postedAt, now) : 0;
    add({
      id: "consistency",
      title: "Post every day",
      why: `You skipped ${missed} of the last ${of} days. A typical post gets ${num(typical)} views.`,
      whyNow: quiet >= 2 ? `Nothing has gone out in ${quiet} days.` : "Each quiet day is a day nobody new finds you.",
      forGoal: `Filling the gaps is about +${num((missed / of) * 7 * typical)} views a week.`,
      who: "agent",
      priority: 50,
      viewsPerWeek: (missed / of) * 7 * typical,
    });
  }

  return recos.sort((a, b) => b.priority - a.priority);
}
