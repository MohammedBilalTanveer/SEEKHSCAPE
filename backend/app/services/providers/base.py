from abc import ABC, abstractmethod

from app.schemas.models import Mission, TutorRequest, TutorResponse


class TutorProvider(ABC):
    name: str

    @abstractmethod
    async def get_feedback(self, request: TutorRequest, mission: Mission) -> TutorResponse:
        """Return feedback. Must never contradict the deterministic experiment state."""
