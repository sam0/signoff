import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { proposalDetail } from "@/lib/queries";
import { decideErrorMessages } from "@/lib/decide";
import { expiryLabel, formatNumber, isExpired, timeAgo } from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { deliveryStatus } from "@/lib/webhooks";
import { METRIC_NAMES } from "@/db/schema";
import { Markdown } from "@/components/Markdown";
import { Preview } from "@/components/Preview";
import { ArrowLeft } from "@/components/Icons";
import { DecisionPanel } from "./DecisionPanel";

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

  const {
    proposal: p,
    agentName,
    agentCallbackUrl,
    decision,
    outcome,
    latestMetrics,
  } = data;
  const now = Date.now();
  const expired =
    p.status === "expired" ||
    (p.status === "pending" && isExpired(p.expiresAt, now));
  const canDecide = p.status === "pending" && !expired;
  const expiry = p.status === "pending" ? expiryLabel(p.expiresAt, now) : null;
  const target =
    p.predictionMetric && p.predictionValue !== null
      ? { metric: p.predictionMetric, value: p.predictionValue }
      : null;
  const actual =
    target && latestMetrics
      ? (latestMetrics[target.metric] as number | null)
      : null;

  return (
    <article className="detail">
      <Link href="/inbox" className="back">
        <ArrowLeft /> Back
      </Link>

      {error && decideErrorMessages[error] && (
        <p className="notice notice-error">{decideErrorMessages[error]}</p>
      )}

      <div className="card-meta" style={{ marginTop: 6 }}>
        <span className="chip chip-type">{typeLabel(p.actionType)}</span>
        <span className="chip">{agentName}</span>
        <span className="muted">{timeAgo(p.createdAt, now)}</span>
        {expiry && (
          <span className={expired ? "warn" : "muted"}>· {expiry}</span>
        )}
      </div>
      <h1 className="detail-title">{p.title}</h1>

      <div className="detail-grid">
        <div className="detail-main">
          {decision && (
            <section className={`decided decided-${decision.decision}`}>
              <strong>
                {decision.decision === "approved"
                  ? decision.editedBody
                    ? "✓ Edited and approved"
                    : "✓ Approved"
                  : "✕ Rejected"}
              </strong>{" "}
              by {decision.decidedBy}, {timeAgo(decision.decidedAt, now)}
              {decision.note && (
                <p className="decided-note">“{decision.note}”</p>
              )}
              <p className="delivery">
                {deliveryLine(decision, agentCallbackUrl ?? null, now)}
              </p>
            </section>
          )}
          {!decision && expired && (
            <section className="decided decided-expired">
              <strong>Expired</strong> before a decision. Nothing was approved.
            </section>
          )}

          {(outcome || latestMetrics) && (
            <section className="block">
              <h2>Result</h2>
              {outcome && (
                <p
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span
                    className={`chip ${outcome.status === "done" ? "chip-approved" : "chip-rejected"}`}
                  >
                    {outcome.status === "done" ? "Posted" : "Failed"}
                  </span>
                  <span className="muted">
                    {timeAgo(outcome.reportedAt, now)}
                  </span>
                  {outcome.resultUrl && (
                    <a
                      href={outcome.resultUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link"
                    >
                      View it ↗
                    </a>
                  )}
                  {outcome.note && (
                    <span className="muted">· {outcome.note}</span>
                  )}
                </p>
              )}
              {target && actual !== null && (
                <PredictionVsActual
                  metric={target.metric}
                  target={target.value}
                  actual={actual}
                />
              )}
              {latestMetrics && (
                <>
                  <dl className="metrics">
                    {METRIC_NAMES.filter((k) => latestMetrics[k] !== null).map(
                      (k) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{formatNumber(latestMetrics[k] as number)}</dd>
                        </div>
                      ),
                    )}
                    {latestMetrics.avgWatchSeconds !== null && (
                      <div>
                        <dt>avg watch</dt>
                        <dd>{latestMetrics.avgWatchSeconds.toFixed(1)}s</dd>
                      </div>
                    )}
                  </dl>
                  <p className="muted small">
                    As of {timeAgo(latestMetrics.recordedAt, now)}
                  </p>
                </>
              )}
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

          <section className="block block-why">
            <h2>Why now</h2>
            <Markdown>{p.whyNow}</Markdown>
          </section>

          <section className="block">
            <h2>Evidence</h2>
            <Markdown>{p.evidence}</Markdown>
          </section>

          <details className="payload">
            <summary>Technical details (payload)</summary>
            <pre>{JSON.stringify(p.payloadJson, null, 2)}</pre>
          </details>
        </div>
        <aside className="detail-side">
          <section className="block">
            <h2>Prediction</h2>
            {target && (
              <div className="target-tile">
                <span className="num">{formatNumber(target.value)}</span>
                <span className="muted">{target.metric}</span>
              </div>
            )}
            <p style={{ marginTop: target ? 0 : 8 }}>{p.predictionText}</p>
          </section>

          {p.signalTags.length > 0 && (
            <div className="tags">
              {p.signalTags.map((t) => (
                <span key={t} className="chip chip-tag">
                  #{t}
                </span>
              ))}
            </div>
          )}

          {canDecide && (
            <div className="decide-card">
              <h2 className="decide-title">Your call</h2>
              <DecisionPanel id={p.id} body={p.body} />
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}

function deliveryLine(
  d: Parameters<typeof deliveryStatus>[0] & { decidedAt: Date },
  callbackUrl: string | null,
  now: number,
): string {
  const status = deliveryStatus(d);
  if (status === "delivered")
    return `Sent to the agent ${timeAgo(d.deliveredAt!, now)}.`;
  if (!callbackUrl)
    return "The agent picks this up on its next check (every 15 minutes or so).";
  if (status === "pending") return "Sending to the agent…";
  if (status === "retrying")
    return `Couldn't reach the agent (${d.lastDeliveryError}). Retrying; it also checks on its own.`;
  return `Gave up sending to the agent (${d.lastDeliveryError}). It still checks on its own.`;
}

function PredictionVsActual({
  metric,
  target,
  actual,
}: {
  metric: string;
  target: number;
  actual: number;
}) {
  const hit = actual >= target;
  const scale = Math.max(actual, target) * 1.1 || 1;
  const pct = target > 0 ? Math.round((actual / target) * 100) : null;
  return (
    <div
      className="pva"
      role="img"
      aria-label={`${formatNumber(actual)} ${metric} against a prediction of ${formatNumber(target)}`}
    >
      <div className="pva-line">
        <span className={`num pva-actual ${hit ? "hit" : "miss"}`}>
          {formatNumber(actual)}
        </span>{" "}
        {metric} vs <b>{formatNumber(target)}</b> predicted
        {pct !== null && <span className="muted"> · {pct}%</span>}{" "}
        <span className={`chip ${hit ? "chip-approved" : "chip-expired"}`}>
          {hit ? "Hit" : "Below so far"}
        </span>
      </div>
      <div className="pva-track">
        <div
          className="pva-fill"
          style={{ width: `${(actual / scale) * 100}%` }}
        />
        <div
          className="pva-target"
          style={{ left: `${(target / scale) * 100}%` }}
          title={`Prediction: ${formatNumber(target)}`}
        />
      </div>
    </div>
  );
}
