import { askAgentAction } from "@/app/actions";
import { Markdown } from "@/components/Markdown";
import { SubmitButton } from "@/components/SubmitButton";
import { SUGGESTED, TOPICS } from "@/lib/answers";
import { timeAgo } from "@/lib/format";
import { activeAgent, thread } from "@/lib/queries";
import { requireSession } from "@/lib/session";
import type { Message } from "@/db/schema";
import { Composer } from "./Composer";
import { Live } from "./Live";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ask · Signoff" };

export default async function AskPage() {
  await requireSession();
  const [rows, agent] = await Promise.all([thread(), activeAgent()]);
  const now = Date.now();
  const who = agent?.name ?? "your agent";
  const byId = new Map(rows.map((r) => [r.message.id, r.message]));
  const isOpen = (m: Message) => m.forAgent && !m.answeredAt;

  return (
    <div className="ask">
      {rows.length === 0 ? (
        <div className="ask-empty">
          <h1>Ask about your channel</h1>
          <p>
            Questions about your numbers get an answer right away. Ask for anything else, like research or a new idea, and{" "}
            {who} picks it up.
          </p>
        </div>
      ) : (
        <>
          <h1 className="sr-only">Ask</h1>
          <ol className="thread">
            {rows.map(({ message: m, agentName }) => {
              if (m.author === "you") {
                return (
                  <li key={m.id} className="turn turn-you">
                    <div className="bubble bubble-you">{m.body}</div>
                    {isOpen(m) && (
                      <p className="turn-note">
                        {m.seenAt
                          ? `${who} picked this up ${timeAgo(m.seenAt, now)}.`
                          : `Waiting for ${who} to pick this up.${agent?.lastSeenAt ? ` Last here ${timeAgo(agent.lastSeenAt, now)}.` : ""}`}
                      </p>
                    )}
                  </li>
                );
              }
              const question = m.replyTo ? byId.get(m.replyTo) : undefined;
              return (
                <li key={m.id} className={`turn turn-${m.author}`}>
                  <p className="turn-who">
                    {m.author === "agent" ? (agentName ?? "Agent") : "Signoff"}
                    <span>{m.author === "agent" ? timeAgo(m.createdAt, now) : "from your numbers"}</span>
                  </p>
                  {/* A reply can arrive long after its question, so say what it answers. */}
                  {m.author === "agent" && question && <p className="turn-re">{question.body}</p>}
                  <Markdown>{m.body}</Markdown>
                  {m.author === "signoff" && question && !question.forAgent && (
                    <form action={askAgentAction}>
                      <input type="hidden" name="id" value={question.id} />
                      <SubmitButton className="btn btn-text turn-more" pendingText="Sending…">
                        Ask {who} too
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
          <Live last={rows.at(-1)!.message.id} waiting={rows.some((r) => isOpen(r.message))} />
        </>
      )}
      <Composer suggestions={SUGGESTED.map((t) => TOPICS[t])} />
    </div>
  );
}
