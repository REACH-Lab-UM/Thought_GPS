# from __future__ import annotations
#
# from app.models.session import ConversationMessage
# from app.services.session_llm_types import MIN_THINKING_TRAPS_TO_EXPLORE
#
#
# def latest_user_message_from(messages: list[ConversationMessage]) -> str:
#     for message in reversed(messages):
#         if message.role == "user":
#             return message.content.strip()
#     return ""
#
#
# def count_user_messages_in_stage(
#     messages: list[ConversationMessage],
#     stage: str,
# ) -> int:
#     return sum(
#         1
#         for message in messages
#         if message.role == "user" and message.stage == stage
#     )
#
#
# def message_invites_reframe(text: str) -> bool:
#     normalized = text.lower()
#
#     reframe_markers = [
#         "reframe",
#         "balanced",
#         "fairer",
#         "more realistic",
#         "in your own words",
#         "how would you say",
#         "what is a version",
#         "what would be a version",
#     ]
#
#     return any(marker in normalized for marker in reframe_markers)
#
#
# def message_completes_session(text: str) -> bool:
#     normalized = text.lower()
#
#     completion_markers = [
#         "session is complete",
#         "you have completed",
#         "you completed",
#         "to return to",
#         "great work",
#         "you have named",
#         "you've named",
#     ]
#
#     return any(marker in normalized for marker in completion_markers)
#
#
# def build_thinking_trap_followup_message(
#     *,
#     trap_turns: int,
#     explored_trap_count: int,
# ) -> str:
#     if explored_trap_count < MIN_THINKING_TRAPS_TO_EXPLORE:
#         return (
#             "That is useful to notice. Let's look at one other possible pattern too, "
#             "not as a label, but as another way to understand the thought. "
#             "What is another way this thought might be making the situation feel more certain or more threatening?"
#         )
#
#     if trap_turns <= 3:
#         return (
#             "That is a helpful start. Let's stay with this a little longer. "
#             "What evidence supports the fear, and what part still feels uncertain?"
#         )
#
#     return (
#         "That helps clarify the thought. Now let's look at the other side too. "
#         "What is one reason the real situation might turn out differently from the feared outcome?"
#     )
#
#
# def build_reframe_transition_message() -> str:
#     return (
#         "That gives us enough to start reframing. A balanced reframe does not need to be positive. "
#         "It can hold both the feeling and the uncertainty. What is a first rough version of the thought "
#         "that still admits the feeling, but does not assume the feared outcome is already decided?"
#     )
#
#
# def build_reframing_followup_message(*, reframe_turns: int) -> str:
#     if reframe_turns <= 1:
#         return (
#             "That is a good first rough version. Now let's make sure it includes the feeling without letting "
#             "the feeling become proof. How could you revise it to say what you feel, while still leaving room "
#             "for uncertainty?"
#         )
#
#     if reframe_turns == 2:
#         return (
#             "That is getting more balanced. Now connect it back to the thinking pattern we explored. "
#             "How could the reframe avoid treating the feared future as already decided?"
#         )
#
#     if reframe_turns == 3:
#         return (
#             "Good. Now let's add one part that makes it more usable in real life. "
#             "What is one thing you can do, check, practice, or control in this situation?"
#         )
#
#     return build_completion_message()
#
#
# def build_completion_message() -> str:
#     return (
#         "That sounds like a more balanced and believable reframe. It includes the feeling, leaves room for "
#         "uncertainty, and gives you something more grounded to return to. This session is complete."
#     )


from __future__ import annotations

import re
from difflib import SequenceMatcher

from app.models.session import ConversationMessage
from app.services.session_llm_types import MIN_THINKING_TRAPS_TO_EXPLORE
from app.services.session_llm_types import SessionLLMOutput


def latest_user_message_from(messages: list[ConversationMessage]) -> str:
    for message in reversed(messages):
        if message.role == "user":
            return message.content.strip()
    return ""


def count_user_messages_in_stage(
    messages: list[ConversationMessage],
    stage: str,
) -> int:
    return sum(
        1
        for message in messages
        if message.role == "user" and message.stage == stage
    )


def message_invites_reframe(text: str) -> bool:
    normalized = text.lower()
    reframe_markers = [
        "reframe",
        "balanced",
        "fairer",
        "more realistic",
        "in your own words",
        "how would you say",
        "what is a version",
        "what would be a version",
    ]
    return any(marker in normalized for marker in reframe_markers)


def message_completes_session(text: str) -> bool:
    normalized = text.lower()
    completion_markers = [
        "session is complete",
        "you have completed",
        "you completed",
        "to return to",
        "great work",
        "you have named",
        "you've named",
    ]
    return any(marker in normalized for marker in completion_markers)


def build_reframe_transition_message() -> str:
    # Only used when the LLM reaches the end of thinking_trap but
    # doesn't naturally invite reframing. Kept warm and non-scripted.
    return (
        "That gives us a lot to work with. A balanced reframe doesn't have to be "
        "positive — it just needs to hold the feeling without treating it as proof. "
        "What's a first rough version of the thought that leaves a little more room "
        "for uncertainty?"
    )


def build_thinking_trap_followup_message(
    *,
    trap_turns: int,
    explored_trap_count: int,
) -> str:
    if explored_trap_count < MIN_THINKING_TRAPS_TO_EXPLORE:
        return (
            "That is useful to notice. Let's look at one other possible pattern too, "
            "not as a label, but as another way to understand the thought. "
            "What is another way this thought might be making the situation feel more certain or more threatening?"
        )

    if trap_turns <= 3:
        return (
            "That is a helpful start. Let's stay with this a little longer. "
            "What evidence supports the fear, and what part still feels uncertain?"
        )

    return (
        "That helps clarify the thought. Now let's look at the other side too. "
        "What is one reason the real situation might turn out differently from the feared outcome?"
    )


def build_reframing_followup_message(*, reframe_turns: int) -> str:
    if reframe_turns <= 1:
        return (
            "That is a good first rough version. Now let's make sure it includes the feeling without letting "
            "the feeling become proof. How could you revise it to say what you feel, while still leaving room "
            "for uncertainty?"
        )

    if reframe_turns == 2:
        return (
            "That is getting more balanced. Now connect it back to the thinking pattern we explored. "
            "How could the reframe avoid treating the feared future as already decided?"
        )

    if reframe_turns == 3:
        return (
            "Good. Now let's add one part that makes it more usable in real life. "
            "What is one thing you can do, check, practice, or control in this situation?"
        )

    return build_completion_message()


def build_completion_message() -> str:
    # Only used when the LLM reaches the end of reframing but
    # doesn't naturally close the session.
    return (
        "That sounds like a genuinely more balanced thought — it holds the feeling, "
        "leaves room for uncertainty, and gives you something real to come back to. "
        "This session is complete."
    )


_THINKING_TRAP_ALTERNATIVE_QUESTIONS = (
    "What is one part of the situation that the original thought leaves out?",
    "Which part of this thought is something you know, and which part is a prediction?",
    "What evidence makes the thought feel less certain than it first seemed?",
    "What feeling makes this thought seem especially convincing right now?",
)


def guard_against_repeated_question(
    *,
    input_stage: str,
    recent_messages: list[ConversationMessage],
    llm_output: SessionLLMOutput,
) -> SessionLLMOutput:
    """Prevent the model from asking the same thinking-trap question repeatedly.

    Prompt instructions are useful guidance but are not a reliable control. This
    guard keeps the conversation moving if a model returns the same question again,
    including when it changes only a few words.
    """
    if input_stage != "thinking_trap":
        return llm_output

    proposed_question = _last_question(llm_output.assistant_message)
    if not proposed_question:
        return llm_output

    previous_questions = [
        question
        for message in recent_messages
        if message.role == "assistant"
        and message.stage == input_stage
        for question in [_last_question(message.content)]
        if question
    ]
    if not previous_questions:
        return llm_output

    matching_questions = [
        question
        for question in previous_questions
        if questions_are_similar(proposed_question, question)
    ]
    if not matching_questions:
        return llm_output

    user_turns = count_user_messages_in_stage(recent_messages, input_stage)
    if (
        llm_output.next_stage != input_stage
        or len(matching_questions) >= 2
        or user_turns >= 5
    ):
        return llm_output.model_copy(
            update={
                "assistant_message": build_reframe_transition_message(),
                "next_stage": "reframing",
                "stage_complete": True,
                "ready_for_reframing": True,
            }
        )

    replacement = next(
        (
            candidate
            for candidate in _THINKING_TRAP_ALTERNATIVE_QUESTIONS
            if not any(
                questions_are_similar(candidate, previous)
                for previous in previous_questions
            )
        ),
        None,
    )
    if replacement is None:
        return llm_output.model_copy(
            update={
                "assistant_message": build_reframe_transition_message(),
                "next_stage": "reframing",
                "stage_complete": True,
                "ready_for_reframing": True,
            }
        )

    return llm_output.model_copy(update={"assistant_message": replacement})


def questions_are_similar(left: str, right: str) -> bool:
    """Return true for exact or near-identical question wording."""
    left_normalized = _normalize_question(left)
    right_normalized = _normalize_question(right)
    if not left_normalized or not right_normalized:
        return False
    if left_normalized == right_normalized:
        return True

    left_tokens = set(left_normalized.split())
    right_tokens = set(right_normalized.split())
    shared_tokens = len(left_tokens & right_tokens)
    shorter_token_count = min(len(left_tokens), len(right_tokens))
    token_overlap = shared_tokens / shorter_token_count if shorter_token_count else 0
    text_similarity = SequenceMatcher(
        None,
        left_normalized,
        right_normalized,
    ).ratio()
    return (
        text_similarity >= 0.78
        or (shared_tokens >= 5 and token_overlap >= 0.72)
    )


def _last_question(text: str) -> str:
    questions = [part.strip() for part in re.findall(r"[^?]*\?", text)]
    return questions[-1] if questions else ""


def _normalize_question(text: str) -> str:
    return " ".join(re.findall(r"[a-z0-9]+", text.casefold()))
