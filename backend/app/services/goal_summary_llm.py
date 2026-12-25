from __future__ import annotations

import logging
from typing import Optional

from openai import OpenAIError
from pydantic import BaseModel

from app.core.config import get_openai_model
from app.services.llm import get_client

logger = logging.getLogger(__name__)


class GoalSummaryOutput(BaseModel):
    short_goal: str


_PROMPT = """
You turn a user's self-improvement goal into a short, natural phrase that can be
dropped into the sentence: "As you work toward ___, ...".

Rules:
- Return a lowercase phrase that completes "working toward ___" naturally.
- Keep it under 8 words. Capture the heart of the goal, not every detail.
- Use the user's own framing. Do not add advice, judgement, or reinterpretation.
- No quotation marks and no trailing punctuation.

Examples:
Goal: "Feel less anxious when I'm outside while my dog is off leash"
short_goal: feeling less anxious outdoors

Goal: "Stop procrastinating on my dissertation and actually write every day"
short_goal: writing more consistently

Goal: "I want to be less of a people pleaser at work"
short_goal: people-pleasing less at work

User's goal:
{goal_text}
""".strip()


def summarize_goal(goal_text: str) -> Optional[str]:
    """Return a short natural-language phrase for the goal, or None if unavailable.

    Used only to make the opening message read naturally. Any failure (no API key,
    LLM error, empty result) returns None so the caller can fall back gracefully.
    """
    text = (goal_text or "").strip()
    if not text:
        return None

    client = get_client()
    if client is None:
        return None

    try:
        response = client.responses.parse(
            model=get_openai_model(),
            input=_PROMPT.format(goal_text=text),
            text_format=GoalSummaryOutput,
        )
        parsed = response.output_parsed
        if parsed is None:
            return None
        short_goal = parsed.short_goal.strip().strip('"').rstrip(".")
        return short_goal or None
    except (OpenAIError, ValueError, TypeError, AttributeError):
        logger.exception("Goal summary LLM call failed; falling back to goal text.")
        return None
