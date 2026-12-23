import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const replySchema = z.object({ body: z.string().trim().min(1).max(10_000) }).strict();

// POST /api/messages/:id/reply: the agent answers a question from Ask. Markdown.
// Each question takes one reply; a second one gets 409.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return apiError(404, "not_found", "No message with that id.");

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = replySchema.safeParse(json.data);
  if (!parsed.success) return apiError(422, "invalid_reply", "Reply failed validation.", parsed.error.issues);

  const { messages } = schema;
  const result = await getDb().transaction(async (tx) => {
    const claimed = await tx
      .update(messages)
      .set({ answeredAt: new Date() })
      .where(and(eq(messages.id, id), eq(messages.forAgent, true), isNull(messages.answeredAt)))
      .returning({ id: messages.id });
    if (claimed.length === 0) return null;
    const [row] = await tx
      .insert(messages)
      .values({ author: "agent", agentId: auth.agent.id, body: parsed.data.body, replyTo: id })
      .returning();
    return row;
  });
  if (!result) {
    const [exists] = await getDb().select({ id: messages.id }).from(messages).where(and(eq(messages.id, id), eq(messages.forAgent, true))).limit(1);
    return exists
      ? apiError(409, "already_answered", "This question already has a reply.")
      : apiError(404, "not_found", "No question with that id.");
  }
  return NextResponse.json(
    { id: result.id, reply_to: id, body: result.body, created_at: result.createdAt.toISOString() },
    { status: 201 },
  );
}
