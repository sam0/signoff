"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { askAction } from "@/app/actions";
import { SendIcon } from "@/components/Icons";

// Shows what you sent straight away, while the answer is on its way.
function Sending() {
  const { pending, data } = useFormStatus();
  if (!pending) return null;
  return (
    <div className="pending-turn" role="status">
      <div className="bubble bubble-you">{String(data?.get("q") ?? "")}</div>
      <span className="typing" aria-label="Working on it">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

function Send() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="send" aria-label="Send" disabled={pending}>
      <SendIcon />
    </button>
  );
}

function Chips({ items }: { items: string[] }) {
  const { pending } = useFormStatus();
  return (
    <div className="ask-chips">
      {items.map((q) => (
        <button key={q} type="submit" name="q" value={q} className="pick" disabled={pending}>
          {q}
        </button>
      ))}
    </div>
  );
}

export function Composer({ suggestions }: { suggestions: string[] }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <div className="composer">
      <form action={askAction}>
        <Sending />
        <Chips items={suggestions} />
      </form>
      <form
        ref={form}
        action={async (data) => {
          form.current?.reset();
          await askAction(data);
        }}
      >
        <Sending />
        <div className="composer-box">
          <textarea
            name="q"
            rows={1}
            maxLength={4000}
            required
            aria-label="Ask a question or tell the agent what to do"
            placeholder="Ask, or tell your agent what to do"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <Send />
        </div>
      </form>
    </div>
  );
}
