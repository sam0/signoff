import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";

export type DecideInput = {
  proposalId: string;
  decision: "approved" | "rejected";
  decidedBy: string;
  note?: string | null;
  editedBody?: string | null;
};

export type DecideResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "already_decided" | "expired" | "note_required" | "too_long" };

const MAX_BODY = 20_000;
const MAX_NOTE = 5_000;

// Records one decision. The proposal row is locked for the duration, so a
// double tap or two open tabs can never produce two decisions.
export async function decide(input: DecideInput): Promise<DecideResult> {
  const note = input.note?.trim() || null;
  if (input.decision === "rejected" && !note) return { ok: false, error: "note_required" };
  if ((note?.length ?? 0) > MAX_NOTE) return { ok: false, error: "too_long" };

  return getDb().transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(schema.proposals)
      .where(eq(schema.proposals.id, input.proposalId))
      .for("update");
    if (!p) return { ok: false, error: "not_found" } as const;
    if (p.status !== "pending") return { ok: false, error: "already_decided" } as const;
    if (p.expiresAt && p.expiresAt.getTime() <= Date.now()) {
      await tx.update(schema.proposals).set({ status: "expired" }).where(eq(schema.proposals.id, p.id));
      return { ok: false, error: "expired" } as const;
    }

    // Only keep an edit if it actually changed something.
    let editedBody: string | null = null;
    if (input.decision === "approved" && input.editedBody != null) {
      const normalized = input.editedBody.replace(/\r\n/g, "\n");
      if (normalized.length > MAX_BODY) return { ok: false, error: "too_long" } as const;
      if (normalized.trim() && normalized.trim() !== p.body.trim()) editedBody = normalized;
    }

    await tx
      .update(schema.proposals)
      .set({ status: input.decision })
      .where(eq(schema.proposals.id, p.id));
    await tx.insert(schema.decisions).values({
      proposalId: p.id,
      decision: input.decision,
      decidedBy: input.decidedBy,
      note,
      editedBody,
    });
    return { ok: true } as const;
  });
}

// Approve several proposals as written. Each one is its own decision.
export async function approveMany(ids: string[], decidedBy: string) {
  const unique = [...new Set(ids)].slice(0, 100);
  const results = { approved: 0, skipped: 0 };
  if (unique.length === 0) return results;
  const existing = await getDb()
    .select({ id: schema.proposals.id })
    .from(schema.proposals)
    .where(inArray(schema.proposals.id, unique));
  for (const { id } of existing) {
    const r = await decide({ proposalId: id, decision: "approved", decidedBy });
    if (r.ok) results.approved++;
    else results.skipped++;
  }
  results.skipped += unique.length - existing.length;
  return results;
}

export const decideErrorMessages: Record<string, string> = {
  not_found: "That proposal no longer exists.",
  already_decided: "Already decided. Nothing changed.",
  expired: "This proposal expired before you decided. Nothing was approved.",
  note_required: "Add a short note so the agent knows why.",
  too_long: "That's too long. Keep the note under 5,000 characters and the body under 20,000.",
};
