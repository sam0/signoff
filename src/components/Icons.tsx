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
export const HomeIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-8.5Z" />
  </svg>
);
export const StatsIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
  </svg>
);
export const AskIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5.5 4.5h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H11l-4.5 3.5V17h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z" />
    <path d="M8 9h8M8 12.5h5" />
  </svg>
);
export const IdeaIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M9 17.5h6M10 20.5h4M8.8 14.8A6 6 0 1 1 15.2 14.8c-.5.4-.7.9-.7 1.4v1.3h-5v-1.3c0-.5-.2-1-.7-1.4Z" />
  </svg>
);
export const SendIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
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

export const SearchIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
);

export function BrandMark({ className = "brand-mark" }: P) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="10" fill="#0b57d0" />
      <path d="M9.5 16.5l4.3 4.3L22.5 12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
