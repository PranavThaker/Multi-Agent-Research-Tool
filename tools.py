"""Deterministic tools used by the pipeline: web search (Tavily) and page scraping."""

import os
from dataclasses import dataclass

import requests
from bs4 import BeautifulSoup
from tavily import TavilyClient
from tenacity import retry, retry_if_not_exception_type, stop_after_attempt, wait_exponential

from config import ConfigError, require_env

MAX_SCRAPE_CHARS = 4000
SNIPPET_CHARS = 500
REQUEST_TIMEOUT = 8
ALLOWED_CONTENT_TYPES = ("text/html", "application/xhtml+xml", "text/plain")

# Retry transient API failures (rate limits, network blips) with exponential backoff.
# Configuration errors are never retried because retrying cannot fix them.
retry_api = retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=8),
    retry=retry_if_not_exception_type(ConfigError),
    reraise=True,
)


@dataclass(frozen=True)
class Source:
    """One search result, exactly as returned by the search API."""

    title: str
    url: str
    snippet: str


class ScrapeError(Exception):
    """Raised when a page cannot be fetched or has no readable text."""


@retry_api
def search_web(query: str, max_results: int = 5) -> list[Source]:
    """Search the web with Tavily and return structured sources.

    URLs come straight from the API response, so they cannot be altered or invented.
    """
    require_env("TAVILY_API_KEY")
    client = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))
    response = client.search(query=query, max_results=max_results)

    sources = []
    for item in response.get("results", []):
        url = item.get("url")
        if not url:
            continue
        sources.append(
            Source(
                title=item.get("title") or url,
                url=url,
                snippet=(item.get("content") or "")[:SNIPPET_CHARS],
            )
        )
    return sources


def scrape_url(url: str) -> str:
    """Fetch a page and return its clean text (truncated). Raises ScrapeError on failure."""
    try:
        resp = requests.get(
            url, timeout=REQUEST_TIMEOUT, headers={"User-Agent": "Mozilla/5.0"}
        )
        resp.raise_for_status()
    except requests.RequestException as e:
        raise ScrapeError(f"request failed: {e}") from e

    content_type = resp.headers.get("Content-Type", "").lower()
    if not any(t in content_type for t in ALLOWED_CONTENT_TYPES):
        raise ScrapeError(f"unsupported content type: {content_type or 'unknown'}")

    soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "nav", "footer", "header", "aside", "form"]):
        tag.decompose()

    text = soup.get_text(separator=" ", strip=True)
    if not text:
        raise ScrapeError("page contained no readable text")
    return text[:MAX_SCRAPE_CHARS]
