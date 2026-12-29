import { useEffect, useState } from "react";
import { PENDING_TOPIC_KEY } from "./Guest.jsx";
import Icon from "./Icon.jsx";
import Progress from "./Progress.jsx";
import ReportTable from "./ReportTable.jsx";
import { EmptyState } from "./History.jsx";
import { scoreTextClass } from "../lib/format.js";

const EXAMPLES = [
  "Impact of generative AI on software development",
  "Solid-state battery commercialization timelines",
  "How the EU AI Act affects clinical diagnostics",
];

export default function Dashboard({ running, step, topic, error, rejected, onSubmit, onCancel, history, historyError, onOpen, onDelete, onSeeAll, limitHint }) {
  // Pre-fill the topic a visitor typed before logging in.
  const [draft, setDraft] = useState(() => sessionStorage.getItem(PENDING_TOPIC_KEY) || "");
  useEffect(() => sessionStorage.removeItem(PENDING_TOPIC_KEY), []);

  function submit(e) {
    e.preventDefault();
    if (!running && draft.trim().length >= 3) onSubmit(draft.trim());
  }

  const items = history || [];
  const scored = items.filter((r) => r.score !== null);
  const avg = scored.length ? scored.reduce((sum, r) => sum + r.score, 0) / scored.length : null;
  const sourceTotal = items.reduce((sum, r) => sum + r.source_count, 0);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-section px-gutter-md py-gutter-lg sm:px-gutter-xl sm:py-gutter-xl">
      <section aria-labelledby="hero-heading" className="flex flex-col gap-gutter-lg pt-gutter-sm">
        <div className="flex max-w-2xl flex-col gap-gutter-sm">
          <h1 id="hero-heading" className="font-display text-display-lg-mobile text-balance text-on-surface lg:text-display-lg">
            Turn topics into well-grounded research.
          </h1>
          <p className="font-body text-body-lg text-pretty text-on-surface-variant">
            Enter a topic to find web sources, read the best three, write a structured briefing, and have an independent critic check it against those sources.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="flex flex-col items-stretch gap-2 rounded-md border border-outline-variant bg-surface-container-lowest p-2 transition-colors duration-100 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary sm:flex-row sm:items-center"
        >
          <label htmlFor="topic" className="sr-only">
            Research topic
          </label>
          <div className="flex flex-1 items-center gap-2.5 px-2.5">
            <Icon name="search" size={20} className="shrink-0 text-primary" />
            <input
              id="topic"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              minLength={3}
              maxLength={200}
              disabled={running}
              placeholder="What would you like to research today?"
              className="w-full border-0 bg-transparent p-2 font-body text-body-lg text-on-surface placeholder:text-on-surface-variant focus:outline-none disabled:opacity-60"
            />
          </div>
          {running ? (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex shrink-0 items-center justify-center gap-gutter-sm rounded border border-outline-variant bg-surface-container px-gutter-lg py-3 font-label text-label-lg text-on-surface hover:bg-surface-container-high"
            >
              Cancel
            </button>
          ) : (
            <button
              type="submit"
              disabled={draft.trim().length < 3}
              className="inline-flex shrink-0 items-center justify-center gap-gutter-sm rounded bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary transition-opacity duration-100 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="auto_awesome" />
              Generate Report
            </button>
          )}
        </form>

        {!running && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 font-label text-label-md text-on-surface-variant">Try a topic:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setDraft(ex)}
                className="rounded border border-outline-variant bg-surface-container px-3 py-1.5 text-left font-body text-body-sm text-on-surface transition-colors duration-100 hover:border-primary"
              >
                {ex}
              </button>
            ))}
          </div>
        )}
        {limitHint && <p className="font-mono text-mono-sm text-on-surface-variant">{limitHint}</p>}

        {rejected && error && (
          <div role="alert" className="flex items-start gap-3 rounded-md border border-warning/40 bg-warning-container p-gutter-md">
            <Icon name="warning" size={20} className="mt-0.5 text-warning" />
            <div className="flex flex-col gap-1">
              <span className="font-title text-title-md text-on-warning-container">Topic not accepted</span>
              <span className="font-body text-body-md text-on-warning-container">{error}</span>
            </div>
          </div>
        )}
        {!rejected && error && (
          <div role="alert" className="flex items-start gap-3 rounded-md border border-error/40 bg-error-container p-gutter-md">
            <Icon name="error" size={20} className="mt-0.5 text-error" />
            <div className="flex flex-col gap-1">
              <span className="font-title text-title-md text-on-error-container">Research failed</span>
              <span className="font-body text-body-md text-on-error-container">{error}</span>
            </div>
          </div>
        )}
      </section>

      {running ? (
        <Progress step={step} topic={topic} />
      ) : (
        <>
          <section aria-label="Research activity" className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
            <Stat label="Reports Generated" value={items.length} note={history ? "in your history" : "loading…"} />
            <Stat label="Sources Analyzed" value={sourceTotal} note={items.length ? `${(sourceTotal / items.length).toFixed(1)} per report avg` : "no reports yet"} />
            <Stat
              label="Average Critic Score"
              value={avg === null ? "—" : avg.toFixed(1)}
              suffix={avg === null ? "" : "/10"}
              valueClass={scoreTextClass(avg)}
              note={scored.length ? `across ${scored.length} scored ${scored.length === 1 ? "report" : "reports"}` : "no scored reports"}
            />
          </section>

          <section aria-labelledby="recent-heading" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <h2 id="recent-heading" className="font-headline text-headline-md text-on-surface">
                  Recent Research
                </h2>
                <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded-sm bg-surface-container px-1.5 font-mono text-mono-sm tabular-nums text-on-surface-variant">
                  {items.length}
                </span>
              </div>
              {items.length > 5 && (
                <button type="button" onClick={onSeeAll} className="font-label text-label-md text-primary hover:underline">
                  See all
                </button>
              )}
            </div>
            {historyError && (
              <div role="alert" className="rounded-base bg-error-container px-3 py-2 font-body text-body-sm text-on-error-container">
                {historyError}
              </div>
            )}
            {history && items.length === 0 ? (
              <EmptyState title="No research reports yet" text="Submit a research topic above to get your first briefing and critic score." />
            ) : history ? (
              <ReportTable items={items.slice(0, 5)} onOpen={onOpen} onDelete={onDelete} />
            ) : null}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, suffix = "", note, valueClass = "text-on-surface" }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <span className="font-label text-label-md text-on-surface-variant">{label}</span>
      <span className={`font-headline text-headline-lg tabular-nums ${valueClass}`}>
        {value}
        {suffix && <span className="font-body text-body-md text-on-surface-variant">{suffix}</span>}
      </span>
      <span className="font-mono text-mono-sm text-on-surface-variant">{note}</span>
    </div>
  );
}
