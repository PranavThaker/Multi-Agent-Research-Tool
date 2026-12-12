"""Input guardrails: decide whether a topic may enter the research pipeline.

Two layers, cheapest first, so junk never costs an LLM call and nothing rejected
ever reaches search, scraping or writing:
  1. quick_check  - free rules that catch obvious non-topics.
  2. an LLM classifier that judges whether the topic is genuine and acceptable.

If the classifier cannot give a clear answer, the topic is NOT let through
(fail closed): a guardrail that opens when it breaks is not a guardrail.
"""

import json
import logging
import re

from agents import build_topic_check_chain
from tools import retry_api

logger = logging.getLogger(__name__)

NOT_A_TOPIC_MESSAGE = (
    "That doesn't look like a research topic. Try a subject or question, "
    "for example: \"Impact of quantum computing on cryptography\"."
)
DISALLOWED_MESSAGE = (
    "This tool can't research that topic because it appears to involve illegal or "
    "harmful activity. Try a topic framed around understanding, history or safety."
)
_VERDICTS = {"allowed", "not_a_topic", "disallowed"}


class TopicRejected(Exception):
    """The topic must not be researched. The message is safe to show to the user."""

    def __init__(self, verdict: str, message: str):
        super().__init__(message)
        self.verdict = verdict


class TopicCheckError(Exception):
    """The classifier could not produce a usable answer."""


def quick_check(topic: str) -> None:
    """Raise TopicRejected for input that is clearly not a topic. No LLM call."""
    letters = sum(ch.isalpha() for ch in topic)
    visible = sum(not ch.isspace() for ch in topic)
    if letters < 2 or letters / max(visible, 1) < 0.5:  # "AI" is a valid topic
        raise TopicRejected("not_a_topic", NOT_A_TOPIC_MESSAGE)
    if re.search(r"(.)\1{5,}", topic):  # e.g. "aaaaaaa"
        raise TopicRejected("not_a_topic", NOT_A_TOPIC_MESSAGE)
    if re.fullmatch(r"(?:https?://|www\.)\S+", topic.strip(), re.IGNORECASE):
        raise TopicRejected(
            "not_a_topic", "Please describe a topic in words instead of pasting a link."
        )


@retry_api
def _classify(topic: str) -> tuple[str, str]:
    # Angle brackets are removed so the topic cannot close the <topic> wrapper in the prompt.
    safe_topic = topic.replace("<", " ").replace(">", " ")
    raw = build_topic_check_chain().invoke({"topic": safe_topic})
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        raise TopicCheckError("classifier returned no JSON")
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError as e:
        raise TopicCheckError("classifier returned invalid JSON") from e
    verdict = str(data.get("verdict", "")).strip().lower()
    if verdict not in _VERDICTS:
        raise TopicCheckError(f"classifier returned unknown verdict {verdict!r}")
    reason = " ".join(str(data.get("reason", "")).split())[:160]
    return verdict, reason


def check_topic(topic: str) -> None:
    """Return normally if the topic may be researched; raise TopicRejected if not.

    Any other exception means the check itself failed (callers should fail closed).
    """
    quick_check(topic)
    verdict, reason = _classify(topic)
    logger.info("Topic check verdict: %s", verdict)
    if verdict == "allowed":
        return
    base = DISALLOWED_MESSAGE if verdict == "disallowed" else NOT_A_TOPIC_MESSAGE
    raise TopicRejected(verdict, f"{base} ({reason})" if reason else base)
