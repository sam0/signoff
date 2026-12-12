import { z } from "zod";
import { METRIC_NAMES, type Decision, type Proposal } from "@/db/schema";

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

// Shape returned by the API. snake_case to match what agents send.
export function proposalToApi(p: Proposal, agentName: string, decision: Decision | null) {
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
  };
}
