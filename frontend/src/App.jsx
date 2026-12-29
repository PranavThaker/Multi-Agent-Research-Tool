import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { deleteReport, getReport, listReports, streamResearch } from "./api.js";
import Guest from "./components/Guest.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Dashboard from "./components/Dashboard.jsx";
import History from "./components/History.jsx";
import ReportView from "./components/ReportView.jsx";
import Icon from "./components/Icon.jsx";

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      // Drop the visitor page's #login / #sample hash once signed in.
      if (next && window.location.hash) history.replaceState(null, "", window.location.pathname);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (!session) return <Guest />;
  return <Workspace email={session.user.email} />;
}

function Workspace({ email }) {
  const [view, setView] = useState("new"); // new | history | report
  const [menuOpen, setMenuOpen] = useState(false);

  // history list (summaries)
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState("");

  // the report on screen
  const [report, setReport] = useState(null);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState("");
  const [returnTo, setReturnTo] = useState("new");

  // research run (kept here so it survives switching pages)
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const [rejected, setRejected] = useState(false);
  const abortRef = useRef(null);

  const refreshHistory = useCallback(async () => {
    try {
      setHistory(await listReports());
      setHistoryError("");
    } catch (e) {
      setHistoryError(e.message);
    }
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function navigate(next) {
    setView(next);
    setMenuOpen(false);
    if (next === "history") refreshHistory();
  }

  async function startResearch(text) {
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setStep(1);
    setTopic(text);
    setError("");
    setRejected(false);
    try {
      await streamResearch(
        text,
        (event) => {
          if (event.type === "step") setStep(event.step);
          else if (event.type === "error") {
            setError(event.message);
            setRejected(Boolean(event.rejected));
          } else if (event.type === "result") {
            setReport({ topic: text, created_at: new Date().toISOString(), ...event.data });
            setReturnTo("new");
            setView("report");
            refreshHistory();
          }
        },
        controller.signal
      );
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      setRunning(false);
      setStep(0);
    }
  }

  function cancelResearch() {
    abortRef.current?.abort();
  }

  async function openReport(id, from) {
    setOpening(true);
    setOpenError("");
    try {
      setReport(await getReport(id));
      setReturnTo(from);
      setView("report");
    } catch (e) {
      setOpenError(e.message);
    } finally {
      setOpening(false);
    }
  }

  async function removeReport(id) {
    try {
      await deleteReport(id);
      setHistory((items) => items.filter((r) => r.id !== id));
      if (report?.id === id) setReport(null);
    } catch (e) {
      setHistoryError(e.message);
    }
  }

  const page =
    view === "report" && report ? (
      <ReportView key={report.id || "unsaved"} report={report} onBack={() => navigate(returnTo)} />
    ) : view === "history" ? (
      <History
        items={history}
        loading={!history && !historyError}
        error={historyError || openError}
        onOpen={(id) => openReport(id, "history")}
        onDelete={removeReport}
        onNew={() => navigate("new")}
      />
    ) : (
      <Dashboard
        running={running}
        step={step}
        topic={topic}
        error={error || openError}
        rejected={rejected}
        onSubmit={startResearch}
        onCancel={cancelResearch}
        history={history}
        historyError={historyError}
        onOpen={(id) => openReport(id, "new")}
        onDelete={removeReport}
        onSeeAll={() => navigate("history")}
      />
    );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-gutter-md py-3 lg:hidden">
        <div className="flex items-center gap-gutter-sm"><span className="flex h-7 w-7 items-center justify-center rounded bg-primary text-on-primary" aria-hidden="true"><Icon name="travel_explore" size={18} /></span><span className="font-headline text-headline-sm text-on-surface">AI Research Tool</span></div>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded text-on-surface-variant transition-colors duration-100 hover:bg-surface-container hover:text-on-surface"
        >
          <Icon name="menu" size={20} />
        </button>
      </header>

      <Sidebar
        view={view}
        onNavigate={navigate}
        email={email}
        onLogout={() => supabase.auth.signOut()}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        running={running}
      />

      <div className="relative min-w-0 flex-1">
        {opening && (
          <div className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden bg-surface-container">
            <div className="step-active h-full w-1/3 bg-primary" />
          </div>
        )}
        {page}
      </div>
    </div>
  );
}
