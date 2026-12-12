import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { streamResearch } from "./api.js";
import AuthForm from "./components/AuthForm.jsx";
import TopicForm from "./components/TopicForm.jsx";
import Progress from "./components/Progress.jsx";
import Report from "./components/Report.jsx";
import History from "./components/History.jsx";

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still loading
  const [view, setView] = useState("research"); // research | history

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;

  return (
    <main className="container">
      <header>
        <h1>Multi-Agent Research Tool</h1>
        <p className="subtitle">
          Enter a topic. The tool searches the web, reads sources, writes a report and reviews it.
        </p>
      </header>

      {!session ? (
        <AuthForm />
      ) : (
        <>
          <nav className="topbar" aria-label="Main">
            <div className="tabs">
              <button
                type="button"
                className={view === "research" ? "tab active" : "tab"}
                onClick={() => setView("research")}
              >
                New research
              </button>
              <button
                type="button"
                className={view === "history" ? "tab active" : "tab"}
                onClick={() => setView("history")}
              >
                History
              </button>
            </div>
            <div className="user">
              <span className="email">{session.user.email}</span>
              <button type="button" className="secondary small" onClick={() => supabase.auth.signOut()}>
                Log out
              </button>
            </div>
          </nav>

          {/* Research stays mounted so a running job isn't lost when switching tabs. */}
          <div hidden={view !== "research"}>
            <Research />
          </div>
          {view === "history" && <History />}
        </>
      )}
    </main>
  );
}

function Research() {
  const [status, setStatus] = useState("idle"); // idle | running | done | error
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
  const [rejected, setRejected] = useState(false); // topic refused by the guardrails
  const controllerRef = useRef(null);

  async function handleSubmit(value) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setTopic(value);
    setStatus("running");
    setStep(0);
    setResult(null);
    setError("");
    setRejected(false);

    let finished = false;
    try {
      await streamResearch(
        value,
        (event) => {
          if (event.type === "step") setStep(event.step);
          else if (event.type === "result") {
            finished = true;
            setResult(event.data);
            setStatus("done");
          } else if (event.type === "error") {
            finished = true;
            setError(event.message);
            setRejected(Boolean(event.rejected));
            setStatus("error");
          }
        },
        controller.signal
      );
      if (!finished) throw new Error("The connection closed before a result arrived.");
    } catch (e) {
      if (e.name === "AbortError") return;
      setError(e.message);
      setStatus("error");
    }
  }

  function handleCancel() {
    controllerRef.current?.abort();
    setStatus("idle");
  }

  return (
    <>
      <TopicForm running={status === "running"} onSubmit={handleSubmit} onCancel={handleCancel} />

      {status === "running" && <Progress step={step} />}

      {status === "error" && (
        <div className={rejected ? "warning" : "error"} role="alert">
          {rejected && <strong>Topic not accepted. </strong>}
          {error}
        </div>
      )}

      {status === "done" && result && (
        <>
          {result.id === null && (
            <div className="notice">This report could not be saved to your history.</div>
          )}
          <Report topic={topic} result={result} />
        </>
      )}
    </>
  );
}
