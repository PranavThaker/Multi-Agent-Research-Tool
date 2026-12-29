import { useState } from "react";
import Icon from "./Icon.jsx";
import Markdown from "./Markdown.jsx";
import InsightsPanel from "./InsightsPanel.jsx";
import { downloadPdf, saveBlob } from "../api.js";
import { formatDateTime, reportCode, scoreVerdict, scoreTextClass, slugify } from "../lib/format.js";
import { parseCritique } from "../lib/critique.js";

const ghost =
  "inline-flex items-center gap-1.5 rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-label text-label-md text-on-surface transition-colors duration-100 hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50";

export default function ReportView({ report, onBack }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const { topic, report: body, feedback, score, initial_score: initialScore, sources = [], id, created_at: createdAt } = report;
  const critique = parseCritique(feedback);
  const hasScore = typeof score === "number";
  const verdict = hasScore ? scoreVerdict(score) : null;
  const arc = 125.66 * (1 - Math.max(0, Math.min(10, score ?? 0)) / 10);

  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy to the clipboard.");
    }
  }

  async function pdf() {
    setBusy(true);
    setError("");
    try {
      await downloadPdf(id, topic);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-gutter-lg px-gutter-md py-gutter-lg sm:px-gutter-xl xl:flex-row xl:items-start">
      <main className="flex min-w-0 max-w-3xl flex-1 flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-md border-b border-outline-variant pb-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant transition-colors duration-100 hover:text-primary">
              <Icon name="arrow_back" size={16} />
              Back
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={copy} className={ghost}>
                <Icon name={copied ? "check" : "content_copy"} size={16} />
                {copied ? "Copied" : "Copy Report"}
              </button>
              <button type="button" onClick={() => saveBlob(new Blob([body], { type: "text/markdown" }), `${slugify(topic)}.md`)} className={ghost}>
                <Icon name="download" size={16} />
                Markdown
              </button>
              {id && (
                <button
                  type="button"
                  onClick={pdf}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 font-label text-label-md text-on-primary transition-opacity duration-100 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Icon name="picture_as_pdf" size={16} />
                  {busy ? "Preparing…" : "Export PDF"}
                </button>
              )}
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-base bg-error-container px-3 py-2 font-body text-body-sm text-on-error-container">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm tabular-nums text-on-surface-variant">
              <span>{report.sample ? "SAMPLE REPORT" : reportCode(id)}</span>
              {createdAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(createdAt)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {sources.length} {sources.length === 1 ? "source" : "sources"} analyzed
              </span>
            </div>
            <h1 className="font-display text-display-md-mobile text-balance text-on-surface lg:text-display-md">{topic}</h1>
          </div>
        </header>

        {hasScore && (
          <section aria-label="Critic score" className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <div className="flex items-center gap-gutter-md">
              <div className="relative flex h-14 w-24 shrink-0 items-end justify-center">
                <svg viewBox="0 0 100 56" className="h-full w-full overflow-visible" aria-hidden="true">
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" strokeWidth="8" strokeLinecap="round" className="stroke-surface-container" />
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray="125.66" strokeDashoffset={arc} className="stroke-primary" />
                </svg>
                <span className={`absolute bottom-0 font-headline text-headline-lg leading-none tabular-nums ${scoreTextClass(score)}`}>{score}</span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-title text-title-md text-on-surface">Critic Score: {score}/10</h2>
                  <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 font-label text-label-sm ${verdict.className}`}>
                    <Icon name={verdict.icon} size={13} />
                    {verdict.label}
                  </span>
                </div>
                {critique.verdict && <p className="font-body text-body-sm text-pretty text-on-surface-variant">{critique.verdict}</p>}
              </div>
            </div>
            {typeof initialScore === "number" && (
              <p className="border-t border-outline-variant pt-gutter-md font-mono text-mono-sm text-on-surface-variant">
                Revised once after review: score went from {initialScore}/10 to {score}/10.
              </p>
            )}
          </section>
        )}

        <article className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg sm:p-gutter-xl">
          <Markdown>{body}</Markdown>
        </article>
      </main>

      <InsightsPanel sources={sources} critique={critique} hasScore={hasScore} />
    </div>
  );
}
