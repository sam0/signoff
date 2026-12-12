import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { after } from "next/server";
import { getDb } from "@/db";
import { proposalDetail } from "./queries";
import { proposalToApi } from "./proposals";

// Decision delivery.
//
// When a proposal is decided, Signoff POSTs it to the agent's callback_url.
// Render's free plan has no cron or worker, so there's no background queue:
// delivery is attempted right after the decision, and failed or missed
// deliveries are retried with backoff whenever Signoff next handles a request
// (an agent calling the API, or someone opening the inbox). Agents that can't
// receive webhooks poll GET /api/proposals/:id instead.

const BACKOFF_MINUTES = [1, 5, 30, 120, 720];
const MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;
const TIMEOUT_MS = 10_000;
// Don't send stale decisions to a callback URL that was added much later.
const MAX_AGE_DAYS = 7;

// The signing secret is the hex SHA-256 of the agent's API key, which is what
// Signoff stores. The agent derives it from the key it already has, so there's
// no second secret to manage.
export function signPayload(secretHex: string, timestamp: number, body: string): string {
  return createHmac("sha256", secretHex).update(`${timestamp}.${body}`).digest("hex");
}

type Claimed = { id: string; proposal_id: string; agent_id: string; callback_url: string; api_key_hash: string; delivery_attempts: number };

async function sendOne(c: Claimed): Promise<void> {
  const db = getDb();
  const full = await proposalDetail(c.proposal_id);
  if (!full?.decision) return;

  const body = JSON.stringify({
    event: "proposal.decided",
    delivery_id: c.id,
    proposal: proposalToApi(full),
  });
  const t = Math.floor(Date.now() / 1000);

  let error: string | null = null;
  try {
    const res = await fetch(c.callback_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Signoff-Webhook/1",
        "Signoff-Event": "proposal.decided",
        "Signoff-Delivery": c.id,
        "Signoff-Signature": `t=${t},v1=${signPayload(c.api_key_hash, t, body)}`,
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status < 200 || res.status >= 300) error = `HTTP ${res.status}`;
  } catch (e) {
    error = e instanceof Error ? (e.name === "TimeoutError" ? "Timed out after 10s" : e.message) : "Request failed";
  }

  if (!error) {
    await db.execute(sql`
      UPDATE decisions SET delivered_at = now(), last_delivery_error = NULL, next_delivery_at = NULL
      WHERE id = ${c.id}`);
    return;
  }
  const wait = BACKOFF_MINUTES[c.delivery_attempts - 1];
  await db.execute(sql`
    UPDATE decisions
    SET last_delivery_error = ${error.slice(0, 500)},
        next_delivery_at = ${wait === undefined ? null : sql`now() + make_interval(mins => ${wait})`}
    WHERE id = ${c.id}`);
}

// Claim up to `limit` due deliveries and send them. Claiming bumps the attempt
// count and pushes next_delivery_at out, so two overlapping sweeps never send
// the same decision twice at once.
export async function deliverDue(limit = 10): Promise<number> {
  const db = getDb();
  const claimed = (await db.execute(sql`
    WITH due AS (
      SELECT d.id
      FROM decisions d
      JOIN proposals p ON p.id = d.proposal_id
      JOIN agents a ON a.id = p.agent_id
      WHERE d.delivered_at IS NULL
        AND d.next_delivery_at <= now()
        AND d.delivery_attempts < ${MAX_ATTEMPTS}
        AND d.decided_at > now() - make_interval(days => ${MAX_AGE_DAYS})
        AND a.callback_url IS NOT NULL
        AND a.revoked_at IS NULL
      ORDER BY d.next_delivery_at
      LIMIT ${limit}
      FOR UPDATE OF d SKIP LOCKED
    )
    UPDATE decisions d
    SET delivery_attempts = d.delivery_attempts + 1,
        next_delivery_at = now() + interval '2 minutes'
    FROM due, proposals p, agents a
    WHERE d.id = due.id AND p.id = d.proposal_id AND a.id = p.agent_id
    RETURNING d.id, d.proposal_id, a.id AS agent_id, a.callback_url, a.api_key_hash, d.delivery_attempts
  `)) as unknown as Claimed[];

  await Promise.all(claimed.map((c) => sendOne(c).catch((e) => console.error("webhook", c.id, e))));
  return claimed.length;
}

// Run a delivery sweep after the current response has been sent.
export function deliverSoon() {
  after(async () => {
    try {
      await deliverDue();
    } catch (e) {
      console.error("webhook sweep failed", e);
    }
  });
}

export function deliveryStatus(d: {
  deliveredAt: Date | null;
  deliveryAttempts: number;
  nextDeliveryAt: Date | null;
  lastDeliveryError: string | null;
}): "delivered" | "pending" | "retrying" | "failed" {
  if (d.deliveredAt) return "delivered";
  if (d.deliveryAttempts === 0) return "pending";
  if (d.nextDeliveryAt === null || d.deliveryAttempts >= MAX_ATTEMPTS) return "failed";
  return "retrying";
}
