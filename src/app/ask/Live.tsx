"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Opens the thread at the newest exchange, from its first line, and checks for a
// reply while one is due.
export function Live({ last, waiting }: { last: string; waiting: boolean }) {
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const turns = end.current?.previousElementSibling?.children;
    if (!turns?.length) return;
    // An instant answer sits right under its question, so start at the question.
    const newest = turns[turns.length - 1];
    const from = newest.classList.contains("turn-signoff") ? turns[turns.length - 2] : newest;
    (from ?? newest).scrollIntoView({ block: "start" });
  }, [last]);

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [waiting, router]);

  return <div ref={end} className="thread-end" />;
}
