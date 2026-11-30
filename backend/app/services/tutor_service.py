import logging

from app.core import limits
from app.core.config import Settings
from app.schemas.models import Mission, TutorFeedback, TutorRequest
from app.services.providers.base import TutorProvider
from app.services.providers.gemini_provider import GeminiTutorProvider
from app.services.providers.rules_provider import RulesTutorProvider

log = logging.getLogger("seekhscape.tutor")


def select_provider(settings: Settings) -> TutorProvider:
    wanted = settings.llm_provider.strip().lower()
    if wanted == "gemini":
        if settings.gemini_configured:
            return GeminiTutorProvider(settings.gemini_api_key, settings.gemini_model, settings.llm_timeout_seconds)
        log.warning("LLM_PROVIDER=gemini but GEMINI_API_KEY is empty; using rules tutor")
    return RulesTutorProvider()


async def get_feedback(
    request: TutorRequest, mission: Mission, settings: Settings, provider: TutorProvider | None = None, client_key: str = "anon"
) -> TutorFeedback:
    provider = provider or select_provider(settings)
    rules = RulesTutorProvider()
    if provider.name != rules.name:
        if not settings.take_ai_call(client_key):
            log.warning("Tutor provider %s is over its request budget; using rules", provider.name)
            result = await rules.get_feedback(request, mission)
            return TutorFeedback(**result.model_dump(), provider=rules.name, fallback_used=True)
        try:
            result = await provider.get_feedback(request, mission)
            return TutorFeedback(**result.model_dump(), provider=provider.name)
        except Exception as exc:  # timeout, HTTP error, invalid schema, contradiction
            log.warning("Tutor provider %s failed (%s); falling back to rules", provider.name, type(exc).__name__)
            result = await rules.get_feedback(request, mission)
            return TutorFeedback(**result.model_dump(), provider=rules.name, fallback_used=True)
        finally:
            limits.AI_BUDGET.release()
    result = await rules.get_feedback(request, mission)
    return TutorFeedback(**result.model_dump(), provider=rules.name)
