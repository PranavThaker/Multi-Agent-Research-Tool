// "Dec 11, 2026 · 14:22" in the viewer's local time.
export function formatDateTime(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}

export function reportCode(id) {
  return id ? `RPT-${id.slice(0, 8).toUpperCase()}` : "UNSAVED";
}

export function initials(email) {
  const name = (email || "?").split("@")[0].replace(/[^a-zA-Z0-9]+/g, " ").trim();
  const parts = name.split(" ").filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return (letters || "?").toUpperCase();
}

export function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "report";
}

// Critic scores are out of 10. Full class names (not built dynamically) so Tailwind can see them.
export function scoreTextClass(score) {
  if (score === null || score === undefined) return "text-on-surface-variant";
  if (score >= 7) return "text-primary";
  if (score >= 5) return "text-warning";
  return "text-error";
}

export function scoreStatus(score) {
  if (score === null || score === undefined) {
    return { label: "Not scored", icon: null, className: "bg-surface-container text-on-surface-variant" };
  }
  if (score >= 7) {
    return { label: "Reviewed", icon: "check_circle", className: "bg-success-container text-on-success-container" };
  }
  return { label: "Needs review", icon: "warning", className: "bg-warning-container text-on-warning-container" };
}

// Wording for the overview card on the report page.
export function scoreVerdict(score) {
  if (score >= 8) {
    return { label: "Well supported", icon: "verified", className: "bg-success-container text-on-success-container" };
  }
  if (score >= 6) {
    return { label: "Partly supported", icon: "warning", className: "bg-warning-container text-on-warning-container" };
  }
  return { label: "Weakly supported", icon: "error", className: "bg-error-container text-on-error-container" };
}
