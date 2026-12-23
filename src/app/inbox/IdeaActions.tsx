"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { rejectAction, saveForLaterAction } from "@/app/actions";
import { REASONS } from "@/lib/reasons";
import { QuickApprove } from "./QuickApprove";

function Reasons() {
  const { pending } = useFormStatus();
  return (
    <>
      {REASONS.map((r) => (
        <button key={r.label} type="submit" name="note" value={r.note} className="pick" disabled={pending}>
          {r.label}
        </button>
      ))}
    </>
  );
}

// No, Later, Approve. "No" asks why with one more tap, because that's what the agent learns from.
export function IdeaActions({ id, title }: { id: string; title: string }) {
  const [saying, setSaying] = useState(false);
  if (saying) {
    return (
      <form action={rejectAction} className="why-not" aria-label={`Why not: ${title}`}>
        <input type="hidden" name="id" value={id} />
        <span className="why-not-q">Why not?</span>
        <Reasons />
        <Link href={`/proposals/${id}`} className="pick pick-plain">
          Something else
        </Link>
        <button type="button" className="pick pick-plain" onClick={() => setSaying(false)}>
          Cancel
        </button>
      </form>
    );
  }
  return (
    <span className="idea-buttons">
      <button type="button" className="btn btn-text" onClick={() => setSaying(true)}>
        No
      </button>
      <form action={saveForLaterAction}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="btn btn-text" title="Move to your backlog and decide later">
          Later
        </button>
      </form>
      <QuickApprove id={id} />
    </span>
  );
}
