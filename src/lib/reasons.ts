// One-tap reasons for a no. The label is what you tap; the note is what the agent reads.
export const REASONS = [
  { label: "Boring", note: "Boring. I wouldn't watch this myself." },
  { label: "Weak hook", note: "Weak hook. The first second doesn't make me stop scrolling." },
  { label: "Wrong topic", note: "Wrong topic for this channel." },
  { label: "Seen it before", note: "Too close to something we already posted." },
  { label: "Bad timing", note: "Bad timing. The idea may be fine, just not now." },
  { label: "Not accurate", note: "Something here isn't accurate. Check the facts." },
] as const;
