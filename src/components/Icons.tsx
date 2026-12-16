// Small inline icons (24px grid, 1.8px stroke, currentColor).
type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const InboxIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 13.5 6.6 5.8A2 2 0 0 1 8.5 4.5h7a2 2 0 0 1 1.9 1.3L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Z" />
    <path d="M4 13.5h4.5l1.2 2h4.6l1.2-2H20" />
  </svg>
);
export const StatsIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
  </svg>
);
export const HistoryIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
    <path d="M3 4v4h4M12 8v4.5l3 2" />
  </svg>
);
export const PulseIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />
  </svg>
);
export const ArrowLeft = (p: P) => (
  <svg {...base} {...p} width={18} height={18}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const PlayIcon = (p: P) => (
  <svg {...base} {...p} width={18} height={18}>
    <path d="M7 5v14l12-7L7 5Z" />
  </svg>
);

export function BrandMark({ className = "brand-mark" }: P) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c6cff" />
          <stop offset="1" stopColor="#2ee6a6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#sg)" />
      <path d="M9 16.5l4.6 4.5L23 11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
