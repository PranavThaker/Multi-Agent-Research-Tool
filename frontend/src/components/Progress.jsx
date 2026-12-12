const STEPS = [
  "Checking the topic",
  "Searching the web",
  "Reading sources",
  "Writing the report",
  "Reviewing the report",
];
// Only shown if the critic scores the first draft low enough to trigger a revision.
const REVISION_STEP = "Improving the report after review";

export default function Progress({ step }) {
  const steps = step >= 6 ? [...STEPS, REVISION_STEP] : STEPS;
  return (
    <section className="progress" aria-live="polite" aria-label="Progress">
      <ol>
        {steps.map((label, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "active" : "pending";
          return (
            <li key={label} className={state}>
              <span className="marker" aria-hidden="true">
                {state === "done" ? "✓" : n}
              </span>
              {label}
              {state === "active" && <span className="sr-only"> (in progress)</span>}
            </li>
          );
        })}
      </ol>
      <p className="hint">This usually takes under a minute.</p>
    </section>
  );
}
