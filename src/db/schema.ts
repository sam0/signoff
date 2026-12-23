import {
  boolean,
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
  "reach",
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
  // Last time this agent called the API, so the app can say when it checked in.
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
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
    // Set when you park an idea in the backlog to decide later. Still pending.
    savedAt: timestamp("saved_at", { withTimezone: true }),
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
    // Webhook delivery to the agent's callback_url. Polling is the fallback.
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    deliveryAttempts: integer("delivery_attempts").notNull().default(0),
    nextDeliveryAt: timestamp("next_delivery_at", { withTimezone: true }).defaultNow(),
    lastDeliveryError: text("last_delivery_error"),
  },
  (t) => [
    index("decisions_proposal_idx").on(t.proposalId),
    index("decisions_undelivered_idx").on(t.nextDeliveryAt).where(sql`delivered_at IS NULL`),
  ],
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
    // Why it failed, or anything else worth knowing about the run.
    note: text("note"),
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
    reach: integer("reach"),
    likes: integer("likes"),
    comments: integer("comments"),
    shares: integer("shares"),
    saves: integer("saves"),
    follows: integer("follows"),
    // Average seconds watched per view (reels). Not a prediction target.
    avgWatchSeconds: real("avg_watch_seconds"),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("metrics_proposal_idx").on(t.proposalId, t.recordedAt)],
);

// A pulse is the agent's daily "what's happening and why it matters" note.
// A readout is its weekly "what worked, what didn't, what we try next".
export const signalKind = pgEnum("signal_kind", ["pulse", "readout"]);

export const signals = pgTable(
  "signals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id),
    kind: signalKind("kind").notNull().default("pulse"),
    title: text("title"),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("signals_agent_created_idx").on(t.agentId, t.createdAt)],
);

// Account-level numbers the agent reports, e.g. follower count once a day.
export const accountStats = pgTable(
  "account_stats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id),
    followers: integer("followers").notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_stats_agent_recorded_idx").on(t.agentId, t.recordedAt)],
);

// What you're aiming for. Every change is a new row; the newest one is current.
export const GOAL_METRICS = ["followers", "monthly_views"] as const;
export const goalMetric = pgEnum("goal_metric", GOAL_METRICS);

export const goals = pgTable("goals", {
  id: uuid("id").primaryKey().defaultRandom(),
  metric: goalMetric("metric").notNull().default("followers"),
  target: integer("target").notNull(),
  byDate: timestamp("by_date", { withTimezone: true }),
  // In your words: what the channel is, who it's for, what to try or avoid.
  focus: text("focus"),
  setBy: text("set_by").notNull(),
  createdAt: createdAt(),
});

// The Ask thread. "you" is the human, "signoff" is an instant answer computed
// from the numbers, "agent" is a reply the agent sent through the API.
export const messageAuthor = pgEnum("message_author", ["you", "signoff", "agent"]);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    author: messageAuthor("author").notNull(),
    body: text("body").notNull(),
    // Set when this message is waiting for the agent. Cleared by answeredAt.
    forAgent: boolean("for_agent").notNull().default(false),
    // When the agent first read it, so the app can say "picked up", not guess.
    seenAt: timestamp("seen_at", { withTimezone: true }),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    replyTo: uuid("reply_to"),
    agentId: uuid("agent_id").references(() => agents.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("messages_created_idx").on(t.createdAt),
    index("messages_open_idx").on(t.createdAt).where(sql`for_agent AND answered_at IS NULL`),
  ],
);

export type Goal = typeof goals.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type Signal = typeof signals.$inferSelect;
export type Proposal = typeof proposals.$inferSelect;
export type Decision = typeof decisions.$inferSelect;
export type Outcome = typeof outcomes.$inferSelect;
export type MetricSnapshot = typeof metrics.$inferSelect;
