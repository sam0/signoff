"use client";

import { useState } from "react";

// A working sample of the inbox: tap Approve and the idea clears.
const SAMPLE = [
  {
    title: "Post reel: Guess the Player, Auction Special",
    why: "IPL auction is tomorrow. Guess the Player reels bring 1.6x more follows.",
    gain: 28,
  },
  {
    title: "Post reel: On This Day, Kumble's 10/74",
    why: "The anniversary is today. Nostalgia reels got 30% more shares last month.",
    gain: 19,
  },
];

export function LandingDemo() {
  const [done, setDone] = useState<number[]>([]);
  const left = SAMPLE.length - done.length;

  return (
    <div className="demo" aria-label="Sample inbox">
      <div className="demo-head">
        <span className="demo-from">From your agent</span>
        <span className="demo-count" aria-live="polite">
          {left ? `${left} need${left === 1 ? "s" : ""} your OK` : "All done"}
        </span>
      </div>
      <ul className="demo-list">
        {SAMPLE.map((s, i) => {
          const approved = done.includes(i);
          return (
            <li key={s.title} className={`demo-idea${approved ? " is-approved" : ""}`}>
              <span className="idea-title">{s.title}</span>
              <span className="demo-why">{s.why}</span>
              <div className="demo-foot">
                <span className="demo-gain">~{s.gain} new followers</span>
                {approved ? (
                  <span className="demo-ok">✓ Approved</span>
                ) : (
                  <button type="button" className="btn btn-tonal btn-sm" onClick={() => setDone((d) => [...d, i])}>
                    Approve
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {left === 0 && (
        <p className="demo-note">
          Your agent posts them. Signoff checks the results.{" "}
          <button type="button" className="demo-reset" onClick={() => setDone([])}>
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
