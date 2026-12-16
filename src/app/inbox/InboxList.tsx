"use client";

import Link from "next/link";
import { useState } from "react";
import { approveSelectedAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export type InboxItem = {
  id: string;
  title: string;
  type: string;
  excerpt: string;
  whyNow: string;
  age: string;
  expiry: string | null;
  expired: boolean;
  target: string | null;
};

export type InboxGroup = { agent: string; items: InboxItem[] };

export function InboxList({ groups }: { groups: InboxGroup[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <form action={approveSelectedAction}>
      {groups.map((g) => (
        <section key={g.agent} className="group">
          <h2 className="section-title">
            <span>
              Needs your OK <span className="count">{g.items.length}</span>
            </span>
            <span className="agent-name">
              <span className="agent-dot" aria-hidden>
                {g.agent.slice(0, 1).toUpperCase()}
              </span>
              {g.agent}
            </span>
          </h2>
          <ul className="cards">
            {g.items.map((item) => (
              <li key={item.id} className={`card${selected.has(item.id) ? " card-selected" : ""}`}>
                <label className="select" aria-label={`Select "${item.title}" to approve as written`}>
                  <input
                    type="checkbox"
                    name="ids"
                    value={item.id}
                    checked={selected.has(item.id)}
                    onChange={() => toggle(item.id)}
                    disabled={item.expired}
                  />
                </label>
                <Link href={`/proposals/${item.id}`} className="card-body">
                  <div className="card-meta">
                    <span className="chip chip-type">{item.type}</span>
                    <span className="muted">{item.age}</span>
                    {item.expiry && <span className={item.expired ? "warn" : "muted"}>· {item.expiry}</span>}
                  </div>
                  <div className="card-title">{item.title}</div>
                  <div className="card-excerpt">{item.excerpt}</div>
                  <div className="card-why">
                    <b>Why now</b> {item.whyNow}
                  </div>
                  <div className="card-foot">
                    {item.target ? <span className="chip chip-target">Goal: {item.target}</span> : <span />}
                    <span className="open-link">Review</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {selected.size > 0 && (
        <div className="actionbar inbox-actionbar">
          <button type="button" className="btn btn-secondary" onClick={() => setSelected(new Set())}>
            Clear
          </button>
          <SubmitButton className="btn btn-primary" pendingText="Approving…">
            Approve {selected.size} as written
          </SubmitButton>
        </div>
      )}
    </form>
  );
}
