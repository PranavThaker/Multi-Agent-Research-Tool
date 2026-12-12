import argparse
import logging
import re
import sys
import time
from typing import Callable

from agents import build_critic_chain, build_revision_chain, build_writer_chain
from citations import clean_citation_markers
from config import ConfigError, require_env, setup_logging
from guardrails import TopicRejected, check_topic
from tools import ScrapeError, Source, retry_api, scrape_url, search_web

logger = logging.getLogger(__name__)

MAX_SOURCES = 5       # sources requested from the search API
PAGES_TO_READ = 3     # successfully scraped pages we want to collect
REVISION_THRESHOLD = 7  # reports scoring below this get one revision pass

# A scraped page must not be able to close its own <scraped_page> wrapper and
# "escape" into the instructions part of the prompt.
_TAG_BREAKOUT = re.compile(r"</\s*scraped_page", re.IGNORECASE)


def parse_score(feedback: str | None) -> float | None:
    """Extract the 'Score : X/10' value from the critic's output, if present."""
    if not feedback:
        return None
    match = re.search(r"Score\s*:\s*(\d+(?:\.\d+)?)\s*/\s*10", feedback, re.IGNORECASE)
    return float(match.group(1)) if match else None


class PipelineError(Exception):
    """A pipeline step failed. `state` holds whatever was produced before the failure.

    `rejected` is True when the topic itself was refused by the guardrails.
    """

    def __init__(self, message: str, state: dict | None = None, rejected: bool = False):
        super().__init__(message)
        self.state = state or {}
        self.rejected = rejected


def _format_sources(sources: list[Source]) -> str:
    return "\n--------------------\n".join(
        f"SOURCE {i}\nTitle: {s.title}\nURL: {s.url}\nSnippet: {s.snippet}"
        for i, s in enumerate(sources, 1)
    )


def _format_page(source: Source, text: str) -> str:
    """Wrap scraped text in tags so the prompts can treat it as untrusted data."""
    safe_text = _TAG_BREAKOUT.sub("[/scraped_page", text)
    title = source.title.replace('"', "'")
    return f'<scraped_page title="{title}" url="{source.url}">\n{safe_text}\n</scraped_page>'


def run_research_pipeline(
    topic: str, progress: Callable[[int, str], None] | None = None
) -> dict:
    """Run check -> search -> read -> write -> critique (-> revise once); return the state.

    `progress(step, message)` is called as each step starts, so a caller (CLI, API)
    can report live status. Steps are numbered 1-6 (step 6 only runs if a revision is needed).
    A topic refused by the guardrails stops everything before any search happens.
    """
    def notify(step: int, message: str) -> None:
        if progress:
            progress(step, message)

    topic = topic.strip()
    if not topic:
        raise ValueError("Topic must not be empty.")

    # Fail fast, before spending any API calls.
    require_env("GROQ_API_KEY", "TAVILY_API_KEY")

    started = time.monotonic()
    logger.info("Pipeline started (topic length: %d chars)", len(topic))
    logger.debug("Topic: %s", topic)
    state: dict = {}

    # Step 1 - guardrails: refuse topics that are not genuine or not acceptable.
    # This runs before anything else, so a refused topic never reaches search or scraping.
    logger.info("Step 1/5: checking the topic")
    notify(1, "Checking the topic")
    try:
        check_topic(topic)
    except TopicRejected as e:
        logger.warning("Topic rejected (%s)", e.verdict)
        raise PipelineError(str(e), state, rejected=True) from e
    except Exception as e:  # the check itself failed: fail closed, never skip the guardrail
        logger.error("Topic check failed: %s", e)
        raise PipelineError(
            "Could not verify the topic right now. Please try again in a moment.", state
        ) from e

    # Step 2 - search (deterministic: URLs come straight from the search API)
    logger.info("Step 2/5: searching the web")
    notify(2, "Searching the web")
    try:
        sources = search_web(topic, max_results=MAX_SOURCES)
    except Exception as e:
        logger.error("Search failed after retries: %s", e)
        raise PipelineError(f"Search failed after retries: {e}", state) from e
    if not sources:
        logger.warning("Search returned no results")
        raise PipelineError("Search returned no results. Try a different topic.", state)

    state["sources"] = sources
    state["search_results"] = _format_sources(sources)

    # Step 3 - read: scrape pages until we have enough, skipping any that fail
    logger.info("Step 3/5: reading sources")
    notify(3, "Reading sources")
    pages: list[str] = []
    scrape_errors: list[str] = []
    for source in sources:
        if len(pages) >= PAGES_TO_READ:
            break
        try:
            text = scrape_url(source.url)
        except ScrapeError as e:
            scrape_errors.append(f"{source.url}: {e}")
            logger.warning("Skipped %s (%s)", source.url, e)
            continue
        pages.append(_format_page(source, text))
        logger.info("Read %s (%d chars)", source.url, len(text))

    state["scrape_errors"] = scrape_errors
    if pages:
        state["scraped_content"] = "\n\n".join(pages)
    else:
        state["scraped_content"] = (
            "No pages could be scraped; rely only on the search snippets above."
        )
        logger.warning("No pages could be scraped; continuing with search snippets only")

    # Step 4 - write
    logger.info("Step 4/5: writing the report")
    notify(4, "Writing the report")
    source_pairs = [(s.title, s.url) for s in sources]
    research_combined = (
        f"SEARCH RESULTS:\n{state['search_results']}\n\n"
        f"DETAILED SCRAPED CONTENT:\n{state['scraped_content']}"
    )
    try:
        writer_chain = build_writer_chain()
        state["report"] = clean_citation_markers(
            retry_api(writer_chain.invoke)({"topic": topic, "research": research_combined}),
            source_pairs,
        )
    except Exception as e:
        logger.error("Writer failed after retries: %s", e)
        raise PipelineError(f"Writer failed after retries: {e}", state) from e
    logger.info("Report drafted (%d chars)", len(state["report"]))

    # Step 5 - critique against the sources (non-fatal: the report is still useful without it)
    logger.info("Step 5/5: critic is reviewing the report")
    notify(5, "Reviewing the report")
    state["initial_score"] = None  # set only if a revision replaces the first draft
    state["feedback"] = None
    critic_chain = None
    try:
        critic_chain = build_critic_chain()
        state["feedback"] = retry_api(critic_chain.invoke)(
            {"report": state["report"], "research": research_combined}
        )
    except Exception as e:
        logger.warning("Critic unavailable (%s); returning the report without a review", e)

    # Step 6 - one revision pass if the critic scored the draft low
    score = parse_score(state["feedback"])
    logger.info("Critic score: %s", f"{score:g}/10" if score is not None else "not available")
    if score is not None and score < REVISION_THRESHOLD:
        logger.info("Score is below %d, revising once", REVISION_THRESHOLD)
        notify(6, "Improving the report")
        try:
            revised = clean_citation_markers(
                retry_api(build_revision_chain().invoke)(
                    {
                        "topic": topic,
                        "research": research_combined,
                        "report": state["report"],
                        "feedback": state["feedback"],
                    }
                ),
                source_pairs,
            )
            new_feedback = retry_api(critic_chain.invoke)(
                {"report": revised, "research": research_combined}
            )
            new_score = parse_score(new_feedback)
            # Keep the revision only if the critic does not rate it worse.
            if new_score is not None and new_score >= score:
                state.update(report=revised, feedback=new_feedback, initial_score=score)
                logger.info("Revision accepted: %g/10 -> %g/10", score, new_score)
            else:
                logger.info("Revision did not improve the score; keeping the original report")
        except Exception as e:
            logger.warning("Revision failed (%s); keeping the original report", e)

    logger.info("Pipeline finished in %.1fs", time.monotonic() - started)
    return state


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Research a topic and print a reviewed report.")
    parser.add_argument("topic", nargs="*", help="research topic (you are asked if omitted)")
    parser.add_argument("-v", "--verbose", action="store_true", help="show debug logs")
    args = parser.parse_args(argv)

    setup_logging("DEBUG" if args.verbose else None)
    topic = " ".join(args.topic) or input("\nEnter a research topic: ")

    try:
        state = run_research_pipeline(
            topic, progress=lambda step, message: print(f"[step {step}] {message} ...")
        )
    except (ConfigError, ValueError) as e:
        print(f"\nError: {e}", file=sys.stderr)
        return 1
    except PipelineError as e:
        print(f"\nPipeline stopped: {e}", file=sys.stderr)
        if e.state.get("search_results"):
            print("\nSources found before the failure:\n" + e.state["search_results"])
        return 1
    except KeyboardInterrupt:
        print("\nCancelled.", file=sys.stderr)
        return 130

    print("\n" + "=" * 50 + "\nREPORT\n" + "=" * 50 + "\n" + state["report"])
    if state["feedback"]:
        print("\n" + "=" * 50 + "\nCRITIC REVIEW\n" + "=" * 50 + "\n" + state["feedback"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
