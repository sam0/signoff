"use client";

import { useState } from "react";
import { approveAction, rejectAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

type Mode = "idle" | "edit" | "reject";

export function DecisionPanel({ id, body }: { id: string; body: string }) {
  const [mode, setMode] = useState<Mode>("idle");

  if (mode === "edit") {
    return (
      <form action={approveAction} className="panel-form">
        <input type="hidden" name="id" value={id} />
        <label className="field">
          <span>Edit, then approve</span>
          <textarea name="edited_body" defaultValue={body} rows={10} autoFocus />
        </label>
        <label className="field">
          <span>Note for the agent (optional)</span>
          <textarea name="note" rows={2} placeholder="What you changed and why" />
        </label>
        <div className="actionbar">
          <button type="button" className="btn btn-secondary" onClick={() => setMode("idle")}>
            Cancel
          </button>
          <SubmitButton className="btn btn-approve" pendingText="Approving…">
            Approve with edits
          </SubmitButton>
        </div>
      </form>
    );
  }

  if (mode === "reject") {
    return (
      <form action={rejectAction} className="panel-form">
        <input type="hidden" name="id" value={id} />
        <label className="field">
          <span>Why not? The agent learns from this.</span>
          <textarea
            name="note"
            rows={3}
            required
            autoFocus
            placeholder="e.g. Too similar to Tuesday's quiz"
          />
        </label>
        <div className="actionbar">
          <button type="button" className="btn btn-secondary" onClick={() => setMode("idle")}>
            Cancel
          </button>
          <SubmitButton className="btn btn-reject" pendingText="Rejecting…">
            Reject
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <form action={approveAction} className="actionbar actionbar-3">
      <input type="hidden" name="id" value={id} />
      <button type="button" className="btn btn-reject-outline" onClick={() => setMode("reject")}>
        Reject
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => setMode("edit")}>
        Edit
      </button>
      <SubmitButton className="btn btn-approve" pendingText="Approving…">
        Approve
      </SubmitButton>
    </form>
  );
}
