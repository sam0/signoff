// Friendly names for action types. Unknown types are humanized.
const TYPES: Record<string, string> = {
  instagram_reel: "Reel",
  instagram_post: "Post",
  instagram_story: "Story",
  instagram_carousel: "Carousel",
  comment_reply: "Reply",
  dm_reply: "DM reply",
  youtube_short: "Short",
};

export function typeLabel(actionType: string): string {
  return TYPES[actionType] ?? humanize(actionType);
}

export function humanize(slug: string): string {
  const s = slug.replace(/[_.-]+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function pct(v: number | null, digits = 0): string {
  return v === null ? "–" : `${(v * 100).toFixed(digits)}%`;
}

export function fixed(v: number | null, digits = 1): string {
  return v === null ? "–" : v.toFixed(digits);
}

export function compactNumber(v: number | null): string {
  if (v === null) return "–";
  return new Intl.NumberFormat("en-US", { notation: v >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(v);
}

export function duration(minutes: number | null): string {
  if (minutes === null) return "–";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 60 * 48) return `${(minutes / 60).toFixed(minutes < 600 ? 1 : 0)}h`;
  return `${Math.round(minutes / 1440)}d`;
}
