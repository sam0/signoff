import Link from "next/link";
import { Markdown } from "./Markdown";
import { timeAgo } from "@/lib/format";

export function PulseCard({ title, body, agent, at }: { title: string | null; body: string; agent: string; at: Date }) {
  return (
    <details className="card pulse">
      <summary>
        <div className="pulse-head">
          <span className="live-dot" aria-hidden />
          <span className="label">Today&apos;s pulse</span>
          <span className="muted small">
            {agent} · {timeAgo(at)}
          </span>
        </div>
        {title && <div className="pulse-title">{title}</div>}
        <div className="pulse-body">
          <Markdown>{body}</Markdown>
        </div>
        <span className="pulse-more">
          <span className="pulse-more-closed">Read more</span>
          <span className="pulse-more-open">Show less</span>
        </span>
      </summary>
      <Link href="/pulse" className="link small pulse-all">
        All pulses and readouts
      </Link>
    </details>
  );
}
