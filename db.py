"""Database layer: SQLAlchemy model for saved reports (Postgres on Supabase).

Users themselves live in Supabase Auth; here we only store each report with the
Supabase user id that owns it. Every query filters by user_id so users can
only ever see their own reports.
"""

import logging
import os
import uuid
from datetime import datetime, timedelta, timezone
from functools import lru_cache

from sqlalchemy import JSON, DateTime, Float, String, Text, Uuid, create_engine, func, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from config import require_env

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)  # Supabase auth user id
    topic: Mapped[str] = mapped_column(String(200))
    report: Mapped[str] = mapped_column(Text)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Score of the first draft, set only when a revision replaced it.
    initial_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    sources: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True
    )


@lru_cache
def get_engine() -> Engine:
    require_env("DATABASE_URL")
    url = os.environ["DATABASE_URL"].strip()
    # Use the psycopg (v3) driver. prepare_threshold=None keeps it safe behind
    # Supabase's connection pooler.
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        pool_recycle=300,
        connect_args={"prepare_threshold": None},
    )


def init_db() -> None:
    """Create tables if missing and lock the public Supabase REST API out of them."""
    engine = get_engine()
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        # Supabase exposes public tables through an API using a public key.
        # With RLS enabled and no policies, that API can read nothing. Our backend
        # connects as the table owner, which is not affected by RLS.
        conn.execute(text("ALTER TABLE reports ENABLE ROW LEVEL SECURITY"))
        # create_all() never alters an existing table, so add newer columns here.
        conn.execute(
            text("ALTER TABLE reports ADD COLUMN IF NOT EXISTS initial_score double precision")
        )
    logger.debug("Database tables ready, row level security enabled")


def _summary(r: Report) -> dict:
    return {
        "id": str(r.id),
        "topic": r.topic,
        "score": r.score,
        "created_at": r.created_at.isoformat(),
    }


def _detail(r: Report) -> dict:
    return {
        **_summary(r),
        "report": r.report,
        "feedback": r.feedback,
        "initial_score": r.initial_score,
        "sources": r.sources or [],
    }


def save_report(
    user_id: uuid.UUID,
    topic: str,
    report: str,
    feedback: str | None,
    score: float | None,
    sources: list[dict],
    initial_score: float | None = None,
) -> str:
    with Session(get_engine()) as session:
        row = Report(
            user_id=user_id,
            topic=topic,
            report=report,
            feedback=feedback,
            score=score,
            initial_score=initial_score,
            sources=sources,
        )
        session.add(row)
        session.commit()
        return str(row.id)


def count_reports_since(user_id: uuid.UUID, hours: int = 24) -> int:
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    with Session(get_engine()) as session:
        return session.scalar(
            select(func.count()).select_from(Report).where(
                Report.user_id == user_id, Report.created_at >= since
            )
        )


def list_reports(user_id: uuid.UUID) -> list[dict]:
    """Summaries for the history table. Selects only small columns, never the report text."""
    with Session(get_engine()) as session:
        rows = session.execute(
            select(
                Report.id,
                Report.topic,
                Report.score,
                Report.initial_score,
                Report.created_at,
                func.json_array_length(Report.sources).label("source_count"),
            )
            .where(Report.user_id == user_id)
            .order_by(Report.created_at.desc())
        ).all()
        return [
            {
                "id": str(r.id),
                "topic": r.topic,
                "score": r.score,
                "revised": r.initial_score is not None,
                "source_count": r.source_count or 0,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]


def get_report(user_id: uuid.UUID, report_id: uuid.UUID) -> dict | None:
    with Session(get_engine()) as session:
        row = session.scalar(
            select(Report).where(Report.id == report_id, Report.user_id == user_id)
        )
        return _detail(row) if row else None


def delete_report(user_id: uuid.UUID, report_id: uuid.UUID) -> bool:
    with Session(get_engine()) as session:
        row = session.scalar(
            select(Report).where(Report.id == report_id, Report.user_id == user_id)
        )
        if not row:
            return False
        session.delete(row)
        session.commit()
        return True
