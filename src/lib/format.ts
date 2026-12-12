const UNITS: [number, string][] = [
  [60, "s"],
  [60, "m"],
  [24, "h"],
  [7, "d"],
  [Number.POSITIVE_INFINITY, "w"],
];

function compact(seconds: number): string {
  let value = Math.max(0, Math.round(seconds));
  for (const [size, unit] of UNITS) {
    if (value < size) return `${value}${unit}`;
    value = Math.floor(value / size);
  }
  return `${value}w`;
}

export function timeAgo(date: Date, now = Date.now()): string {
  const s = (now - date.getTime()) / 1000;
  return s < 60 ? "just now" : `${compact(s)} ago`;
}

export function expiryLabel(expiresAt: Date | null, now = Date.now()): string | null {
  if (!expiresAt) return null;
  const s = (expiresAt.getTime() - now) / 1000;
  return s <= 0 ? "expired" : `expires in ${compact(s)}`;
}

export function isExpired(expiresAt: Date | null, now = Date.now()): boolean {
  return !!expiresAt && expiresAt.getTime() <= now;
}

// Rough plain-text excerpt of markdown, for cards.
export function excerpt(markdown: string, max = 180): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // headings, quotes, list markers
    .replace(/(\*\*|__|\*|_|~~|`)(?=\S)([\s\S]*?\S)\1/g, "$2") // emphasis, code
    .replace(/\n+/g, ". ")
    .replace(/(\.\s*){2,}/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}
