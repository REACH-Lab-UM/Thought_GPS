from __future__ import annotations

import logging
from time import perf_counter

from openai import OpenAIError

from app.core.config import get_openai_model
from app.models.session import ConversationMessage
from app.services.llm import get_client
from app.services.session_fallback import generate_fallback_output
from app.services.session_llm_types import SessionLLMOutput
from app.services.session_prompt import build_prompt

logger = logging.getLogger(__name__)


def generate_session_response(
        *,
        goal_text: str,
        current_stage: str,
        collected_data: dict,
        recent_messages: list[ConversationMessage],
) -> tuple[SessionLLMOutput, dict]:
    """Call the LLM for a structured session turn, or return a local fallback."""
    client = get_client()

    if client is None:
        logger.info("Conversation LLM skipped: no OPENAI_API_KEY; using fallback.")
        output = generate_fallback_output(current_stage, collected_data, recent_messages)
        return output, {
            "source": "fallback",
            "fallback_reason": "OPENAI_API_KEY is not configured in backend/.env.",
        }

    model = get_openai_model()
    prompt = build_prompt(
        goal_text=goal_text,
        current_stage=current_stage,
        collected_data=collected_data,
        recent_messages=recent_messages,
    )

    started_at = perf_counter()
    logger.info(
        "Conversation LLM call started: model=%s stage=%s messages=%s",
        model,
        current_stage,
        len(recent_messages),
    )

    try:
        response = client.responses.parse(
            model=model,
            input=prompt,
            text_format=SessionLLMOutput,
        )
        elapsed_ms = (perf_counter() - started_at) * 1000
        parsed = response.output_parsed

        if parsed is None:
            raise ValueError("OpenAI response did not include parsed structured output.")

        raw_output = {
            "source": "openai",
            "response_id": response.id,
            "model": model,
            "input_stage": current_stage,
            "output_stage": parsed.next_stage,
            "elapsed_ms": round(elapsed_ms, 1),
            "usage": response.usage.model_dump(mode="json") if response.usage else None,
        }

        logger.info(
            "Conversation LLM call finished: model=%s stage=%s next_stage=%s elapsed_ms=%.1f",
            model,
            current_stage,
            parsed.next_stage,
            elapsed_ms,
        )

        return parsed, raw_output

    except (OpenAIError, ValueError, TypeError, AttributeError) as error:
        elapsed_ms = (perf_counter() - started_at) * 1000
        logger.exception(
            "Conversation LLM call failed; using fallback: model=%s stage=%s elapsed_ms=%.1f",
            model,
            current_stage,
            elapsed_ms,
        )
        output = generate_fallback_output(current_stage, collected_data, recent_messages)
        return output, {
            "source": "fallback",
            "fallback_reason": f"LLM structured call failed: {error}",
        }
