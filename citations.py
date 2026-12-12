"""Cleans citation markers the LLM copies from our <scraped_page> wrappers.

Scraped pages are wrapped in <scraped_page title="..." url="..."> tags so the model
can tell data from instructions. Some models imitate that markup as inline
citations, e.g.  ...quantum ones" 【scraped_page title="How Quantum..."】.  Those
markers are noise in the finished report, so they are turned into a normal
markdown link when the title matches a known source, and dropped otherwise.
"""

import re
from typing import Iterable

# Brackets the model may use in place of < and >, including full-width and
# lenticular forms.
_OPEN = "<＜⟨〈【"
_CLOSE = ">＞⟩〉】"
_ANY = _OPEN + _CLOSE

_OPEN_MARKER = re.compile(rf"[{_OPEN}]\s*scraped_page\b([^{_ANY}\n]*)[{_CLOSE}]", re.IGNORECASE)
_CLOSE_MARKER = re.compile(rf"[{_OPEN}]\s*/\s*scraped_page[^{_ANY}\n]*[{_CLOSE}]", re.IGNORECASE)
_TITLE_ATTR = re.compile(r'title\s*=\s*"([^"]*)"', re.IGNORECASE)
_URL_ATTR = re.compile(r'url\s*=\s*"([^"]*)"', re.IGNORECASE)


def _normalise(title: str) -> str:
    return title.replace('"', "'").strip().lower()


def clean_citation_markers(text: str, sources: Iterable[tuple[str, str]]) -> str:
    """Replace scraped_page markers in `text`. `sources` is (title, url) pairs."""
    if "scraped_page" not in text.lower():
        return text
    sources = list(sources)
    known_urls = {url for _, url in sources}
    by_title = {_normalise(title): url for title, url in sources}

    def find_url(title: str) -> str | None:
        key = _normalise(title)
        if key in by_title:
            return by_title[key]
        for known, url in by_title.items():  # tolerate shortened or extended titles
            if min(len(key), len(known)) >= 8 and (known.startswith(key) or key.startswith(known)):
                return url
        return None

    def replace(match: re.Match) -> str:
        attrs = match.group(1)
        title_match = _TITLE_ATTR.search(attrs)
        url_match = _URL_ATTR.search(attrs)
        title = title_match.group(1).strip() if title_match else ""
        url = url_match.group(1) if url_match else (find_url(title) if title else None)
        if title and url in known_urls:  # never link to a URL that is not a real source
            label = re.sub(r"[\[\]|]", " ", title).strip()
            return f" ([{label}]({url}))"
        return ""

    text = _OPEN_MARKER.sub(replace, text)
    return _CLOSE_MARKER.sub("", text)
