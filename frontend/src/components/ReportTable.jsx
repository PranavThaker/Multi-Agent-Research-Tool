import { useState } from "react";
import { formatDateTime, scoreStatus, scoreTextClass } from "../lib/format.js";
import Icon from "./Icon.jsx";

// Table of saved reports. `items` come from GET /api/reports.
export default function ReportTable({ items, onOpen, onDelete }) {
  const [confirmId, setConfirmId] = useState(null);

  return (
    <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-container-lowest">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead className="border-b border-outline-variant bg-surface-container">
          <tr>
            {["Research Topic", "Generated", "Sources", "Critic Score", "Status", "Actions"].map((h, i) => (
              <th key={h} scope="col" className={`px-gutter-md py-3 font-label text-label-md text-on-surface-variant ${i === 5 ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {items.map((r) => {
            const status = scoreStatus(r.score);
            const confirming = confirmId === r.id;
            return (
              <tr key={r.id} className="transition-colors duration-100 hover:bg-surface-container">
                <td className="max-w-[320px] px-gutter-md py-3.5">
                  <button
                    type="button"
                    onClick={() => onOpen(r.id)}
                    className="text-left font-title text-title-sm text-on-surface hover:text-primary hover:underline"
                  >
                    {r.topic}
                  </button>
                </td>
                <td className="whitespace-nowrap px-gutter-md py-3.5 font-mono text-mono-sm tabular-nums text-on-surface-variant">
                  {formatDateTime(r.created_at)}
                </td>
                <td className="px-gutter-md py-3.5 font-mono text-mono-sm tabular-nums text-on-surface-variant">
                  {r.source_count} {r.source_count === 1 ? "source" : "sources"}
                </td>
                <td className={`px-gutter-md py-3.5 font-mono text-mono-md tabular-nums ${scoreTextClass(r.score)}`}>
                  {r.score === null ? "—" : `${r.score}/10`}
                </td>
                <td className="px-gutter-md py-3.5">
                  <span className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-0.5 font-label text-label-sm ${status.className}`}>
                    {status.icon && <Icon name={status.icon} size={14} />}
                    {status.label}
                  </span>
                  {r.revised && <span className="ml-2 font-mono text-mono-sm text-on-surface-variant">revised</span>}
                </td>
                <td className="whitespace-nowrap px-gutter-md py-3.5 text-right">
                  {confirming ? (
                    <span className="inline-flex items-center gap-1">
                      <span className="mr-1 font-label text-label-md text-on-surface-variant">Delete?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(null);
                          onDelete(r.id);
                        }}
                        className="rounded px-2.5 py-1 font-label text-label-md text-error hover:bg-error-container"
                      >
                        Yes, delete
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)} className="rounded px-2.5 py-1 font-label text-label-md text-on-surface-variant hover:bg-surface-container-high">
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpen(r.id)}
                        className="rounded px-2.5 py-1 font-label text-label-md text-primary transition-colors duration-100 hover:bg-primary-container"
                      >
                        Reopen
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(r.id)}
                        aria-label={`Delete report: ${r.topic}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-on-surface-variant transition-colors duration-100 hover:bg-error-container hover:text-error"
                      >
                        <Icon name="delete" />
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
