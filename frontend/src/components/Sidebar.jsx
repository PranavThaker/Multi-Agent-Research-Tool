import { initials } from "../lib/format.js";
import Icon from "./Icon.jsx";

const NAV = [
  { id: "new", label: "New Research", icon: "travel_explore" },
  { id: "history", label: "Research History", icon: "history" },
];

// Left navigation. On small screens it is a drawer opened from the top bar.
export default function Sidebar({ view, onNavigate, email, onLogout, open, onClose, running }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-surface/70 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-60 flex-col overflow-hidden justify-between border-r border-outline-variant bg-surface-container-low transition-transform duration-[220ms] ease-surface-enter lg:sticky lg:top-0 lg:shrink-0 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col gap-gutter-lg p-gutter-md">
          <div className="flex items-center justify-between px-gutter-sm pt-gutter-xs">
            <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded bg-primary text-on-primary" aria-hidden="true"><Icon name="travel_explore" size={18} /></span><span className="whitespace-nowrap font-headline text-headline-sm text-on-surface">AI Research Tool</span></div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-on-surface-variant hover:text-on-surface lg:hidden"
            >
              <Icon name="close" />
            </button>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Workspace">
            {NAV.map((item) => {
              const active = view === item.id || (item.id === "history" && view === "report");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded px-3 py-2 text-left font-label text-label-lg transition-colors duration-100 ${
                    active
                      ? "bg-primary-container text-on-primary-container"
                      : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  <Icon name={item.icon} filled={active} />
                  <span>{item.label}</span>
                  {item.id === "new" && running && (
                    <span className="step-active ml-auto h-2 w-2 rounded-full bg-primary" title="Research in progress" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-1 border-t border-outline-variant p-gutter-md">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary">
              {initials(email)}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-title text-title-sm text-on-surface" title={email}>
                {email}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">Signed in</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-2.5 rounded px-3 py-2 text-left font-label text-label-lg text-on-surface-variant transition-colors duration-100 hover:bg-surface-container hover:text-on-surface"
          >
            <Icon name="logout" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
