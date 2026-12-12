"""HTTP API for the research pipeline. All endpoints except /api/health require login.

POST /api/research streams newline-delimited JSON (NDJSON) events so the frontend
can show live progress:
  {"type": "step",   "step": 1, "message": "Searching the web"}
  {"type": "result", "data": {...}}
  {"type": "error",  "message": "..."}
"""

import json
import logging
import queue
import re
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import asdict
from datetime import datetime
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import db
from auth import get_current_user_id
from citations import clean_citation_markers
from config import ConfigError, settings, setup_logging, validate_api_config
from pdf_export import build_pdf
from pipeline import PipelineError, parse_score, run_research_pipeline

setup_logging()
logger = logging.getLogger(__name__)

DAILY_LIMIT = settings.daily_report_limit  # reports per user per 24h


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_api_config()  # fail fast if a key or URL is missing
    db.init_db()  # create tables if needed; fails fast if the database is unreachable
    logger.info("Database ready; daily report limit is %d", DAILY_LIMIT)
    yield


app = FastAPI(
    title="AI Research Tool",
    lifespan=lifespan,
    docs_url="/docs" if settings.enable_docs else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.enable_docs else None,
)

# Only needed when the frontend is hosted on a different origin than this API.
if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )


class ResearchRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=200)


def _result_payload(state: dict) -> dict:
    return {
        "report": state.get("report"),
        "feedback": state.get("feedback"),
        "score": parse_score(state.get("feedback")),
        "initial_score": state.get("initial_score"),
        "sources": [asdict(s) for s in state.get("sources", [])],
    }


def _clean_saved_report(record: dict) -> str:
    """Reports saved before the citation cleanup may still contain <scraped_page> markers."""
    pairs = [(s["title"], s["url"]) for s in record["sources"]]
    return clean_citation_markers(record["report"], pairs)


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    return response


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/research")
def research(
    req: ResearchRequest, user_id: uuid.UUID = Depends(get_current_user_id)
) -> StreamingResponse:
    # Each run spends Groq/Tavily quota, so cap how many one account can start per day.
    if db.count_reports_since(user_id) >= DAILY_LIMIT:
        logger.warning("Daily limit reached for user %s", str(user_id)[:8])
        raise HTTPException(
            status_code=429,
            detail=f"Daily limit of {DAILY_LIMIT} reports reached. Try again tomorrow.",
        )

    events: queue.Queue = queue.Queue()
    user_tag = str(user_id)[:8]  # short id: enough to trace a request, not a full identifier
    logger.info("Research requested by user %s", user_tag)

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
                    initial_score=payload["initial_score"],
                )
            except Exception:  # still show the report even if saving fails
                logger.exception("Failed to save report for user %s", user_tag)
                payload["id"] = None
            events.put({"type": "result", "data": payload})
        except (ConfigError, ValueError, PipelineError) as e:
            logger.warning("Research failed for user %s: %s", user_tag, e)
            events.put(
                {
                    "type": "error",
                    "message": str(e),
                    "rejected": isinstance(e, PipelineError) and e.rejected,
                }
            )
        except Exception:  # unexpected: log the stack trace, don't leak it to the client
            logger.exception("Unexpected pipeline error for user %s", user_tag)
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
    report["report"] = _clean_saved_report(report)
    return report


@app.delete("/api/reports/{report_id}", status_code=204)
def delete_report(report_id: uuid.UUID, user_id: uuid.UUID = Depends(get_current_user_id)) -> Response:
    if not db.delete_report(user_id, report_id):
        raise HTTPException(status_code=404, detail="Report not found.")
    return Response(status_code=204)


@app.get("/api/reports/{report_id}/pdf")
def download_pdf(report_id: uuid.UUID, user_id: uuid.UUID = Depends(get_current_user_id)) -> Response:
    r = db.get_report(user_id, report_id)
    if r is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    try:
        pdf = build_pdf(
            topic=r["topic"],
            created_at=datetime.fromisoformat(r["created_at"]),
            report=_clean_saved_report(r),
            feedback=r["feedback"],
            score=r["score"],
            initial_score=r["initial_score"],
            sources=r["sources"],
        )
    except Exception:
        logger.exception("PDF generation failed for report %s", report_id)
        raise HTTPException(status_code=500, detail="Could not generate the PDF for this report.")
    slug = re.sub(r"[^a-z0-9]+", "-", r["topic"].lower()).strip("-")[:50] or "report"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{slug}.pdf"'},
    )


# ---- Serve the built frontend (optional) -------------------------------------------
# If frontend/dist exists (after `npm run build`), the API serves it too, so the whole
# app can run as a single service. Registered last so /api routes always win.
_dist = Path(settings.frontend_dist)
if not _dist.is_absolute():
    _dist = Path(__file__).resolve().parent / _dist
if (_dist / "index.html").is_file():
    if (_dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=_dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found.")
        candidate = (_dist / path).resolve()
        if path and candidate.is_file() and _dist.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_dist / "index.html")
