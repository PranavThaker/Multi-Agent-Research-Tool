import { useState } from "react";
import ReportTable from "./ReportTable.jsx";
import Icon from "./Icon.jsx";

const selectClass =
  "rounded-base border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

export function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center">
      <Icon name="inventory_2" size={32} className="text-on-surface-variant" />
      <h3 className="font-headline text-headline-sm text-on-surface">{title}</h3>
      <p className="max-w-md font-body text-body-md text-on-surface-variant">{text}</p>
      {action}
    </div>
  );
}

// Full history page with search + score filter.
export default function History({ items, loading, error, onOpen, onDelete, onNew }) {
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("all");

  const shown = (items || []).filter((r) => {
    if (term.trim() && !r.topic.toLowerCase().includes(term.trim().toLowerCase())) return false;
    if (filter === "high") return r.score !== null && r.score >= 8;
    if (filter === "review") return r.score !== null && r.score < 7;
    return true;
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-gutter-lg px-gutter-md py-gutter-lg sm:px-gutter-xl sm:py-gutter-xl">
      <div className="flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-center">
        <div className="flex items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">Research History</h1>
          <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded-sm bg-surface-container px-1.5 font-mono text-mono-sm tabular-nums text-on-surface-variant">
            {shown.length}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Icon name="search" size={16} className="pointer-events-none absolute left-2.5 text-on-surface-variant" />
            <input
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search history..."
              aria-label="Search research history"
              className="w-48 rounded-base border border-outline-variant bg-surface-container-lowest py-1.5 pr-3 pl-8 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-56"
            />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by critic score" className={selectClass}>
            <option value="all">All scores</option>
            <option value="high">Score 8+</option>
            <option value="review">Needs review (&lt;7)</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-base bg-error-container px-3 py-2 font-body text-body-sm text-on-error-container">
          {error}
        </div>
      )}

      {loading && !items ? (
        <p className="font-body text-body-md text-on-surface-variant">Loading your reports…</p>
      ) : !items?.length ? (
        <EmptyState
          title="No research reports yet"
          text="Submit a research topic to search the web, read three sources, write a briefing and see its critic score."
          action={
            <button type="button" onClick={onNew} className="mt-1 rounded bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:opacity-90">
              Start researching
            </button>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState title="No matching reports" text="Try a different search or score filter." />
      ) : (
        <ReportTable items={shown} onOpen={onOpen} onDelete={onDelete} />
      )}
    </div>
  );
}
