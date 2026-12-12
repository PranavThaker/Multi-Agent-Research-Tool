"""Shared configuration helpers: loads .env and validates required API keys."""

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
