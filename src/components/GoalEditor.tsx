"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { setGoalAction } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

type Props = {
  metric: "followers" | "monthly_views";
  target: number;
  by: string | null; // yyyy-mm-dd
  focus: string | null;
  isSet: boolean;
  tomorrow: string;
};

export function GoalEditor({ metric, target, by, focus, isSet, tomorrow }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
    };
  }, [open]);

  return (
    <>
      <button type="button" className="btn btn-text goal-edit" onClick={() => setOpen(true)}>
        {isSet ? "Edit goal" : "Set your goal"}
      </button>
      {open &&
        createPortal(
          <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="goal-title">
              <form action={setGoalAction} className="panel-form">
                <h2 id="goal-title">What are you going for?</h2>
                <p className="muted small sheet-sub">Your agent reads this before every idea.</p>
                <fieldset className="picks">
                  <legend>Grow my</legend>
                  <label className="pick-radio">
                    <input type="radio" name="metric" value="followers" defaultChecked={metric === "followers"} />
                    <span>Followers</span>
                  </label>
                  <label className="pick-radio">
                    <input type="radio" name="metric" value="monthly_views" defaultChecked={metric === "monthly_views"} />
                    <span>Views a month</span>
                  </label>
                </fieldset>
                <div className="field-row">
                  <label className="field">
                    <span>To</span>
                    <input type="number" name="target" defaultValue={target} min={1} max={1000000000} step={1} inputMode="numeric" required autoFocus />
                  </label>
                  <label className="field">
                    <span>By (optional)</span>
                    <input type="date" name="by" defaultValue={by ?? ""} min={tomorrow} />
                  </label>
                </div>
                <label className="field">
                  <span>What should it know? (optional)</span>
                  <textarea
                    name="focus"
                    rows={4}
                    maxLength={2000}
                    defaultValue={focus ?? ""}
                    placeholder="Who the channel is for, what you love, what to try, what to stop"
                  />
                </label>
                <div className="sheet-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                  <SubmitButton className="btn btn-approve" pendingText="Saving…">
                    Save goal
                  </SubmitButton>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
