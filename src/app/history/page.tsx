import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale, history, type HistoryFilter } from "@/lib/queries";
import { formatNumber, timeAgo } from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { IMPORTED_BY } from "@/lib/proposals";

export const dynamic = "force-dynamic";

const FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "expired", label: "Expired" },
];

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; f?: string }>;
}) {
  await requireSession();
  await expireStale();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const filter = (FILTERS.find((f) => f.key === sp.f)?.key ??
    "all") as HistoryFilter;
  const rows = await history(q, filter);
  const now = Date.now();
  const href = (f: HistoryFilter) =>
    `/history?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== "all" ? { f } : {}) })}`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>History</h1>
          <p className="lede">Every decision, and what happened after.</p>
        </div>
      </div>

      <div className="toolbar">
        <form className="search" role="search">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search titles, captions, notes"
            aria-label="Search history"
          />
          {filter !== "all" && <input type="hidden" name="f" value={filter} />}
        </form>
        <nav className="filters" aria-label="Filter">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href(f.key)}
              className={f.key === filter ? "on" : ""}
            >
              {f.label}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          <strong>{q ? "No matches" : "Nothing here yet"}</strong>
          {q ? "Try a different word." : "Decided proposals show up here."}
        </div>
      ) : (
        <ul className="card list">
          {rows.map((r) => {
            const actual = r.actual === null ? null : Number(r.actual);
            const target =
              r.prediction_value === null ? null : Number(r.prediction_value);
            const when = r.decided_at
              ? new Date(r.decided_at)
              : new Date(r.created_at);
            const imported = r.decided_by === IMPORTED_BY;
            return (
              <li key={r.id}>
                <Link href={`/proposals/${r.id}`} className="row">
                  <div className="row-main">
                    <div className="row-title">{r.title}</div>
                    <div className="row-sub">
                      <span>{typeLabel(r.action_type)}</span>
                      <span>· {timeAgo(when, now)}</span>
                      {r.outcome === "done" && actual === null && (
                        <span>
                          ·{" "}
                          {r.views !== null
                            ? `${formatNumber(Number(r.views))} views`
                            : "posted"}
                        </span>
                      )}
                      {actual !== null && target !== null && (
                        <span className={actual >= target ? "hit" : "miss"}>
                          · {formatNumber(actual)} / {formatNumber(target)}{" "}
                          {r.prediction_metric}
                        </span>
                      )}
                      {r.outcome === "failed" && (
                        <span className="miss">· failed</span>
                      )}
                      {r.note && (
                        <span title={r.note}>
                          · “
                          {r.note.length > 40
                            ? `${r.note.slice(0, 39)}…`
                            : r.note}
                          ”
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="row-side">
                    <span
                      className={`chip chip-${imported ? "imported" : r.status}`}
                    >
                      {imported
                        ? "Imported"
                        : r.status === "approved"
                          ? r.edited
                            ? "Edited"
                            : "Approved"
                          : r.status === "rejected"
                            ? "Rejected"
                            : "Expired"}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
