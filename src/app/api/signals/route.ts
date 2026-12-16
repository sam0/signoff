import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError, readJson } from "@/lib/http";
import { signalSchema } from "@/lib/proposals";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// POST /api/signals: the agent's daily pulse ("what's happening and why it
// matters") or weekly readout ("what worked, what didn't, what we try next").
// Plain markdown. Shown beside the inbox and on the Pulse page.
export async function POST(req: Request) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  deliverSoon();

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = signalSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_signal", "Signal failed validation.", parsed.error.issues);
  }

  const [row] = await getDb()
    .insert(schema.signals)
    .values({
      agentId: auth.agent.id,
      kind: parsed.data.kind,
      title: parsed.data.title ?? null,
      body: parsed.data.body,
    })
    .returning();

  return NextResponse.json(
    {
      id: row.id,
      agent: auth.agent.name,
      kind: row.kind,
      title: row.title,
      body: row.body,
      created_at: row.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
