"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { decide } from "@/lib/decide";
import { requireSession } from "@/lib/session";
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
