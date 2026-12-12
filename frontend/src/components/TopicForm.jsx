import { useState } from "react";

export default function TopicForm({ running, onSubmit, onCancel }) {
  const [value, setValue] = useState("");
  const trimmed = value.trim();
  const valid = trimmed.length >= 3 && trimmed.length <= 200;

  function handleSubmit(e) {
    e.preventDefault();
    if (valid && !running) onSubmit(trimmed);
  }

  return (
    <form className="topic-form" onSubmit={handleSubmit}>
      <label htmlFor="topic">Research topic</label>
      <div className="row">
        <input
          id="topic"
          type="text"
          value={value}
          maxLength={200}
          placeholder="e.g. Impact of quantum computing on cryptography"
          onChange={(e) => setValue(e.target.value)}
          disabled={running}
        />
        {running ? (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button type="submit" disabled={!valid}>
            Research
          </button>
        )}
      </div>
    </form>
  );
}
