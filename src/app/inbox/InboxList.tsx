"use client";

import Link from "next/link";
import { useState } from "react";
import { approveSelectedAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export type InboxItem = {
  id: string;
  title: string;
  actionType: string;
  excerpt: string;
  whyNow: string;
  age: string;
  expiry: string | null;
  expired: boolean;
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
          <h2 className="group-title">
            {g.agent} <span className="muted">{g.items.length}</span>
          </h2>
          <ul className="cards">
            {g.items.map((item) => (
              <li key={item.id} className={`card${selected.has(item.id) ? " card-selected" : ""}`}>
                <label className="select" aria-label={`Select "${item.title}" for batch approve`}>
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
                    <span className="tag">{item.actionType}</span>
                    <span className="muted">{item.age}</span>
                    {item.expiry && (
                      <span className={item.expired ? "warn" : "muted"}>{item.expiry}</span>
                    )}
                  </div>
                  <div className="card-title">{item.title}</div>
                  <div className="card-excerpt">{item.excerpt}</div>
                  <div className="card-why">
                    <strong>Why now:</strong> {item.whyNow}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {selected.size > 0 && (
        <div className="actionbar">
          <button type="button" className="btn btn-secondary" onClick={() => setSelected(new Set())}>
            Clear
          </button>
          <SubmitButton className="btn btn-approve" pendingText="Approving…">
            Approve {selected.size} as written
          </SubmitButton>
        </div>
      )}
    </form>
  );
}
