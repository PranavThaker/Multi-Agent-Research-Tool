"""Shared configuration helpers: loads .env, validates API keys, sets up logging."""

import logging
import os

from dotenv import load_dotenv

load_dotenv()


class ConfigError(Exception):
    """Raised when required configuration (e.g. an API key) is missing."""


def require_env(*names: str) -> None:
    """Raise ConfigError if any of the named environment variables is unset or blank."""
    missing = [n for n in names if not (os.getenv(n) or "").strip()]
    if missing:
        raise ConfigError(
            f"Missing required environment variable(s): {', '.join(missing)}. "
            "Copy .env.example to .env and fill in your keys."
        )


def setup_logging(level: str | None = None) -> None:
    """Configure logging once for the whole app.

    The level comes from the argument, else the LOG_LEVEL environment variable,
    else INFO. Logs go to stderr so they never mix with a CLI's printed report.
    """
    level_name = (level or os.getenv("LOG_LEVEL") or "INFO").upper()
    logging.basicConfig(
        level=getattr(logging, level_name, logging.INFO),
        format="%(asctime)s %(levelname)-7s %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        force=True,
    )
    # These libraries log every request at INFO/DEBUG, which drowns out our messages.
    for noisy in ("httpx", "httpcore", "urllib3", "hpack", "tavily"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
