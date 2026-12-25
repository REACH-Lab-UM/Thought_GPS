PROGRESS_INDICATORS = [
    {
        "id": "awareness",
        "display_name": "Notice the Thought",
        "therapy_term": "Awareness",
        "stage_label": "Thought noticed",
        "description": (
            "You name the thought or worry that is showing up for you."
        ),
    },
    {
        "id": "bias_recognition",
        "display_name": "See a Pattern",
        "therapy_term": "Bias Recognition",
        "stage_label": "Thought examined",
        "description": (
            "You start to notice that a thought may be a pattern, not a fact."
        ),
    },
    {
        "id": "evidence_integration",
        "display_name": "Check the Facts",
        "therapy_term": "Evidence Integration",
        "stage_label": "Evidence weighed",
        "description": (
            "You look at what supports the thought and what might not fully fit."
        ),
    },
    {
        "id": "reframing",
        "display_name": "Find a Balanced View",
        "therapy_term": "Reframing",
        "stage_label": "New thought formed",
        "description": (
            "You try a more balanced thought that feels believable, not forced."
        ),
    },
    {
        "id": "agency",
        "display_name": "Choose My Next Step",
        "therapy_term": "Agency",
        "stage_label": "Mastery noticed",
        "description": (
            "You show that you can work with the thought in your own way."
        ),
    },
]

PROGRESS_INDICATOR_BY_ID = {
    indicator["id"]: indicator for indicator in PROGRESS_INDICATORS
}
