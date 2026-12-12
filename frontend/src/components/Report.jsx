import ReactMarkdown from "react-markdown";
import Sources from "./Sources.jsx";

// Open every link in a new tab, safely.
const markdownComponents = {
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

function downloadMarkdown(topic, report) {
  const blob = new Blob([report], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  link.href = url;
  link.download = `${slug || "report"}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Report({ topic, result }) {
  const { report, feedback, score, sources, scrape_errors } = result;

  return (
    <>
      <section className="card">
        <div className="card-header">
          <h2>Report</h2>
          <button type="button" className="secondary" onClick={() => downloadMarkdown(topic, report)}>
            Download .md
          </button>
        </div>
        <div className="markdown">
          <ReactMarkdown components={markdownComponents}>{report}</ReactMarkdown>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2>Critic review</h2>
          {score !== null && <span className="score">{score}/10</span>}
        </div>
        {feedback ? (
          <div className="markdown">
            <ReactMarkdown components={markdownComponents}>{feedback}</ReactMarkdown>
          </div>
        ) : (
          <p className="hint">The critic was unavailable, so this report has not been reviewed.</p>
        )}
      </section>

      <Sources sources={sources} scrapeErrors={scrape_errors} />
    </>
  );
}
