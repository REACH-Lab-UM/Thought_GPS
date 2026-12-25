from __future__ import annotations

from typing import Optional

from app.core.thinking_traps import THINKING_TRAP_BY_ID
from app.models.session import ConversationMessage
from app.services.session_llm_types import (
    ExtractedEmotion,
    MIN_REFRAMING_TURNS,
    MIN_THINKING_TRAPS_TO_EXPLORE,
    MIN_THINKING_TRAP_TURNS,
    SessionLLMOutput,
    ThinkingTrapCandidate,
)
from app.services.session_stage_rules import (
    build_completion_message,
    build_reframe_transition_message,
    build_reframing_followup_message,
    build_thinking_trap_followup_message,
    count_user_messages_in_stage,
    latest_user_message_from,
)


def generate_fallback_output(
    current_stage: str,
    collected_data: dict,
    recent_messages: list[ConversationMessage],
) -> SessionLLMOutput:
    latest_user_message = latest_user_message_from(recent_messages)

    if current_stage == "thought":
        stage_complete = bool(latest_user_message)

        return SessionLLMOutput(
            assistant_message=(
                "That sounds like an important thought to look at. What recent situation brought that thought up most clearly?"
                if stage_complete
                else "When you think about your goal, what negative or stressful thought shows up most strongly?"
            ),
            current_stage="thought",
            next_stage="situation" if stage_complete else "thought",
            stage_complete=stage_complete,
            extracted_thought=latest_user_message or None,
        )

    if current_stage == "situation":
        stage_complete = bool(latest_user_message)

        return SessionLLMOutput(
            assistant_message=(
                "What emotion comes up when you picture that situation, and how intense is it from 0 to 100?"
                if stage_complete
                else "What recent situation seemed to trigger that thought?"
            ),
            current_stage="situation",
            next_stage="emotion" if stage_complete else "situation",
            stage_complete=stage_complete,
            extracted_situation=latest_user_message or None,
        )

    if current_stage == "emotion":
        stage_complete = bool(latest_user_message)
        candidates = _fallback_trap_candidates(collected_data)

        focused_trap = candidates[0] if candidates else None
        focused_trap_id = focused_trap.trap_id if focused_trap else None
        focused_trap_name = focused_trap.display_name if focused_trap else "a thinking pattern"

        return SessionLLMOutput(
            assistant_message=(
                f"When emotions are strong, certain thought patterns can make a situation feel heavier or more certain than it actually is. "
                f"One possible pattern here might be {focused_trap_name}. This may or may not fit, but we can gently check it together. "
                f"What part of your thought makes the feared outcome feel convincing right now?"
                if stage_complete
                else "What emotion are you feeling, and if it fits, how intense is it from 0 to 100?"
            ),
            current_stage="emotion",
            next_stage="thinking_trap" if stage_complete else "emotion",
            stage_complete=stage_complete,
            extracted_emotions=_fallback_emotions(latest_user_message),
            thinking_trap_candidates=candidates,
            focused_trap_id=focused_trap_id,
            explored_trap_ids=[focused_trap_id] if focused_trap_id else [],
        )

    if current_stage == "thinking_trap":
        candidates = _fallback_trap_candidates(collected_data)
        trap_turns = count_user_messages_in_stage(recent_messages, "thinking_trap")

        focused_trap_id = _choose_fallback_focused_trap(
            candidates=candidates,
            trap_turns=trap_turns,
        )
        explored_trap_ids = _fallback_explored_trap_ids(
            candidates=candidates,
            trap_turns=trap_turns,
        )

        has_enough_turns = trap_turns >= MIN_THINKING_TRAP_TURNS
        has_enough_traps = len(explored_trap_ids) >= MIN_THINKING_TRAPS_TO_EXPLORE
        has_enough_reflection = has_enough_turns and has_enough_traps

        return SessionLLMOutput(
            assistant_message=(
                build_reframe_transition_message()
                if has_enough_reflection
                else build_thinking_trap_followup_message(
                    trap_turns=trap_turns,
                    explored_trap_count=len(explored_trap_ids),
                )
            ),
            current_stage="thinking_trap",
            next_stage="reframing" if has_enough_reflection else "thinking_trap",
            stage_complete=has_enough_reflection,
            thinking_trap_candidates=candidates,
            focused_trap_id=focused_trap_id,
            explored_trap_ids=explored_trap_ids,
            user_trap_reflection=latest_user_message or None,
            ready_for_reframing=has_enough_reflection,
        )

    if current_stage == "reframing":
        reframe_turns = count_user_messages_in_stage(recent_messages, "reframing")
        has_enough_reframe_turns = reframe_turns >= MIN_REFRAMING_TURNS

        return SessionLLMOutput(
            assistant_message=(
                build_completion_message()
                if has_enough_reframe_turns
                else build_reframing_followup_message(reframe_turns=reframe_turns)
            ),
            current_stage="reframing",
            next_stage="completed" if has_enough_reframe_turns else "reframing",
            stage_complete=has_enough_reframe_turns,
            reframe=latest_user_message if has_enough_reframe_turns else None,
        )

    return SessionLLMOutput(
        assistant_message="This session is complete.",
        current_stage="completed",
        next_stage="completed",
        stage_complete=True,
    )


def _fallback_emotions(text: str) -> list[ExtractedEmotion]:
    if not text:
        return []

    intensity = None

    for token in text.replace("/", " ").split():
        token = token.strip(".,!?")
        if token.isdigit():
            value = int(token)
            if 0 <= value <= 10:
                intensity = value
                break

    return [ExtractedEmotion(label=text, intensity=intensity)]


def _fallback_trap_candidates(collected_data: dict) -> list[ThinkingTrapCandidate]:
    thought = str(collected_data.get("thought") or "").lower()
    situation = str(collected_data.get("situation") or "").lower()
    text = f"{thought} {situation}"

    trap_ids: list[str] = []

    if any(phrase in text for phrase in ["going to", "will", "won't", "fail", "happen"]):
        trap_ids.append("fortune_telling")

    if any(phrase in text for phrase in ["worst", "ruined", "disaster", "can't handle", "everything"]):
        trap_ids.append("catastrophizing")

    if any(phrase in text for phrase in ["they think", "she thinks", "he thinks", "mad at me", "hate me"]):
        trap_ids.append("mind_reading")

    if any(phrase in text for phrase in ["i feel like", "feels like", "because i feel"]):
        trap_ids.append("emotional_reasoning")

    if not trap_ids:
        trap_ids = ["fortune_telling", "catastrophizing", "emotional_reasoning"]

    unique_trap_ids = []

    for trap_id in trap_ids:
        if trap_id not in unique_trap_ids:
            unique_trap_ids.append(trap_id)

    return [
        ThinkingTrapCandidate(
            trap_id=trap["id"],
            display_name=trap["display_name"],
            reason=trap["definition"],
            confidence=0.5,
        )
        for trap in (
            THINKING_TRAP_BY_ID[trap_id]
            for trap_id in unique_trap_ids[:3]
            if trap_id in THINKING_TRAP_BY_ID
        )
    ]


def _choose_fallback_focused_trap(
    *,
    candidates: list[ThinkingTrapCandidate],
    trap_turns: int,
) -> Optional[str]:
    if not candidates:
        return None

    if trap_turns >= 3 and len(candidates) >= 2:
        return candidates[1].trap_id

    return candidates[0].trap_id


def _fallback_explored_trap_ids(
    *,
    candidates: list[ThinkingTrapCandidate],
    trap_turns: int,
) -> list[str]:
    if not candidates:
        return []

    if trap_turns >= 3 and len(candidates) >= 2:
        return [candidates[0].trap_id, candidates[1].trap_id]

    return [candidates[0].trap_id]
