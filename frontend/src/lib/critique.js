// Splits the critic's text into sections so the UI can show them as separate cards.
// Expected format (see agents.py): "Score : X/10", "Strength:", "Areas to Improve:",
// "Source check:", "One line verdict:". Anything unexpected falls back to one raw block.
const HEADING = /^\s*[*_#>\s-]*(score|strengths?|areas to improve|source check|one[- ]line verdict)\s*[*_]*\s*:\s*[*_]*\s*(.*)$/i;

export function parseCritique(feedback) {
  if (!feedback) return { sections: [], verdict: "" };

  const sections = [];
  let current = null;
  for (const line of feedback.split("\n")) {
    const match = line.match(HEADING);
    if (match) {
      const key = match[1].toLowerCase().replace(/-/g, " ");
      current = { key, title: titleFor(key), lines: [] };
      sections.push(current);
      if (match[2].trim()) current.lines.push(match[2].trim());
    } else if (current) {
      current.lines.push(line);
    }
  }

  const cleaned = sections
    .map((s) => ({ ...s, body: s.lines.join("\n").trim() }))
    .filter((s) => s.key !== "score" && s.body);

  if (!cleaned.length) return { sections: [{ key: "raw", title: "Critic review", body: feedback.trim() }], verdict: "" };

  const verdict = cleaned.find((s) => s.key === "one line verdict")?.body || "";
  return { sections: cleaned.filter((s) => s.key !== "one line verdict"), verdict };
}

function titleFor(key) {
  switch (key) {
    case "strength":
    case "strengths":
      return "Strengths";
    case "areas to improve":
      return "Areas to improve";
    case "source check":
      return "Source check";
    default:
      return "Verdict";
  }
}
