"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HistoryIcon, InboxIcon, PulseIcon, StatsIcon } from "./Icons";

const ITEMS = [
  { href: "/inbox", label: "Inbox", Icon: InboxIcon },
  { href: "/stats", label: "Stats", Icon: StatsIcon },
  { href: "/pulse", label: "Pulse", Icon: PulseIcon },
  { href: "/history", label: "History", Icon: HistoryIcon },
];

// One nav, two shapes: a side drawer on wide screens, a bottom bar on phones.
export function Nav({ pending }: { pending: number }) {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/inbox" && path.startsWith("/proposals/"));
  const badge = pending > 99 ? "99+" : String(pending);
  // Phones: proposal pages have their own decision bar at the bottom.
  const hideBottom = path.startsWith("/proposals/");

  return (
    <>
      <nav className="sidenav" aria-label="Main">
        {ITEMS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={`sidenav-item${isActive(href) ? " active" : ""}`} aria-current={isActive(href) ? "page" : undefined}>
            <Icon />
            <span>{label}</span>
            {href === "/inbox" && pending > 0 && <span className="count">{badge}</span>}
          </Link>
        ))}
      </nav>
      {!hideBottom && (
        <nav className="bottomnav" aria-label="Main">
          {ITEMS.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`bottomnav-item${isActive(href) ? " active" : ""}`} aria-current={isActive(href) ? "page" : undefined}>
              <span className="indicator">
                <Icon />
                {href === "/inbox" && pending > 0 && <span className="dot-badge">{badge}</span>}
              </span>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
