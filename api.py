"""HTTP API for the research pipeline.

POST /api/research streams newline-delimited JSON (NDJSON) events so the frontend
can show live progress:
  {"type": "step",   "step": 1, "message": "Searching the web"}
  {"type": "result", "data": {...}}
  {"type": "error",  "message": "..."}
"""

import json
import queue
import re
import threading
from dataclasses import asdict

from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from config import ConfigError
from pipeline import PipelineError, run_research_pipeline

app = FastAPI(title="Multi-Agent Research Tool")


class ResearchRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=200)


def parse_score(feedback: str | None) -> float | None:
    """Extract the 'Score : X/10' value from the critic's output, if present."""
    if not feedback:
        return None
    match = re.search(r"Score\s*:\s*(\d+(?:\.\d+)?)\s*/\s*10", feedback, re.IGNORECASE)
    return float(match.group(1)) if match else None


def _result_payload(state: dict) -> dict:
    return {
        "report": state.get("report"),
        "feedback": state.get("feedback"),
        "score": parse_score(state.get("feedback")),
        "sources": [asdict(s) for s in state.get("sources", [])],
        "scrape_errors": state.get("scrape_errors", []),
    }


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/research")
def research(req: ResearchRequest) -> StreamingResponse:
    events: queue.Queue = queue.Queue()

    def worker() -> None:
        try:
            state = run_research_pipeline(
                req.topic,
                progress=lambda step, message: events.put(
                    {"type": "step", "step": step, "message": message}
                ),
            )
            events.put({"type": "result", "data": _result_payload(state)})
        except (ConfigError, ValueError, PipelineError) as e:
            events.put({"type": "error", "message": str(e)})
        except Exception as e:  # unexpected: don't leak a stack trace to the client
            print(f"Unexpected pipeline error: {e!r}")
            events.put({"type": "error", "message": "Unexpected server error. Check the server logs."})
        finally:
            events.put(None)  # sentinel: stream finished

    threading.Thread(target=worker, daemon=True).start()

    def stream():
        while (event := events.get()) is not None:
            yield json.dumps(event) + "\n"

    return StreamingResponse(stream(), media_type="application/x-ndjson")
