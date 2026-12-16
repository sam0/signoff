import { z } from "zod";
import {
  METRIC_NAMES,
  type Decision,
  type MetricSnapshot,
  type Outcome,
  type Proposal,
} from "@/db/schema";

const slug = /^[a-z0-9][a-z0-9_.-]*$/;

const httpUrl = z
  .url({ protocol: /^https?$/ })
  .max(2048);

export const createProposalSchema = z
  .object({
    // Optional. The API key already identifies the agent; if sent, it must match.
    agent: z.string().min(1).max(64).optional(),
    title: z.string().trim().min(1).max(200),
    body: z.string().min(1).max(20_000),
    preview_url: httpUrl.optional(),
    action_type: z
      .string()
      .min(1)
      .max(64)
      .regex(slug, "Use lowercase letters, digits, _ . or -, e.g. instagram_reel"),
    payload: z.record(z.string(), z.unknown()).optional().default({}),
    why_now: z.string().trim().min(1).max(5_000),
    evidence: z.string().trim().min(1).max(5_000),
    prediction: z
      .object({
        text: z.string().trim().min(1).max(2_000),
        metric: z.enum(METRIC_NAMES).optional(),
        value: z.number().finite().nonnegative().optional(),
      })
      .refine((p) => (p.metric === undefined) === (p.value === undefined), {
        message: "prediction.metric and prediction.value go together: send both or neither.",
      }),
    signal_tags: z
      .array(z.string().min(1).max(48).regex(slug, "Tags are lowercase slugs, e.g. match_tonight"))
      .max(20)
      .optional()
      .default([]),
    expires_at: z.iso
      .datetime({ offset: true })
      .optional()
      .refine((v) => v === undefined || new Date(v).getTime() > Date.now(), {
        message: "expires_at must be in the future.",
      }),
  })
  .strict();

export type CreateProposalInput = z.infer<typeof createProposalSchema>;

export const outcomeSchema = z
  .object({
    status: z.enum(["done", "failed"]),
    result_url: httpUrl.optional(),
    note: z.string().trim().min(1).max(5_000).optional(),
  })
  .strict();

const count = z.number().int().nonnegative().max(2_000_000_000);

// Metrics are running totals as of recorded_at, not deltas. Send a new
// snapshot whenever you check; Signoff keeps every one.
export const metricsSchema = z
  .object({
    views: count.optional(),
    reach: count.optional(),
    likes: count.optional(),
    comments: count.optional(),
    shares: count.optional(),
    saves: count.optional(),
    follows: count.optional(),
    avg_watch_seconds: z.number().finite().nonnegative().max(36_000).optional(),
    recorded_at: z.iso
      .datetime({ offset: true })
      .optional()
      .refine((v) => v === undefined || new Date(v).getTime() <= Date.now() + 5 * 60_000, {
        message: "recorded_at can't be in the future.",
      }),
  })
  .strict()
  .refine((m) => METRIC_NAMES.some((k) => m[k] !== undefined), {
    message: `Send at least one of: ${METRIC_NAMES.join(", ")}.`,
  });

export type FullProposal = {
  proposal: Proposal;
  agentName: string;
  agentCallbackUrl?: string | null;
  decision: Decision | null;
  outcome: Outcome | null;
  latestMetrics: MetricSnapshot | null;
};

function metricsToApi(m: MetricSnapshot) {
  return {
    views: m.views,
    reach: m.reach,
    likes: m.likes,
    comments: m.comments,
    shares: m.shares,
    saves: m.saves,
    follows: m.follows,
    avg_watch_seconds: m.avgWatchSeconds,
    recorded_at: m.recordedAt.toISOString(),
  };
}

// Shape returned by the API and sent in webhooks. snake_case to match what
// agents send.
export function proposalToApi({ proposal: p, agentName, decision, outcome, latestMetrics }: FullProposal) {
  return {
    id: p.id,
    agent: agentName,
    status: p.status,
    title: p.title,
    body: p.body,
    preview_url: p.previewUrl,
    action_type: p.actionType,
    payload: p.payloadJson,
    why_now: p.whyNow,
    evidence: p.evidence,
    prediction: {
      text: p.predictionText,
      metric: p.predictionMetric,
      value: p.predictionValue,
    },
    signal_tags: p.signalTags,
    created_at: p.createdAt.toISOString(),
    expires_at: p.expiresAt?.toISOString() ?? null,
    decision: decision
      ? {
          decision: decision.decision,
          decided_by: decision.decidedBy,
          note: decision.note,
          // What the agent should actually publish: the edit if there was one.
          final_body: decision.editedBody ?? p.body,
          edited: decision.editedBody !== null,
          decided_at: decision.decidedAt.toISOString(),
        }
      : null,
    outcome: outcome
      ? {
          status: outcome.status,
          result_url: outcome.resultUrl,
          note: outcome.note,
          reported_at: outcome.reportedAt.toISOString(),
        }
      : null,
    latest_metrics: latestMetrics ? metricsToApi(latestMetrics) : null,
  };
}

export const signalSchema = z
  .object({
    kind: z.enum(["pulse", "readout"]).optional().default("pulse"),
    title: z.string().trim().min(1).max(200).optional(),
    body: z.string().trim().min(1).max(20_000),
  })
  .strict();

export const accountStatsSchema = z
  .object({
    followers: count,
    recorded_at: z.iso
      .datetime({ offset: true })
      .optional()
      .refine((v) => v === undefined || new Date(v).getTime() <= Date.now() + 5 * 60_000, {
        message: "recorded_at can't be in the future.",
      }),
  })
  .strict();

// POST /api/import: posts that went out before the agent used Signoff.
const pastDate = z.iso.datetime({ offset: true }).refine((v) => new Date(v).getTime() <= Date.now() + 5 * 60_000, {
  message: "Can't be in the future.",
});

export const importPostSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    posted_at: pastDate,
    result_url: httpUrl.optional(),
    action_type: z.string().regex(slug).max(64).default("instagram_reel"),
    body: z.string().max(20_000).optional(),
    format: z.string().regex(slug).max(64).optional(),
    signal_tags: z.array(z.string().regex(slug).max(64)).max(20).default([]),
    prediction_metric: z.enum(METRIC_NAMES).optional(),
    prediction_value: z.number().finite().nonnegative().optional(),
    metrics: metricsSchema.optional(),
  })
  .strict();

export const importSchema = z
  .object({ posts: z.array(importPostSchema).min(1).max(200) })
  .strict();

export const IMPORTED_BY = "import";
