import { useState } from "react";
import Icon from "./Icon.jsx";
import Markdown from "./Markdown.jsx";
import { domainOf } from "../lib/format.js";

// Right-hand panel on the report page: the pages the report was built from, and the critic's review.
export default function InsightsPanel({ sources, critique, hasScore }) {
  const [tab, setTab] = useState(sources.length || !hasScore ? "sources" : "critique");
  const hasCritique = critique.sections.length > 0;

  return (
    <aside aria-label="Sources and critique" className="w-full shrink-0 overflow-hidden rounded-md border border-outline-variant bg-surface-container-low xl:sticky xl:top-gutter-lg xl:w-96">
      <div className="flex flex-col gap-gutter-sm border-b border-outline-variant bg-surface-container-lowest p-gutter-md">
        <h2 className="font-title text-title-md text-on-surface">Verification &amp; Critique</h2>
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded border border-outline-variant bg-surface-container-low p-1">
          {[
            ["sources", `Sources (${sources.length})`],
            ["critique", "Critique"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-sm px-2 py-1.5 text-center font-label text-label-sm transition-colors duration-100 ${
                tab === id ? "bg-surface-container text-on-surface" : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex max-h-[calc(100vh-190px)] flex-col gap-gutter-md overflow-y-auto p-gutter-md">
        {tab === "sources" &&
          (sources.length ? (
            sources.map((s, i) => (
              <article key={s.url} className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
                <header className="flex items-start gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-primary-container font-mono text-mono-sm text-on-primary-container">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <h3 className="font-title text-title-sm text-on-surface [overflow-wrap:anywhere]">{s.title || domainOf(s.url)}</h3>
                    <span className="truncate font-mono text-mono-sm text-on-surface-variant">{domainOf(s.url)}</span>
                  </div>
                </header>
                {s.snippet && <p className="line-clamp-3 font-body text-body-sm text-on-surface-variant">{s.snippet}</p>}
                <footer className="flex items-center justify-between border-t border-outline-variant pt-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant">SRC-{String(i + 1).padStart(2, "0")}</span>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline">
                    Open
                    <Icon name="open_in_new" size={14} />
                  </a>
                </footer>
              </article>
            ))
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">No sources were saved for this report.</p>
          ))}

        {tab === "critique" &&
          (hasCritique ? (
            critique.sections.map((s) => {
              const tone = s.key.startsWith("area") ? "text-warning" : s.key.startsWith("strength") ? "text-primary" : "text-on-surface";
              const icon = s.key.startsWith("area") ? "warning" : s.key.startsWith("strength") ? "check_circle" : "fact_check";
              return (
                <section key={s.key} className="flex flex-col gap-1 rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
                  <div className={`flex items-center gap-1.5 ${tone}`}>
                    <Icon name={icon} size={16} />
                    <h3 className="font-title text-title-sm">{s.title}</h3>
                  </div>
                  <Markdown variant="compact">{s.body}</Markdown>
                </section>
              );
            })
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">The critic review is not available for this report.</p>
          ))}
      </div>
    </aside>
  );
}
