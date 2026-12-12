"""Builds a downloadable PDF of a research report (markdown -> HTML -> PDF)."""

import html
import logging
import re
import unicodedata
from datetime import datetime

import markdown
from fpdf import FPDF
from fpdf.fonts import FontFace

logger = logging.getLogger(__name__)

# The built-in PDF fonts only cover Latin-1, so common "smart" punctuation that
# LLMs love to produce is mapped to plain equivalents. Anything else outside
# Latin-1 (e.g. non-Latin scripts) is replaced with "?".
_REPLACEMENTS = {
    "‘": "'", "’": "'", "“": '"', "”": '"',
    "–": "-", "—": "-", "−": "-", "…": "...",
    "•": "*", " ": " ", "​": "", "→": "->",
    "≥": ">=", "≤": "<=", "≈": "~",
}

_TAG_STYLES = {
    "h1": FontFace(size_pt=17, emphasis="BOLD"),
    "h2": FontFace(size_pt=14, emphasis="BOLD"),
    "h3": FontFace(size_pt=12, emphasis="BOLD"),
    "a": FontFace(color="#3b5bdb", emphasis="UNDERLINE"),
}


def _clean_char(ch: str) -> str:
    if ord(ch) < 256:  # Latin-1: supported as is
        return ch
    if ch in _REPLACEMENTS:
        return _REPLACEMENTS[ch]
    category = unicodedata.category(ch)
    if category == "Pd":  # any dash or hyphen variant, e.g. the non-breaking hyphen U+2011
        return "-"
    if category == "Zs":  # any exotic space, e.g. the narrow no-break space U+202F
        return " "
    if category == "Cf":  # invisible formatting marks
        return ""
    decomposed = unicodedata.normalize("NFKD", ch)  # e.g. the "fi" ligature -> "fi"
    if all(ord(c) < 256 for c in decomposed):
        return "".join(c for c in decomposed if not unicodedata.combining(c))
    return "?"


def _clean(text: str) -> str:
    return "".join(_clean_char(ch) for ch in text)


# fpdf2's HTML renderer only understands a small set of tags. Anything else is
# dropped (keeping its text). This also matters for safety: report text comes from
# an LLM that read untrusted web pages, and fpdf2 would otherwise download any
# <img src="..."> URL that slipped through as raw HTML or markdown.
_ALLOWED_TAGS = "p|h[1-6]|ul|ol|li|strong|b|em|i|a|code|pre|blockquote|table|thead|tbody|tr|th|td|br|hr"
_DISALLOWED_TAG = re.compile(rf"</?(?!(?:{_ALLOWED_TAGS})\b)[a-zA-Z][^>]*>")
_ANY_TAG = re.compile(r"<[^>]*>")
_TABLE_CELL = re.compile(r"(<t[dh]\b[^>]*>)(.*?)(</t[dh]>)", re.IGNORECASE | re.DOTALL)
_LINE_BREAK_TAGS = re.compile(r"</(?:p|h[1-6]|li|tr|blockquote|pre)>|<br\s*/?>", re.IGNORECASE)


_TABLE_BLOCK = re.compile(r"<table\b.*?</table>", re.IGNORECASE | re.DOTALL)
_TABLE_ROW = re.compile(r"<tr\b[^>]*>(.*?)</tr>", re.IGNORECASE | re.DOTALL)
_CELL_CONTENT = re.compile(r"<t[dh]\b[^>]*>(.*?)</t[dh]>", re.IGNORECASE | re.DOTALL)
_CELL_OPEN = re.compile(r"<(t[dh])\b([^>]*)>", re.IGNORECASE)


def _size_table_columns(table_html: str) -> str:
    """Give columns widths in proportion to their content.

    fpdf2 splits columns equally by default, so a narrow "#" column would be as wide
    as a long explanation. Widths set on the first row apply to the whole table.
    """
    rows = [_CELL_CONTENT.findall(r) for r in _TABLE_ROW.findall(table_html)]
    if not rows:
        return table_html
    ncols = len(rows[0])
    if ncols < 2 or any(len(r) > ncols for r in rows):
        return table_html
    longest = [0] * ncols
    for row in rows:
        for i, cell in enumerate(row):
            longest[i] = max(longest[i], len(html.unescape(cell).strip()))
    weights = [min(max(n, 6), 60) for n in longest]
    percents = [round(100 * w / sum(weights), 1) for w in weights]

    def add_widths(match: re.Match) -> str:
        counter = iter(percents)
        return _CELL_OPEN.sub(
            lambda m: f'<{m.group(1)} width="{next(counter)}%"{m.group(2)}>', match.group(0)
        )

    first_row = re.search(r"<tr\b[^>]*>.*?</tr>", table_html, re.IGNORECASE | re.DOTALL)
    return table_html[: first_row.start()] + add_widths(first_row) + table_html[first_row.end():]


def _md_to_html(text: str) -> str:
    rendered = markdown.markdown(_clean(text), extensions=["tables", "fenced_code"])
    rendered = _DISALLOWED_TAG.sub("", rendered)
    # fpdf2 cannot render formatting (bold, italic, links) inside table cells and
    # raises if a cell mixes plain text with a tag, so keep only the cell's text.
    rendered = _TABLE_CELL.sub(lambda m: m.group(1) + _ANY_TAG.sub("", m.group(2)) + m.group(3), rendered)
    rendered = _TABLE_BLOCK.sub(lambda m: _size_table_columns(m.group(0)), rendered)
    # Left-align text (fpdf2 justifies paragraphs by default). The white background on
    # body cells also forces a normal font: without it fpdf2 leaves the bold header
    # style switched on for every row below the header.
    rendered = rendered.replace("<p>", '<p align="left">')
    return re.sub(r"<td\b", '<td align="left" bgcolor="#ffffff"', rendered)


def _md_to_plain_text(text: str) -> str:
    """Last-resort rendering: the report as unformatted text."""
    rendered = _LINE_BREAK_TAGS.sub("\n", markdown.markdown(_clean(text)))
    return _clean(html.unescape(_ANY_TAG.sub("", rendered))).strip()


class _ReportPDF(FPDF):
    def footer(self) -> None:
        self.set_y(-15)
        self.set_font("Helvetica", size=8)
        self.set_text_color(120, 120, 120)
        self.cell(0, 10, f"Page {self.page_no()}/{{nb}}", align="C")
        self.set_text_color(0, 0, 0)


def build_pdf(
    topic: str,
    created_at: datetime | None,
    report: str,
    feedback: str | None,
    score: float | None,
    initial_score: float | None,
    sources: list[dict],
) -> bytes:
    """Return the PDF bytes. Falls back to plain text if rich formatting fails."""
    args = (topic, created_at, report, feedback, score, initial_score, sources)
    try:
        return _render(*args, rich=True)
    except Exception:
        # LLM output is unpredictable; a formatting quirk must not mean "no PDF".
        logger.warning("Rich PDF rendering failed; retrying as plain text", exc_info=True)
        return _render(*args, rich=False)


def _write_heading(pdf: FPDF, text: str, rich: bool) -> None:
    if rich:
        pdf.set_font("Helvetica", size=11)
        pdf.write_html(f"<h2>{html.escape(text)}</h2>", tag_styles=_TAG_STYLES)
    else:
        pdf.set_font("Helvetica", "B", 14)
        pdf.multi_cell(0, 8, text, new_x="LMARGIN", new_y="NEXT")


def _write_markdown(pdf: FPDF, text: str, rich: bool) -> None:
    pdf.set_font("Helvetica", size=11)
    if rich:
        pdf.write_html(_md_to_html(text), tag_styles=_TAG_STYLES)
    else:
        pdf.multi_cell(0, 6, _md_to_plain_text(text), new_x="LMARGIN", new_y="NEXT")


def _render(
    topic: str,
    created_at: datetime | None,
    report: str,
    feedback: str | None,
    score: float | None,
    initial_score: float | None,
    sources: list[dict],
    rich: bool,
) -> bytes:
    pdf = _ReportPDF()
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.set_title(_clean(topic))
    pdf.alias_nb_pages()
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 20)
    pdf.multi_cell(0, 9, _clean(topic), new_x="LMARGIN", new_y="NEXT")

    meta = []
    if created_at:
        meta.append(created_at.strftime("%d %b %Y"))
    if score is not None:
        label = f"Critic score {score:g}/10"
        if initial_score is not None:
            label += f" (improved from {initial_score:g}/10 after revision)"
        meta.append(label)
    if meta:
        pdf.set_font("Helvetica", size=9)
        pdf.set_text_color(110, 110, 110)
        pdf.multi_cell(0, 6, " | ".join(meta), new_x="LMARGIN", new_y="NEXT")
        pdf.set_text_color(0, 0, 0)
    pdf.ln(4)

    pdf.set_font("Helvetica", size=11)
    _write_markdown(pdf, report, rich)

    if feedback:
        pdf.ln(4)
        _write_heading(pdf, "Critic review", rich)
        _write_markdown(pdf, feedback, rich)

    if sources:
        pdf.ln(4)
        _write_heading(pdf, "Sources found", rich)
        if rich:
            items = "".join(
                f'<li>{html.escape(_clean(s["title"]))}<br>'
                f'<a href="{html.escape(s["url"], quote=True)}">{html.escape(_clean(s["url"]))}</a></li>'
                for s in sources
            )
            pdf.set_font("Helvetica", size=11)
            pdf.write_html(f"<ul>{items}</ul>", tag_styles=_TAG_STYLES)
        else:
            pdf.set_font("Helvetica", size=11)
            for s in sources:
                pdf.multi_cell(0, 6, f"- {_clean(s['title'])}\n  {_clean(s['url'])}", new_x="LMARGIN", new_y="NEXT")

    return bytes(pdf.output())
