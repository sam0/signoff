"use client";

import { useEffect, useRef, useState } from "react";
import { approveAction } from "@/app/actions";

const UNDO_SECONDS = 5;

// Approve as written, Gmail style: a short window to undo before it's sent.
export function QuickApprove({ id }: { id: string }) {
  const [state, setState] = useState<"idle" | "waiting" | "sending">("idle");
  const [left, setLeft] = useState(UNDO_SECONDS);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state !== "waiting") return;
    if (left <= 0) {
      setState("sending");
      form.current?.requestSubmit();
      return;
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [state, left]);

  return (
    <form ref={form} action={approveAction} className="quick-approve">
      <input type="hidden" name="id" value={id} />
      {state === "idle" && (
        <button
          type="button"
          className="btn btn-approve btn-sm"
          onClick={() => {
            setLeft(UNDO_SECONDS);
            setState("waiting");
          }}
        >
          Approve
        </button>
      )}
      {state === "waiting" && (
        <span className="undo" role="status">
          Approving in {left}s
          <button type="button" className="btn btn-text" onClick={() => setState("idle")}>
            Undo
          </button>
        </span>
      )}
      {state === "sending" && (
        <span className="undo" role="status">
          Approving…
        </span>
      )}
    </form>
  );
}
