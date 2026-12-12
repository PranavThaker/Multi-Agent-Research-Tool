import Icon from "./Icon.jsx";

export const STEPS = [
  { label: "Checking the topic", detail: "Making sure it is a genuine, allowed research question." },
  { label: "Searching the web", detail: "Finding relevant pages with Tavily." },
  { label: "Reading sources", detail: "Extracting clean text from the top pages." },
  { label: "Writing the report", detail: "Drafting a structured briefing from the evidence." },
  { label: "Reviewing the report", detail: "A critic scores the draft against the sources." },
  { label: "Improving the report", detail: "Revising once because the critic score was low." },
];

// `step` is the number of the step now running (1-based); 0 = nothing yet.
export default function Progress({ step, topic }) {
  const visible = step >= 6 ? STEPS : STEPS.slice(0, 5);
  return (
    <section aria-live="polite" aria-label="Research progress" className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="mb-gutter-md flex flex-col gap-1">
        <span className="font-label text-label-md uppercase tracking-wider text-on-surface-variant">Researching</span>
        <h2 className="font-headline text-headline-md text-balance text-on-surface">{topic}</h2>
      </div>
      <ol className="flex flex-col">
        {visible.map((s, i) => {
          const n = i + 1;
          const done = step > n;
          const active = step === n;
          return (
            <li key={s.label} className="flex gap-gutter-md">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-mono-sm ${
                    done
                      ? "bg-primary text-on-primary"
                      : active
                        ? "step-active border border-primary bg-primary-container text-on-primary-container"
                        : "border border-outline-variant text-on-surface-variant"
                  }`}
                >
                  {done ? <Icon name="check" size={16} /> : String(n).padStart(2, "0")}
                </span>
                {i < visible.length - 1 && <span className={`my-1 w-px flex-1 ${done ? "bg-primary" : "bg-outline-variant"}`} />}
              </div>
              <div className="flex flex-col gap-0.5 pb-gutter-md">
                <span className={`font-title text-title-md ${done || active ? "text-on-surface" : "text-on-surface-variant"}`}>{s.label}</span>
                {(active || done) && <span className="font-body text-body-sm text-on-surface-variant">{active ? s.detail : "Done"}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
