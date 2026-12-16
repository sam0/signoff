import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { proposalDetail } from "@/lib/queries";
import { decideErrorMessages } from "@/lib/decide";
import { expiryLabel, formatNumber, isExpired, timeAgo } from "@/lib/format";
import { Markdown } from "@/components/Markdown";
import { Preview } from "@/components/Preview";
import { DecisionPanel } from "./DecisionPanel";
import { deliveryStatus } from "@/lib/webhooks";
import { METRIC_NAMES } from "@/db/schema";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSession();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const data = await proposalDetail(id);
  if (!data) notFound();

  const { proposal: p, agentName, agentCallbackUrl, decision, outcome, latestMetrics } = data;
  const now = Date.now();
  const expired = p.status === "expired" || (p.status === "pending" && isExpired(p.expiresAt, now));
  const canDecide = p.status === "pending" && !expired;
  const expiry = p.status === "pending" ? expiryLabel(p.expiresAt, now) : null;

  return (
    <article className="detail">
      <Link href="/inbox" className="back">
        ← Inbox
      </Link>

      {error && decideErrorMessages[error] && (
        <p className="notice notice-error">{decideErrorMessages[error]}</p>
      )}

      <div className="card-meta">
        <span className="tag">{agentName}</span>
        <span className="tag">{p.actionType}</span>
        <span className="muted">{timeAgo(p.createdAt, now)}</span>
        {expiry && <span className={expired ? "warn" : "muted"}>{expiry}</span>}
      </div>
      <h1 className="detail-title">{p.title}</h1>

      {decision && (
        <section className={`decided decided-${decision.decision}`}>
          <strong>
            {decision.decision === "approved"
              ? decision.editedBody
                ? "Edited and approved"
                : "Approved"
              : "Rejected"}
          </strong>{" "}
          by {decision.decidedBy}, {timeAgo(decision.decidedAt, now)}
          {decision.note && <p className="decided-note">{decision.note}</p>}
          <p className="delivery">{deliveryLine(decision, agentCallbackUrl ?? null, now)}</p>
        </section>
      )}

      {(outcome || latestMetrics) && (
        <section className="block result">
          <h2>Result</h2>
          {outcome && (
            <p>
              <span className={`tag tag-${outcome.status === "done" ? "approved" : "rejected"}`}>
                {outcome.status === "done" ? "posted" : "failed"}
              </span>{" "}
              {timeAgo(outcome.reportedAt, now)}
              {outcome.resultUrl && (
                <>
                  {" · "}
                  <a href={outcome.resultUrl} target="_blank" rel="noopener noreferrer">
                    View it
                  </a>
                </>
              )}
              {outcome.note && <span className="muted"> · {outcome.note}</span>}
            </p>
          )}
          {p.predictionMetric && p.predictionValue !== null && latestMetrics?.[p.predictionMetric] != null && (
            <PredictionVsActual
              metric={p.predictionMetric}
              target={p.predictionValue}
              actual={latestMetrics[p.predictionMetric] as number}
            />
          )}
          {latestMetrics && (
            <>
              <dl className="metrics">
                {METRIC_NAMES.filter((k) => latestMetrics[k] !== null).map((k) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{formatNumber(latestMetrics[k] as number)}</dd>
                  </div>
                ))}
              </dl>
              <p className="muted small">As of {timeAgo(latestMetrics.recordedAt, now)}</p>
            </>
          )}
        </section>
      )}
      {!decision && expired && (
        <section className="decided decided-expired">
          <strong>Expired</strong> before a decision. Nothing was approved.
        </section>
      )}

      {p.previewUrl && <Preview url={p.previewUrl} />}

      <section className="block">
        <h2>{decision?.editedBody ? "What (as approved)" : "What"}</h2>
        <Markdown>{decision?.editedBody ?? p.body}</Markdown>
        {decision?.editedBody && (
          <details className="original">
            <summary>Original from the agent</summary>
            <Markdown>{p.body}</Markdown>
          </details>
        )}
      </section>

      <section className="block">
        <h2>Why now</h2>
        <Markdown>{p.whyNow}</Markdown>
      </section>

      <section className="block">
        <h2>Evidence</h2>
        <Markdown>{p.evidence}</Markdown>
      </section>

      <section className="block">
        <h2>Prediction</h2>
        <p>{p.predictionText}</p>
        {p.predictionMetric && p.predictionValue !== null && (
          <p className="target">
            Target: <strong>{formatNumber(p.predictionValue)}</strong> {p.predictionMetric}
          </p>
        )}
      </section>

      {p.signalTags.length > 0 && (
        <div className="tags">
          {p.signalTags.map((t) => (
            <span key={t} className="tag tag-signal">
              {t}
            </span>
          ))}
        </div>
      )}

      <details className="payload">
        <summary>Payload</summary>
        <pre>{JSON.stringify(p.payloadJson, null, 2)}</pre>
      </details>

      {canDecide && <DecisionPanel id={p.id} body={p.body} />}
    </article>
  );
}

function deliveryLine(
  d: Parameters<typeof deliveryStatus>[0] & { decidedAt: Date },
  callbackUrl: string | null,
  now: number,
): string {
  const status = deliveryStatus(d);
  if (status === "delivered") return `Sent to the agent ${timeAgo(d.deliveredAt!, now)}.`;
  if (!callbackUrl) return "No webhook set for this agent. It picks up decisions by polling.";
  if (status === "pending") return "Sending to the agent…";
  if (status === "retrying")
    return `Couldn't reach the agent (${d.lastDeliveryError}). Retrying; it can also poll.`;
  return `Gave up sending to the agent (${d.lastDeliveryError}). It can still poll.`;
}

function PredictionVsActual({ metric, target, actual }: { metric: string; target: number; actual: number }) {
  const pct = target > 0 ? Math.round((actual / target) * 100) : null;
  const hit = actual >= target;
  return (
    <p className={`pva ${hit ? "pva-hit" : "pva-miss"}`}>
      <strong>{formatNumber(actual)}</strong> {metric} vs <strong>{formatNumber(target)}</strong>{" "}
      predicted{pct !== null && <> · {pct}%</>} · {hit ? "hit" : "below so far"}
    </p>
  );
}
