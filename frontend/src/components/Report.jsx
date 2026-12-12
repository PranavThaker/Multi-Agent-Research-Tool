import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { downloadPdf, saveBlob, slugify } from "../api.js";
import Sources from "./Sources.jsx";

// Open every link in a new tab, safely.
const markdownComponents = {
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

export default function Report({ topic, result }) {
  const { id, report, feedback, score, initial_score, sources, scrape_errors } = result;
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");

  function handleMarkdown() {
    saveBlob(new Blob([report], { type: "text/markdown" }), `${slugify(topic)}.md`);
  }

  async function handlePdf() {
    setPdfBusy(true);
    setPdfError("");
    try {
      await downloadPdf(id, topic);
    } catch (e) {
      setPdfError(e.message);
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <>
      <section className="card">
        <div className="card-header">
          <h2>Report</h2>
          <div className="actions">
            <button type="button" className="secondary" onClick={handleMarkdown}>
              Download .md
            </button>
            {/* PDFs are built from the saved copy, so they need a saved report id. */}
            {id && (
              <button type="button" className="secondary" onClick={handlePdf} disabled={pdfBusy}>
                {pdfBusy ? "Preparing…" : "Download PDF"}
              </button>
            )}
          </div>
        </div>
        {pdfError && (
          <div className="error" role="alert">
            {pdfError}
          </div>
        )}
        {initial_score !== null && initial_score !== undefined && (
          <div className="notice">
            The critic rated the first draft {initial_score}/10, so it was revised once and
            now scores {score}/10.
          </div>
        )}
        <div className="markdown">
          <ReactMarkdown components={markdownComponents}>{report}</ReactMarkdown>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2>Critic review</h2>
          {score !== null && score !== undefined && <span className="score">{score}/10</span>}
        </div>
        {feedback ? (
          <div className="markdown">
            <ReactMarkdown components={markdownComponents}>{feedback}</ReactMarkdown>
          </div>
        ) : (
          <p className="hint">The critic was unavailable, so this report has not been reviewed.</p>
        )}
      </section>

      <Sources sources={sources} scrapeErrors={scrape_errors || []} />
    </>
  );
}
