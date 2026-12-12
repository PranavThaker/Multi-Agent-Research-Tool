"""HTTP API for the research pipeline. All endpoints except /api/health require login.

POST /api/research streams newline-delimited JSON (NDJSON) events so the frontend
can show live progress:
  {"type": "step",   "step": 1, "message": "Searching the web"}
  {"type": "result", "data": {...}}
  {"type": "error",  "message": "..."}
"""

import json
import os
import queue
import re
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import asdict

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

import db
from auth import get_current_user_id
from config import ConfigError
from pipeline import PipelineError, run_research_pipeline

DAILY_LIMIT = int(os.getenv("DAILY_REPORT_LIMIT", "10"))  # reports per user per 24h


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()  # create tables if needed; fails fast if the database is unreachable
    yield


app = FastAPI(title="Multi-Agent Research Tool", lifespan=lifespan)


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
def research(
    req: ResearchRequest, user_id: uuid.UUID = Depends(get_current_user_id)
) -> StreamingResponse:
    # Each run spends Groq/Tavily quota, so cap how many one account can start per day.
    if db.count_reports_since(user_id) >= DAILY_LIMIT:
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit of {DAILY_LIMIT} reports reached. Try again tomorrow.",
        )

    events: queue.Queue = queue.Queue()

    def worker() -> None:
        try:
            state = run_research_pipeline(
                req.topic,
                progress=lambda step, message: events.put(
                    {"type": "step", "step": step, "message": message}
                ),
            )
            payload = _result_payload(state)
            try:
                payload["id"] = db.save_report(
                    user_id,
                    req.topic,
                    payload["report"],
                    payload["feedback"],
                    payload["score"],
                    payload["sources"],
                )
            except Exception as e:  # still show the report even if saving fails
                print(f"Failed to save report: {e!r}")
                payload["id"] = None
            events.put({"type": "result", "data": payload})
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


@app.get("/api/reports")
def list_reports(user_id: uuid.UUID = Depends(get_current_user_id)) -> list[dict]:
    return db.list_reports(user_id)


@app.get("/api/reports/{report_id}")
def get_report(report_id: uuid.UUID, user_id: uuid.UUID = Depends(get_current_user_id)) -> dict:
    report = db.get_report(user_id, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    return report


@app.delete("/api/reports/{report_id}", status_code=204)
def delete_report(report_id: uuid.UUID, user_id: uuid.UUID = Depends(get_current_user_id)) -> Response:
    if not db.delete_report(user_id, report_id):
        raise HTTPException(status_code=404, detail="Report not found.")
    return Response(status_code=204)
