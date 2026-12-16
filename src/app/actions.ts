"use server";

import { redirect } from "next/navigation";
import { approveMany, decide } from "@/lib/decide";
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
  redirect(`/inbox?done=rejected`);
}

export async function approveSelectedAction(form: FormData) {
  const session = await requireSession();
  const ids = form.getAll("ids").filter((v): v is string => typeof v === "string" && UUID.test(v));
  const { approved, skipped } = await approveMany(ids, session.login);
  deliverSoon();
  redirect(`/inbox?done=batch&approved=${approved}&skipped=${skipped}`);
}
