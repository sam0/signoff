"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HistoryIcon, InboxIcon, PulseIcon, StatsIcon } from "./Icons";

const TABS = [
  { href: "/inbox", label: "Inbox", Icon: InboxIcon },
  { href: "/stats", label: "Stats", Icon: StatsIcon },
  { href: "/history", label: "History", Icon: HistoryIcon },
  { href: "/pulse", label: "Pulse", Icon: PulseIcon },
];

export function TabBar({ pending }: { pending: number }) {
  const path = usePathname();
  // Proposal pages have their own decision bar at the bottom.
  if (path.startsWith("/proposals/") || path === "/") return null;
  return (
    <div className="tabbar">
      <nav aria-label="Main">
        {TABS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className={`tab${active ? " tab-active" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon />
              {label}
              {href === "/inbox" && pending > 0 && <span className="tab-badge">{pending > 99 ? "99+" : pending}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
