import { bestTimes, formatName, num, rankedFormats, recommendations } from "@/lib/advice";
import {
  DAY,
  commentless,
  followersPerView,
  goalStatus,
  growth,
  health,
  medianViews,
  rate,
  scope,
  scopeLabel,
  settledPosts,
  shortDate,
  shortTitle,
} from "@/lib/insights";
import { formatNumber, timeAgo } from "@/lib/format";
import { lessons } from "@/lib/report";
import type { Post, Stats } from "@/lib/stats";

// Instant answers in Ask. Simple word matching picks a topic, and the answer is
// computed from the numbers. Anything else goes to the agent.

export const TOPICS = {
  why: "Why isn't it working?",
  goal: "Will I hit my goal?",
  next: "What should I post next?",
  best: "What works best?",
  last: "How did my last post do?",
  learned: "What did we learn?",
  followers: "Why don't viewers follow?",
  time: "When should I post?",
} as const;
export type Topic = keyof typeof TOPICS;
export const SUGGESTED: Topic[] = ["why", "next", "goal", "learned"];

// Requests to do something are the agent's job, whatever words they contain.
const DO_IT =
  /^(please |can you |could you |hey |ok |now )*(make|create|build|write|draft|post|reply|find|research|search|look|scour|try|stop|start|change|use|send|add|give me|propose|pitch|schedule|dig|check)\b/;

const RULES: [Topic, RegExp][] = [
  ["followers", /\b(not?|n't|dont|why|convert\w*|more|gain|get|grow\w*)\b.*\bfollow|n't follow/],
  ["last", /\b(last|latest|newest|recent) (post|reel|quiz|one)\b/],
  ["why", /\bwhy\b|what'?s wrong|not working|(is|are|does|do)n'?t (work|land)|\b(stuck|flop\w*|dropp?(ed|ing)?|tank\w*|dead|dying|failing)\b/],
  ["goal", /\b(goal|on track|pace|when will|how long|hit \d|reach \d)/],
  ["time", /\b(what time|best time|when should|when do i|time of day|which slot)/],
  ["learned", /\b(learn\w*|lessons?|report|summary|this week)\b/],
  ["best", /\b(best|works?|working|winning|top|which format|perform\w*)\b/],
  ["next", /\b(what should|next|ideas?|suggest\w*|what do i do|what now|recommend\w*)\b/],
];

export function topicOf(question: string): Topic | null {
  const q = question.toLowerCase().replace(/[’]/g, "'").trim();
  const exact = (Object.keys(TOPICS) as Topic[]).find((t) => TOPICS[t].toLowerCase() === q);
  if (exact) return exact;
  // Long or specific asks deserve the agent, not a canned topic.
  if (q.length > 120 || DO_IT.test(q)) return null;
  return RULES.find(([, re]) => re.test(q))?.[0] ?? null;
}

const STOP = new Set(
  "how did the one ones post posts reel reels quiz quizzes video about for and was were with our are his her that this doing perform performed well only real fans get round".split(" "),
);
const words = (t: string): string[] => t.toLowerCase().match(/[a-z0-9]+/g) ?? [];

// "How did the CSK one do?" finds the newest post whose title has those words.
export function namedPost(question: string, stats: Stats): Post | null {
  if (!/^(how (did|is|was|are)|what happened (to|with))\b/i.test(question.trim())) return null;
  const want = words(question).filter((w) => w.length >= 3 && !STOP.has(w));
  if (!want.length) return null;
  return stats.posts.find((p) => want.every((w) => words(p.title).includes(w))) ?? null;
}

export function postAnswer(p: Post, stats: Stats, now = new Date()): string {
  const h = health(stats, now);
  const name = `**${shortTitle(p.title)}**`;
  const when = timeAgo(p.postedAt, now.getTime());
  if (p.views === null) return `${name} went out ${when}. No numbers yet.`;
  const others = medianViews(scope(stats, h, now).filter((x) => x.id !== p.id));
  const verdict =
    now.getTime() - p.postedAt.getTime() < DAY
      ? "It's under a day old, so it will still grow."
      : others === null
        ? ""
        : p.views >= others * 1.2
          ? "That's better than your typical post right now."
          : p.views <= others * 0.8
            ? "That's below your typical post right now."
            : "That's about typical right now.";
  const extras = [
    p.comments !== null ? count(p.comments, "comment") : null,
    p.shares !== null ? count(p.shares, "share") : null,
  ].filter(Boolean);
  return `${name} went out ${when} and has **${formatNumber(p.views)} views**${extras.length ? `, ${extras.join(" and ")}` : ""}. ${verdict}`.trim();
}

const count = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? "" : "s"}`;
const list = (items: string[]) => items.map((x) => `- ${x}`).join("\n");
const steps = (items: string[]) => items.map((x, i) => `${i + 1}. ${x}`).join("\n");

export function answer(topic: Topic, stats: Stats, now = new Date()): string {
  const h = health(stats, now);
  const posts = scope(stats, h, now);
  if (posts.length < 4) return "I need a few more posts with numbers before I can answer that well. The agent can load your history.";

  const recos = recommendations(stats, now, h);
  const typical = medianViews(posts) ?? 0;

  switch (topic) {
    case "why": {
      if (h.state !== "dropped") {
        const top = recos.slice(0, 3).map((r) => `**${r.title}.** ${r.why}`);
        return `Views are ${h.state === "up" ? "climbing" : "steady"}: about ${num(typical)} a post. ${top.length ? `What's holding you back:\n\n${steps(top)}` : "Nothing in the numbers looks broken."}`;
      }
      const c = commentless(h.recentPosts);
      const cb = commentless(h.beforePosts);
      const seen = [
        h.broad
          ? "**Every format fell together.** That points to the account or how Instagram treats it, more than to any one quiz."
          : "**Some formats fell more than others,** so what you post is part of it.",
      ];
      if (c.of && cb.of && c.none / c.of > cb.none / cb.of)
        seen.push(`**People stopped reacting.** ${c.none} of ${c.of} recent posts got no comments. Before, it was ${cb.none} of ${cb.of}.`);
      const pv = followersPerView(stats);
      if (pv !== null && pv < 0.001)
        seen.push(`**Viewers don't follow.** You gain ${rate(pv * 1000)} followers per 1,000 views, even in good weeks.`);
      const d = stats.decisions;
      if (d.approved >= 8 && d.rejected === 0)
        seen.push(`**The agent thinks it's doing fine.** You approved ${d.approved} of ${d.approved} ideas.`);
      const todo = recos.slice(0, 3).map((r) => `**${r.title}.** ${r.id === "account-check" ? r.whyNow : r.forGoal}`);
      return `Your reels went from about **${num(h.before!)} views to ${num(h.recent!)}** around ${shortDate(h.since!, now)}.\n\nWhat I see:\n\n${list(seen)}\n\nDo this, in order:\n\n${steps(todo)}\n\nThe numbers show what happened, not Instagram's reasons, so treat the cause as a best guess.`;
    }
    case "goal": {
      const g = goalStatus(stats, now);
      if (g.current === null) return "I don't have your numbers yet. The agent sends them once a day.";
      if (g.reached) return `You did it: **${formatNumber(g.current)}** of ${formatNumber(g.target)} ${g.unit}. Time for a bigger goal.`;
      const pv = followersPerView(stats);
      const extra =
        stats.goal.metric === "followers" && pv
          ? `\n\nAt your follow rate, the rest takes about **${num(Math.round((g.target - g.current) / pv / 10_000) * 10_000)} views**. A typical reel gets ${num(typical)}. So more views alone won't do it: more viewers have to follow.`
          : "";
      return `You're at **${formatNumber(g.current)}** of ${formatNumber(g.target)} ${g.unit}. ${g.line}${extra}`;
    }
    case "next": {
      const agentRecos = recos.filter((r) => r.who === "agent").slice(0, 3);
      if (!agentRecos.length) return "Keep doing what you're doing. Nothing in the numbers says to change.";
      return `Based on your ${h.state === "dropped" ? "recent" : "last 30 days of"} posts:\n\n${steps(agentRecos.map((r) => `**${r.title}.** ${r.why} ${r.forGoal}`))}`;
    }
    case "best": {
      const formats = rankedFormats(posts).slice(0, 4);
      if (!formats.length) return "No format has 2 recent posts yet, so there's nothing fair to compare.";
      const all = [...settledPosts(stats, now)].sort((a, b) => b.views! - a.views!)[0];
      return `By typical views, ${scopeLabel(h, now)}:\n\n${steps(formats.map((f) => `**${formatName(f.key)}**: ${num(f.medViews!)} views (${f.posts} posts)`))}\n\nYour biggest post ever is **${shortTitle(all.title)}** with ${formatNumber(all.views!)} views.`;
    }
    case "time": {
      const slots = bestTimes(posts);
      if (slots.length < 2) return "Your recent posts all went out around the same time, so I can't compare yet.";
      const few = Math.min(...slots.map((s) => s.posts)) < 4;
      return `**${slots[0].key}** (${slots[0].range} PT) does best:\n\n${list(slots.map((s) => `${s.key}: ${num(s.views)} views (${s.posts} posts)`))}${few ? "\n\nThat's only a few posts each, so treat it as a hint." : ""}`;
    }
    case "last":
      return postAnswer(stats.posts[0], stats, now);
    case "learned": {
      const ls = lessons(stats, h, now);
      if (!ls.length) return "Nothing clear yet. A few more posts and patterns will show.";
      return `${list(ls.map((l) => `**${l.title}.** ${l.text}${l.small ? " *(Early sign, only a few posts.)*" : ""}`))}\n\nThe full story is in Report.`;
    }
    case "followers": {
      const pv = followersPerView(stats);
      const g = growth(stats);
      if (pv === null || !g) return "I need follower counts over a few weeks to answer that. The agent sends them daily.";
      return `Since ${shortDate(g.from, now)}, ${num(g.views)} views brought ${g.gained} followers: **${rate(pv * 1000)} per 1,000 views**.\n\nPeople follow for what's next, not for what they just watched. Three things to try:\n\n${steps(["**A series.** End each reel by naming the next one, so following is how you see it.", "**A person.** Your own voice and opinion can't be copied. A quiz can.", "**One clear promise** in the bio, so a visitor knows in 2 seconds what they'll get."])}`;
    }
  }
}
