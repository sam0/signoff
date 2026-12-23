"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { GOAL_METRICS } from "@/db/schema";
import { answer, namedPost, postAnswer, topicOf } from "@/lib/answers";
import { decide } from "@/lib/decide";
import { requireSession } from "@/lib/session";
import { getStats } from "@/lib/stats";
import { deliverSoon } from "@/lib/webhooks";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(form: FormData, key: string): string | null {
  const v = form.get(key);
  return typeof v === "string" ? v : null;
}

// Server actions are reachable by direct POST, so each one checks the session.

export async function approveAction(form: FormData) {
  const session = await requireSession();
  const id = str(form, "id") ?? "";
  if (!UUID.test(id)) redirect("/inbox");
  const edited = str(form, "edited_body");
  const result = await decide({
    proposalId: id,
    decision: "approved",
    decidedBy: session.login,
    note: str(form, "note"),
    editedBody: edited,
  });
  if (!result.ok) redirect(`/proposals/${id}?error=${result.error}`);
  deliverSoon();
  revalidatePath("/", "layout"); // refresh the nav badge
  redirect(`/inbox?done=approved`);
}

export async function rejectAction(form: FormData) {
  const session = await requireSession();
  const id = str(form, "id") ?? "";
  if (!UUID.test(id)) redirect("/inbox");
  const result = await decide({
    proposalId: id,
    decision: "rejected",
    decidedBy: session.login,
    note: str(form, "note"),
  });
  if (!result.ok) redirect(`/proposals/${id}?error=${result.error}`);
  deliverSoon();
  revalidatePath("/", "layout");
  redirect(`/inbox?done=rejected`);
}

// Park a pending idea in the backlog, or bring it back. It stays pending, so
// the agent sees no change, and it still expires when the agent said it would.
export async function saveForLaterAction(form: FormData) {
  await requireSession();
  const id = str(form, "id") ?? "";
  if (!UUID.test(id)) redirect("/inbox");
  const save = str(form, "save") !== "0";
  await getDb()
    .update(schema.proposals)
    .set({ savedAt: save ? new Date() : null })
    .where(and(eq(schema.proposals.id, id), eq(schema.proposals.status, "pending")));
  revalidatePath("/", "layout");
  redirect(save ? "/inbox?done=saved" : `/proposals/${id}`);
}

export async function setGoalAction(form: FormData) {
  const session = await requireSession();
  const metric = GOAL_METRICS.find((m) => m === str(form, "metric")) ?? "followers";
  const target = Number((str(form, "target") ?? "").replace(/[,\s]/g, ""));
  if (!Number.isInteger(target) || target < 1 || target > 1_000_000_000) redirect("/inbox?done=badgoal");
  // Noon Pacific, so the date reads the same everywhere it's shown.
  const day = str(form, "by") ?? "";
  const by = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T20:00:00Z`) : null;
  if (by && !(by.getTime() > Date.now())) redirect("/inbox?done=badgoal");
  await getDb().insert(schema.goals).values({
    metric,
    target,
    byDate: by,
    focus: str(form, "focus")?.trim().slice(0, 2000) || null,
    setBy: session.login,
  });
  revalidatePath("/", "layout");
  redirect("/inbox?done=goal");
}

// Ask: questions the numbers can answer are answered on the spot. Anything
// else, and anything that asks for work, waits for the agent.
export async function askAction(form: FormData) {
  await requireSession();
  const body = (str(form, "q") ?? "").trim().slice(0, 4000);
  if (!body) redirect("/ask");
  const stats = await getStats(null);
  const post = namedPost(body, stats);
  const topic = post ? null : topicOf(body);
  const reply = post ? postAnswer(post, stats) : topic ? answer(topic, stats) : null;
  await getDb().transaction(async (tx) => {
    const [mine] = await tx
      .insert(schema.messages)
      .values({ author: "you", body, forAgent: reply === null })
      .returning({ id: schema.messages.id, createdAt: schema.messages.createdAt });
    if (reply !== null) {
      await tx.insert(schema.messages).values({
        author: "signoff",
        body: reply,
        replyTo: mine.id,
        createdAt: new Date(mine.createdAt.getTime() + 1), // now() is fixed inside a transaction
      });
    }
  });
  revalidatePath("/ask");
  redirect("/ask");
}

// Send a question that already got an instant answer to the agent as well.
export async function askAgentAction(form: FormData) {
  await requireSession();
  const id = str(form, "id") ?? "";
  if (UUID.test(id)) {
    await getDb()
      .update(schema.messages)
      .set({ forAgent: true })
      .where(and(eq(schema.messages.id, id), eq(schema.messages.author, "you")));
  }
  revalidatePath("/ask");
  redirect("/ask");
}
