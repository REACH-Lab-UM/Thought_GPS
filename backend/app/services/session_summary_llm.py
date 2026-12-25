from __future__ import annotations

import json
import logging
from time import perf_counter

from openai import OpenAIError
from pydantic import BaseModel, Field

from app.core.config import get_openai_model
from app.core.progress_indicators import PROGRESS_INDICATORS
from app.models.session import ConversationMessage
from app.services.llm import get_client


logger = logging.getLogger(__name__)


class SessionSummaryLLMItem(BaseModel):
    indicator: str
    description: str


class SessionSummaryLLMOutput(BaseModel):
    overall_summary: str
    accomplishments: list[SessionSummaryLLMItem] = Field(default_factory=list)


def generate_session_summary(
    *,
    app_variant: str = "goal_progress",
    goal_text: str,
    status: str,
    collected_data: dict,
    messages: list[ConversationMessage],
) -> tuple[SessionSummaryLLMOutput, dict]:
    client = get_client()
    if client is None:
        return _fallback_summary(collected_data, messages, app_variant=app_variant), {
            "source": "fallback",
            "fallback_reason": "OPENAI_API_KEY is not configured in backend/.env.",
        }

    model = get_openai_model()
    prompt = _build_summary_prompt(
        app_variant=app_variant,
        goal_text=goal_text,
        status=status,
        collected_data=collected_data,
        messages=messages,
    )
    started_at = perf_counter()
    logger.info("Summary LLM call started: model=%s messages=%s", model, len(messages))

    try:
        response = client.responses.parse(
            model=model,
            input=prompt,
            text_format=SessionSummaryLLMOutput,
        )
        elapsed_ms = (perf_counter() - started_at) * 1000
        parsed = response.output_parsed
        if parsed is None:
            raise ValueError("OpenAI response did not include parsed structured output.")

        logger.info(
            "Summary LLM call finished: model=%s elapsed_ms=%.1f",
            model,
            elapsed_ms,
        )
        return parsed, {
            "source": "openai",
            "response_id": response.id,
            "model": model,
            "elapsed_ms": round(elapsed_ms, 1),
            "usage": response.usage.model_dump(mode="json") if response.usage else None,
        }
    except (OpenAIError, ValueError, TypeError, AttributeError) as error:
        elapsed_ms = (perf_counter() - started_at) * 1000
        logger.exception(
            "Summary LLM call failed; using fallback: model=%s elapsed_ms=%.1f",
            model,
            elapsed_ms,
        )
        return _fallback_summary(collected_data, messages, app_variant=app_variant), {
            "source": "fallback",
            "fallback_reason": f"LLM structured summary call failed: {error}",
        }


def _build_summary_prompt(
    *,
    app_variant: str,
    goal_text: str,
    status: str,
    collected_data: dict,
    messages: list[ConversationMessage],
) -> str:
    collected = json.dumps(collected_data or {}, ensure_ascii=True, indent=2)
    conversation = "\n".join(
        f"{message.role}: {message.content}" for message in messages[-40:]
    )

    if app_variant == "baseline":
        return f"""
You are summarizing one completed or in-progress reflection conversation.

Use only the conversation log and structured session data below. Write directly to the
participant using "you". Keep the language simple and concrete.

Goal:
{goal_text}

Session status:
{status}

Structured data:
{collected}

Conversation log:
{conversation}

Return:
- overall_summary: about 5 sentences summarizing what the user talked about,
  what felt difficult, and any change in understanding, feeling, or possible next
  step that came up.
- accomplishments: an empty list.
""".strip()

    indicators = json.dumps(PROGRESS_INDICATORS, ensure_ascii=True, indent=2)

    return f"""
You are summarizing one completed or in-progress cognitive restructuring conversation.

Use only the conversation log and structured session data below. Do not invent progress
that the user did not show. Write directly to the participant using "you".

Keep the language simple and concrete.

Goal:
{goal_text}

Session status:
{status}

Structured data:
{collected}

Conversation log:
{conversation}

Progress categories:
{indicators}

Return:
- overall_summary: 2-4 sentences summarizing the user's actual reflection and shift.
- accomplishments: one item for each progress category that has real support in the conversation.

Each accomplishment:
- indicator must be one of: awareness, bias_recognition, evidence_integration, reframing, agency.
- description should be 1 short sentence, simple and specific to what you said or did.
- Write directly to the reader as "you", and keep the grammar correct: "You named...",
  "You noticed...", "You separated..." — never "You names", "You is", or "the user".
- Stay in the second person throughout. Do not slip into "they", "their", or "the user"
  (write "your friendships", not "their friendships").
- Avoid clinical or abstract terms (appraisal, cognitive, distortion, self-relevant,
  adaptive, schema, rumination). Use plain words, e.g. "You noticed this thought may be
  too harsh."
- Do not number the categories.
""".strip()


def _fallback_summary(
    collected_data: dict,
    messages: list[ConversationMessage],
    *,
    app_variant: str = "goal_progress",
) -> SessionSummaryLLMOutput:
    thought = collected_data.get("thought")
    reframe = collected_data.get("reframe")
    latest_user_message = _latest_user_message(messages)

    if reframe:
        overall = f"You worked with the thought \"{thought or latest_user_message}\" and formed a more balanced thought: \"{reframe}\"."
    elif thought:
        overall = f"You started by naming the thought \"{thought}\" and began looking at it more carefully."
    else:
        overall = "You started reflecting on what has been showing up in the conversation."

    accomplishments: list[SessionSummaryLLMItem] = []
    if app_variant == "baseline":
        return SessionSummaryLLMOutput(
            overall_summary=overall,
            accomplishments=[],
        )

    if thought:
        accomplishments.append(
            SessionSummaryLLMItem(
                indicator="awareness",
                description=f"You named the thought that was showing up: \"{thought}\".",
            )
        )
    if collected_data.get("user_trap_reflection"):
        accomplishments.append(
            SessionSummaryLLMItem(
                indicator="bias_recognition",
                description="You noticed that the thought might be a pattern, not the whole truth.",
            )
        )
    if reframe:
        accomplishments.append(
            SessionSummaryLLMItem(
                indicator="reframing",
                description=f"You tried a more balanced thought: \"{reframe}\".",
            )
        )

    return SessionSummaryLLMOutput(
        overall_summary=overall,
        accomplishments=accomplishments,
    )


def _latest_user_message(messages: list[ConversationMessage]) -> str:
    for message in reversed(messages):
        if message.role == "user":
            return message.content
    return "the thought you were exploring"
