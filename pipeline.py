import sys
from typing import Callable

from agents import build_critic_chain, build_writer_chain
from config import ConfigError, require_env
from tools import ScrapeError, Source, retry_api, scrape_url, search_web

MAX_SOURCES = 5       # sources requested from the search API
PAGES_TO_READ = 3     # successfully scraped pages we want to collect


class PipelineError(Exception):
    """A pipeline step failed. `state` holds whatever was produced before the failure."""

    def __init__(self, message: str, state: dict | None = None):
        super().__init__(message)
        self.state = state or {}


def _banner(text: str) -> None:
    print("\n" + "=" * 50)
    print(text)
    print("=" * 50)


def _format_sources(sources: list[Source]) -> str:
    return "\n--------------------\n".join(
        f"SOURCE {i}\nTitle: {s.title}\nURL: {s.url}\nSnippet: {s.snippet}"
        for i, s in enumerate(sources, 1)
    )


def run_research_pipeline(
    topic: str, progress: Callable[[int, str], None] | None = None
) -> dict:
    """Run search -> read -> write -> critique and return the collected state.

    `progress(step, message)` is called as each step starts, so a caller (CLI, API)
    can report live status. Steps are numbered 1-4.
    """
    def notify(step: int, message: str) -> None:
        if progress:
            progress(step, message)

    topic = topic.strip()
    if not topic:
        raise ValueError("Topic must not be empty.")

    # Fail fast, before spending any API calls.
    require_env("GROQ_API_KEY", "TAVILY_API_KEY")

    state: dict = {}

    # Step 1 - search (deterministic: URLs come straight from the search API)
    _banner("Step 1 - Searching the web ...")
    notify(1, "Searching the web")
    try:
        sources = search_web(topic, max_results=MAX_SOURCES)
    except Exception as e:
        raise PipelineError(f"Search failed after retries: {e}", state) from e
    if not sources:
        raise PipelineError("Search returned no results. Try a different topic.", state)

    state["sources"] = sources
    state["search_results"] = _format_sources(sources)
    print(f"\nFound {len(sources)} sources:\n{state['search_results']}")

    # Step 2 - read: scrape pages until we have enough, skipping any that fail
    _banner("Step 2 - Reading sources ...")
    notify(2, "Reading sources")
    pages: list[str] = []
    scrape_errors: list[str] = []
    for source in sources:
        if len(pages) >= PAGES_TO_READ:
            break
        try:
            text = scrape_url(source.url)
        except ScrapeError as e:
            scrape_errors.append(f"{source.url}: {e}")
            print(f"  skipped {source.url} ({e})")
            continue
        pages.append(f"PAGE: {source.title}\nURL: {source.url}\nCONTENT:\n{text}")
        print(f"  read {source.url} ({len(text)} chars)")

    state["scrape_errors"] = scrape_errors
    if pages:
        state["scraped_content"] = "\n\n--------------------\n\n".join(pages)
    else:
        state["scraped_content"] = (
            "No pages could be scraped; rely only on the search snippets above."
        )
        print("  warning: no pages could be scraped, continuing with search snippets only")

    # Step 3 - write
    _banner("Step 3 - Writer is drafting the report ...")
    notify(3, "Writing the report")
    research_combined = (
        f"SEARCH RESULTS:\n{state['search_results']}\n\n"
        f"DETAILED SCRAPED CONTENT:\n{state['scraped_content']}"
    )
    try:
        writer_chain = build_writer_chain()
        state["report"] = retry_api(writer_chain.invoke)(
            {"topic": topic, "research": research_combined}
        )
    except Exception as e:
        raise PipelineError(f"Writer failed after retries: {e}", state) from e
    print("\nFinal report\n", state["report"])

    # Step 4 - critique (non-fatal: the report is still useful without it)
    _banner("Step 4 - Critic is reviewing the report ...")
    notify(4, "Reviewing the report")
    try:
        critic_chain = build_critic_chain()
        state["feedback"] = retry_api(critic_chain.invoke)({"report": state["report"]})
        print("\nCritic report\n", state["feedback"])
    except Exception as e:
        state["feedback"] = None
        print(f"\nCritic unavailable ({e}); returning the report without a review.")

    return state


if __name__ == "__main__":
    topic = input("\nEnter a research topic: ")
    try:
        run_research_pipeline(topic)
    except (ConfigError, ValueError) as e:
        print(f"\nError: {e}")
        sys.exit(1)
    except PipelineError as e:
        print(f"\nPipeline stopped: {e}")
        if e.state.get("search_results"):
            print("\nSources found before the failure:\n" + e.state["search_results"])
        sys.exit(1)
    except KeyboardInterrupt:
        print("\nCancelled.")
        sys.exit(130)
