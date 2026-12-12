const STEPS = ["Searching the web", "Reading sources", "Writing the report", "Reviewing the report"];

export default function Progress({ step }) {
  return (
    <section className="progress" aria-live="polite" aria-label="Progress">
      <ol>
        {STEPS.map((label, i) => {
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
