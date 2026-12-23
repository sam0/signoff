"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { approveAction, rejectAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { REASONS } from "@/lib/reasons";

type Mode = "idle" | "edit" | "reject";

// Approve is one tap. Edit and Reject open a sheet with room to write:
// a centered dialog on desktop, a bottom sheet on phones.
export function DecisionPanel({
  id,
  body,
  title,
}: {
  id: string;
  body: string;
  title: string;
}) {
  const [mode, setMode] = useState<Mode>("idle");
  const [why, setWhy] = useState("");
  const close = () => setMode("idle");

  useEffect(() => {
    if (mode === "idle") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMode("idle");
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
    };
  }, [mode]);

  return (
    <>
      <form action={approveAction} className="actionbar actionbar-3">
        <input type="hidden" name="id" value={id} />
        <button
          type="button"
          className="btn btn-reject-outline"
          onClick={() => setMode("reject")}
        >
          Reject
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setMode("edit")}
        >
          Edit
        </button>
        <SubmitButton className="btn btn-approve" pendingText="Approving…">
          Approve
        </SubmitButton>
      </form>

      {mode !== "idle" &&
        createPortal(
          <div
            className="sheet-backdrop"
            onClick={(e) => e.target === e.currentTarget && close()}
          >
            <div
              className="sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="sheet-title"
            >
              {mode === "edit" ? (
                <form action={approveAction} className="panel-form">
                  <input type="hidden" name="id" value={id} />
                  <h2 id="sheet-title">Edit, then approve</h2>
                  <p className="muted small sheet-sub">{title}</p>
                  <label className="field">
                    <span>What the agent will post</span>
                    <textarea
                      name="edited_body"
                      defaultValue={body}
                      rows={12}
                      autoFocus
                    />
                  </label>
                  <label className="field">
                    <span>Note for the agent (optional)</span>
                    <textarea
                      name="note"
                      rows={2}
                      placeholder="What you changed and why, so it learns"
                    />
                  </label>
                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={close}
                    >
                      Cancel
                    </button>
                    <SubmitButton
                      className="btn btn-approve"
                      pendingText="Approving…"
                    >
                      Approve edited
                    </SubmitButton>
                  </div>
                </form>
              ) : (
                <form action={rejectAction} className="panel-form">
                  <input type="hidden" name="id" value={id} />
                  <h2 id="sheet-title">Reject this idea</h2>
                  <p className="muted small sheet-sub">{title}</p>
                  <div className="picks-row" role="group" aria-label="Common reasons">
                    {REASONS.map((r) => (
                      <button key={r.label} type="button" className="pick" onClick={() => setWhy(r.note)}>
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <label className="field">
                    <span>Why not? The agent learns from this.</span>
                    <textarea
                      name="note"
                      rows={3}
                      required
                      value={why}
                      onChange={(e) => setWhy(e.target.value)}
                      placeholder="e.g. Too similar to Tuesday's quiz"
                    />
                  </label>
                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={close}
                    >
                      Cancel
                    </button>
                    <SubmitButton
                      className="btn btn-reject"
                      pendingText="Rejecting…"
                    >
                      Reject
                    </SubmitButton>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
