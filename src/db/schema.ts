import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const proposalStatus = pgEnum("proposal_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);

export const decisionKind = pgEnum("decision_kind", ["approved", "rejected"]);

export const outcomeStatus = pgEnum("outcome_status", ["done", "failed"]);

// The metrics an agent can report, and so the metrics a prediction can target.
export const METRIC_NAMES = [
  "views",
  "likes",
  "comments",
  "shares",
  "saves",
  "follows",
] as const;
export const metricName = pgEnum("metric_name", METRIC_NAMES);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const agents = pgTable("agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  // SHA-256 of the API key. The key itself is shown once and never stored.
  apiKeyHash: text("api_key_hash").notNull().unique(),
  callbackUrl: text("callback_url"),
  createdAt: createdAt(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const proposals = pgTable(
  "proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id),
    title: text("title").notNull(),
    body: text("body").notNull(),
    previewUrl: text("preview_url"),
    actionType: text("action_type").notNull(),
    payloadJson: jsonb("payload_json").notNull().default({}),
    whyNow: text("why_now").notNull(),
    evidence: text("evidence").notNull(),
    predictionText: text("prediction_text").notNull(),
    predictionValue: real("prediction_value"),
    predictionMetric: metricName("prediction_metric"),
    signalTags: text("signal_tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: proposalStatus("status").notNull().default("pending"),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [
    index("proposals_status_created_idx").on(t.status, t.createdAt),
    index("proposals_agent_idx").on(t.agentId),
  ],
);

export const decisions = pgTable(
  "decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposals.id),
    decision: decisionKind("decision").notNull(),
    decidedBy: text("decided_by").notNull(),
    note: text("note"),
    // Set when the human edited the body before approving.
    editedBody: text("edited_body"),
    decidedAt: timestamp("decided_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("decisions_proposal_idx").on(t.proposalId)],
);

export const outcomes = pgTable(
  "outcomes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposals.id),
    status: outcomeStatus("status").notNull(),
    resultUrl: text("result_url"),
    reportedAt: timestamp("reported_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("outcomes_proposal_idx").on(t.proposalId)],
);

export const metrics = pgTable(
  "metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => proposals.id),
    views: integer("views"),
    likes: integer("likes"),
    comments: integer("comments"),
    shares: integer("shares"),
    saves: integer("saves"),
    follows: integer("follows"),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("metrics_proposal_idx").on(t.proposalId, t.recordedAt)],
);

export const signals = pgTable(
  "signals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("signals_agent_created_idx").on(t.agentId, t.createdAt)],
);

export type Agent = typeof agents.$inferSelect;
export type Proposal = typeof proposals.$inferSelect;
export type Decision = typeof decisions.$inferSelect;
