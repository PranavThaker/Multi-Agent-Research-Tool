"""Central configuration: every setting the backend reads lives here.

Two kinds of settings:
  * Secrets and connection strings (API keys, database URL, Supabase URL). They are read
    from the environment at the moment they are needed, via `secret()` / `require_env()`.
  * Tunable values (model name, limits, thresholds). They are loaded once into the
    frozen `settings` object, each with a default and an optional environment override.

Security limits for the scraper (size cap, redirect count, allowed ports) are NOT
configurable on purpose; they stay as constants in tools.py.
"""

import logging
import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


class ConfigError(Exception):
    """Raised when required configuration (e.g. an API key) is missing or invalid."""


def secret(name: str) -> str:
    """Return a required environment variable (stripped), or raise ConfigError."""
    require_env(name)
    return os.environ[name].strip()


def require_env(*names: str) -> None:
    """Raise ConfigError if any of the named environment variables is unset or blank."""
    missing = [n for n in names if not (os.getenv(n) or "").strip()]
    if missing:
        raise ConfigError(
            f"Missing required environment variable(s): {', '.join(missing)}. "
            "Copy .env.example to .env and fill in your keys."
        )


def _int(name: str, default: int, minimum: int = 1) -> int:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(f"{name} must be a whole number, got {raw!r}.") from None
    if value < minimum:
        raise ConfigError(f"{name} must be at least {minimum}, got {value}.")
    return value


def _str(name: str, default: str) -> str:
    return (os.getenv(name) or "").strip() or default


def _bool(name: str, default: bool = False) -> bool:
    raw = (os.getenv(name) or "").strip().lower()
    if not raw:
        return default
    return raw in {"1", "true", "yes", "on"}


def _list(name: str) -> tuple[str, ...]:
    return tuple(p.strip().rstrip("/") for p in (os.getenv(name) or "").split(",") if p.strip())


@dataclass(frozen=True)
class Settings:
    # LLM
    model_name: str
    # Pipeline
    max_sources: int            # results requested from the search API
    pages_to_read: int          # pages we try to scrape successfully
    max_scrape_chars: int       # characters kept per scraped page
    revision_threshold: int     # reports scoring below this get one revision pass
    # API
    daily_report_limit: int     # reports one user may create per 24 hours
    cors_origins: tuple[str, ...]  # extra allowed browser origins (only needed if the frontend is hosted separately)
    enable_docs: bool           # expose FastAPI's /docs page
    frontend_dist: str          # folder with the built frontend; served by the API if it exists
    # Logging
    log_level: str


def load_settings() -> Settings:
    return Settings(
        model_name=_str("MODEL_NAME", "openai/gpt-oss-120b"),
        max_sources=_int("MAX_SOURCES", 5),
        pages_to_read=_int("PAGES_TO_READ", 3),
        max_scrape_chars=_int("MAX_SCRAPE_CHARS", 4000, minimum=500),
        revision_threshold=_int("REVISION_THRESHOLD", 7),
        daily_report_limit=_int("DAILY_REPORT_LIMIT", 10),
        cors_origins=_list("CORS_ORIGINS"),
        enable_docs=_bool("ENABLE_DOCS", False),
        frontend_dist=_str("FRONTEND_DIST", "frontend/dist"),
        log_level=_str("LOG_LEVEL", "INFO").upper(),
    )


settings = load_settings()

# Secrets the HTTP API cannot run without. Checked once at startup so a missing key
# fails immediately with a clear message instead of halfway through a research run.
API_REQUIRED_SECRETS = ("GROQ_API_KEY", "TAVILY_API_KEY", "DATABASE_URL", "SUPABASE_URL")


def validate_api_config() -> None:
    require_env(*API_REQUIRED_SECRETS)


def setup_logging(level: str | None = None) -> None:
    """Configure logging once for the whole app.

    The level comes from the argument, else the LOG_LEVEL setting. Logs go to stderr
    so they never mix with a CLI's printed report.
    """
    level_name = (level or settings.log_level).upper()
    logging.basicConfig(
        level=getattr(logging, level_name, logging.INFO),
        format="%(asctime)s %(levelname)-7s %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        force=True,
    )
    # These libraries log every request at INFO/DEBUG, which drowns out our messages.
    for noisy in ("httpx", "httpcore", "urllib3", "hpack", "tavily"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
