import Link from "next/link";
import { Markdown } from "./Markdown";
import { timeAgo } from "@/lib/format";

export function PulseCard({ title, body, agent, at }: { title: string | null; body: string; agent: string; at: Date }) {
  return (
    <details className="pulse">
      <summary>
        <div className="pulse-head">
          <span className="live-dot" aria-hidden />
          Today&apos;s pulse
          <span className="muted small" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>
            {agent} · {timeAgo(at)}
          </span>
        </div>
        {title && <div className="pulse-title">{title}</div>}
        <div className="pulse-body">
          <Markdown>{body}</Markdown>
        </div>
        <span className="pulse-more">
          <span className="pulse-more-closed">Read the full pulse</span>
          <span className="pulse-more-open">Show less</span>
        </span>
      </summary>
      <div style={{ marginTop: 8 }}>
        <Link href="/pulse" className="small" style={{ color: "var(--accent)", fontWeight: 650, textDecoration: "none" }}>
          All pulses and readouts →
        </Link>
      </div>
    </details>
  );
}
