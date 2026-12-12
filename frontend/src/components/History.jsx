import { useEffect, useState } from "react";
import { deleteReport, getReport, listReports } from "../api.js";
import Report from "./Report.jsx";

export default function History() {
  const [items, setItems] = useState(null); // null = loading
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listReports()
      .then(setItems)
      .catch((e) => {
        setError(e.message);
        setItems([]);
      });
  }, []);

  async function open(id) {
    setError("");
    try {
      setSelected(await getReport(id));
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this report? This cannot be undone.")) return;
    setError("");
    try {
      await deleteReport(id);
      setItems((prev) => prev.filter((r) => r.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (e) {
      setError(e.message);
    }
  }

  if (selected) {
    return (
      <>
        <button type="button" className="secondary back" onClick={() => setSelected(null)}>
          ← Back to history
        </button>
        <Report topic={selected.topic} result={{ ...selected, scrape_errors: [] }} />
      </>
    );
  }

  return (
    <section className="card">
      <h2>Your reports</h2>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {items === null && <p className="hint">Loading…</p>}
      {items?.length === 0 && !error && (
        <p className="hint">No reports yet. Run your first research from the “New research” tab.</p>
      )}
      <ul className="history">
        {items?.map((r) => (
          <li key={r.id}>
            <button type="button" className="link item" onClick={() => open(r.id)}>
              <span className="topic">{r.topic}</span>
              <span className="meta">
                {new Date(r.created_at).toLocaleString()}
                {r.score !== null && ` · ${r.score}/10`}
              </span>
            </button>
            <button
              type="button"
              className="secondary small"
              onClick={() => remove(r.id)}
              aria-label={`Delete report: ${r.topic}`}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
