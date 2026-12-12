"""Deterministic tools used by the pipeline: web search (Tavily) and page scraping."""

import ipaddress
import logging
import os
import socket
import time
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from tavily import TavilyClient
from tenacity import (
    before_sleep_log,
    retry,
    retry_if_not_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from config import ConfigError, require_env

logger = logging.getLogger(__name__)

MAX_SCRAPE_CHARS = 4000
SNIPPET_CHARS = 500
REQUEST_TIMEOUT = 8
ALLOWED_CONTENT_TYPES = ("text/html", "application/xhtml+xml", "text/plain")

# Scraper safety limits
MAX_DOWNLOAD_BYTES = 1_000_000     # stop reading a page after ~1 MB
SCRAPE_DEADLINE_SECONDS = 15       # total time allowed per page, including redirects
MAX_REDIRECTS = 3
ALLOWED_PORTS = {None, 80, 443}    # None = the scheme's default port

# Retry transient API failures (rate limits, network blips) with exponential backoff.
# Configuration errors are never retried because retrying cannot fix them.
retry_api = retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=8),
    retry=retry_if_not_exception_type(ConfigError),
    before_sleep=before_sleep_log(logger, logging.WARNING),
    reraise=True,
)


@dataclass(frozen=True)
class Source:
    """One search result, exactly as returned by the search API."""

    title: str
    url: str
    snippet: str


class ScrapeError(Exception):
    """Raised when a page cannot be fetched safely or has no readable text."""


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
    logger.info("Search returned %d sources", len(sources))
    return sources


def check_url_is_safe(url: str) -> None:
    """Raise ScrapeError unless `url` is a plain public web address.

    Search results are untrusted input. Without this check, a result such as
    http://169.254.169.254/ (cloud metadata) or http://localhost:8000/ would make
    our own server fetch internal resources on an attacker's behalf (SSRF).

    Known limit: the hostname is resolved here and again by `requests`. A hostile
    DNS server could answer differently the second time ("DNS rebinding"). Fully
    closing that gap needs connection pinning, which is overkill for this project.
    """
    parts = urlparse(url)
    if parts.scheme not in ("http", "https"):
        raise ScrapeError(f"blocked: unsupported scheme '{parts.scheme}'")
    host = parts.hostname
    if not host:
        raise ScrapeError("blocked: URL has no host")
    if parts.username or parts.password:
        raise ScrapeError("blocked: URL contains credentials")
    try:
        port = parts.port
    except ValueError:
        raise ScrapeError("blocked: invalid port") from None
    if port not in ALLOWED_PORTS:
        raise ScrapeError(f"blocked: port {port} is not allowed")

    try:
        addresses = socket.getaddrinfo(
            host, port or (443 if parts.scheme == "https" else 80), proto=socket.IPPROTO_TCP
        )
    except socket.gaierror as e:
        raise ScrapeError(f"could not resolve host: {e}") from e

    for info in addresses:
        ip = ipaddress.ip_address(info[4][0].split("%")[0])  # strip IPv6 zone id
        # is_global is False for private, loopback, link-local, reserved and
        # shared-address ranges, so one check covers all of them.
        if not ip.is_global:
            raise ScrapeError(f"blocked: host resolves to non-public address {ip}")


def scrape_url(url: str) -> str:
    """Fetch a page and return its clean text (truncated). Raises ScrapeError on failure.

    Every hop of a redirect chain is re-checked, so a public page cannot bounce us
    to an internal address.
    """
    deadline = time.monotonic() + SCRAPE_DEADLINE_SECONDS
    current = url
    for _ in range(MAX_REDIRECTS + 1):
        check_url_is_safe(current)
        try:
            resp = requests.get(
                current,
                timeout=REQUEST_TIMEOUT,
                headers={"User-Agent": "Mozilla/5.0"},
                stream=True,
                allow_redirects=False,  # we follow redirects ourselves to validate each one
            )
        except requests.RequestException as e:
            raise ScrapeError(f"request failed: {e}") from e

        with resp:
            if resp.is_redirect:
                location = resp.headers.get("Location")
                if not location:
                    raise ScrapeError("redirect without a Location header")
                current = urljoin(current, location)
                continue
            return _extract_text(resp, deadline)

    raise ScrapeError("too many redirects")


def _extract_text(resp: requests.Response, deadline: float) -> str:
    try:
        resp.raise_for_status()
    except requests.HTTPError as e:
        raise ScrapeError(f"request failed: {e}") from e

    content_type = resp.headers.get("Content-Type", "").lower()
    if not any(t in content_type for t in ALLOWED_CONTENT_TYPES):
        raise ScrapeError(f"unsupported content type: {content_type or 'unknown'}")

    # Read at most MAX_DOWNLOAD_BYTES, and give up if a slow server drips data.
    chunks, size = [], 0
    try:
        for chunk in resp.iter_content(chunk_size=8192):
            if time.monotonic() > deadline:
                raise ScrapeError("timed out while downloading")
            chunks.append(chunk)
            size += len(chunk)
            if size >= MAX_DOWNLOAD_BYTES:
                break
    except requests.RequestException as e:
        raise ScrapeError(f"download failed: {e}") from e
    body = b"".join(chunks)[:MAX_DOWNLOAD_BYTES]

    soup = BeautifulSoup(body, "html.parser")  # bytes: BeautifulSoup detects the encoding
    for tag in soup(["script", "style", "noscript", "nav", "footer", "header", "aside", "form"]):
        tag.decompose()

    text = soup.get_text(separator=" ", strip=True)
    if not text:
        raise ScrapeError("page contained no readable text")
    return text[:MAX_SCRAPE_CHARS]
