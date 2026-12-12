export default function Sources({ sources, scrapeErrors }) {
  if (!sources.length) return null;
  return (
    <section className="card">
      <h2>Sources found</h2>
      <ul className="sources">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title}
            </a>
            <div className="url">{s.url}</div>
          </li>
        ))}
      </ul>
      {scrapeErrors.length > 0 && (
        <p className="hint">{scrapeErrors.length} page(s) could not be read and were skipped.</p>
      )}
    </section>
  );
}
