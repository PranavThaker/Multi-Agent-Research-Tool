import { useRef, useState } from "react";
import { streamResearch } from "./api.js";
import TopicForm from "./components/TopicForm.jsx";
import Progress from "./components/Progress.jsx";
import Report from "./components/Report.jsx";

export default function App() {
  const [status, setStatus] = useState("idle"); // idle | running | done | error
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);
  const [topic, setTopic] = useState("");
  const [error, setError] = useState("");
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
    <main className="container">
      <header>
        <h1>Multi-Agent Research Tool</h1>
        <p className="subtitle">
          Enter a topic. The tool searches the web, reads sources, writes a report and reviews it.
        </p>
      </header>

      <TopicForm running={status === "running"} onSubmit={handleSubmit} onCancel={handleCancel} />

      {status === "running" && <Progress step={step} />}

      {status === "error" && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {status === "done" && result && <Report topic={topic} result={result} />}
    </main>
  );
}
