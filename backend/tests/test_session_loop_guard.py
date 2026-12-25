import unittest

from app.models.session import ConversationMessage
from app.services.session_llm_types import SessionLLMOutput
from app.services.session_stage_rules import (
    guard_against_repeated_question,
    questions_are_similar,
)


def _message(role: str, content: str, stage: str = "thinking_trap") -> ConversationMessage:
    return ConversationMessage(
        session_id="test-session",
        role=role,
        content=content,
        stage=stage,
    )


def _output(question: str, next_stage: str = "thinking_trap") -> SessionLLMOutput:
    return SessionLLMOutput(
        assistant_message=question,
        current_stage="thinking_trap",
        next_stage=next_stage,
        stage_complete=next_stage != "thinking_trap",
    )


class SessionLoopGuardTests(unittest.TestCase):
    def test_detects_exact_and_near_duplicate_questions(self) -> None:
        self.assertTrue(
            questions_are_similar(
                "What part of the thought feels most true?",
                "What part of the thought feels most true?",
            )
        )
        self.assertTrue(
            questions_are_similar(
                "What evidence supports the fear, and what part still feels uncertain?",
                "What evidence supports the fear, and which part still feels uncertain?",
            )
        )

    def test_replaces_first_repeat_with_a_different_question(self) -> None:
        recent = [
            _message("user", "It feels certain."),
            _message("assistant", "What evidence supports the fear, and what part still feels uncertain?"),
            _message("user", "I do not know."),
        ]
        guarded = guard_against_repeated_question(
            input_stage="thinking_trap",
            recent_messages=recent,
            llm_output=_output("What evidence supports the fear, and what part still feels uncertain?"),
        )

        self.assertNotEqual(guarded.assistant_message, recent[1].content)
        self.assertEqual(guarded.next_stage, "thinking_trap")

    def test_three_identical_model_outputs_never_create_three_identical_messages(self) -> None:
        history = []
        saved_questions = []
        for _ in range(3):
            guarded = guard_against_repeated_question(
                input_stage="thinking_trap",
                recent_messages=history,
                llm_output=_output("What part of the thought feels most true?"),
            )
            saved_questions.append(guarded.assistant_message)
            history.extend(
                [
                    _message("user", "I am not sure."),
                    _message("assistant", guarded.assistant_message),
                ]
            )

        self.assertEqual(len(saved_questions), 3)
        self.assertEqual(len(set(saved_questions)), 3)

    def test_exported_duplicate_question_is_blocked(self) -> None:
        repeated_question = (
            "What is one real sign on the other side — something from this relationship "
            "that suggests they might feel disappointed and still understand your boundary?"
        )
        recent = [
            _message("user", "They might understand my boundary."),
            _message("assistant", repeated_question),
            _message("user", "They may not try to convince me."),
        ]
        guarded = guard_against_repeated_question(
            input_stage="thinking_trap",
            recent_messages=recent,
            llm_output=_output(repeated_question),
        )

        self.assertNotEqual(guarded.assistant_message, repeated_question)

    def test_moves_to_reframing_after_the_repeat_would_be_third(self) -> None:
        recent = [
            _message("user", "It feels certain."),
            _message("assistant", "What evidence supports the fear, and what part still feels uncertain?"),
            _message("user", "I do not know."),
            _message("assistant", "What evidence supports the fear, and which part still feels uncertain?"),
            _message("user", "Yes."),
        ]
        guarded = guard_against_repeated_question(
            input_stage="thinking_trap",
            recent_messages=recent,
            llm_output=_output("What evidence supports the fear, and what part still feels uncertain?"),
        )

        self.assertEqual(guarded.next_stage, "reframing")
        self.assertTrue(guarded.stage_complete)
        self.assertIn("balanced reframe", guarded.assistant_message)

    def test_does_not_change_different_questions(self) -> None:
        recent = [_message("assistant", "What evidence supports the fear?")]
        proposed = _output("What part of the thought is a prediction?")
        guarded = guard_against_repeated_question(
            input_stage="thinking_trap",
            recent_messages=recent,
            llm_output=proposed,
        )

        self.assertEqual(guarded.assistant_message, proposed.assistant_message)


if __name__ == "__main__":
    unittest.main()
