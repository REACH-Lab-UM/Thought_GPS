from typing import Optional

from openai import OpenAI, OpenAIError

from app.core.config import get_llm_api_base, get_llm_api_key, get_openai_model


def get_client() -> Optional[OpenAI]:
    """Create an OpenAI client only when an API key is configured."""
    api_key = get_llm_api_key()
    if not api_key:
        return None

    return OpenAI(api_key=api_key, base_url=get_llm_api_base())


def generate_test_message() -> str:
    """Make a tiny LLM call to verify the backend can reach OpenAI."""
    client = get_client()
    if client is None:
        return "LLM is disabled because OPENAI_API_KEY is not configured."

    try:
        response = client.responses.create(
            model=get_openai_model(),
            input="Write one short friendly sentence confirming the LLM connection works.",
        )
    except OpenAIError as error:
        return f"LLM test call failed: {error}"

    message = getattr(response, "output_text", "").strip()
    return message or "LLM connection works."
