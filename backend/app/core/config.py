"""Typed application settings with safe defaults.

Every value has a default so the app starts with no `.env` file and no secrets.
Secrets (OPENAI_API_KEY, GEMINI_API_KEY, WISPR_ORG_API_KEY) are only ever read on the server.
"""
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core import limits

DEFAULT_SHORTCUT_LABEL = "your configured Wispr Flow shortcut"
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    # backend/.env is optional (local runs only: it is excluded from Git and from the Docker image).
    # Real environment variables always win over it, and every value has a safe default.
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore", case_sensitive=False)

    app_name: str = "SEEKHSCAPE"
    app_env: str = "production"
    debug: bool = False
    database_url: str = "sqlite:///./data/seekhscape.db"

    llm_provider: str = "rules"
    gemini_api_key: str = Field(default="", repr=False)
    gemini_model: str = ""
    llm_timeout_seconds: float = 12.0

    # Conversation AI routing: auto = deterministic rules first, OpenAI for general questions when configured.
    ai_provider: str = "auto"  # auto | rules | openai
    openai_enabled: bool = False
    openai_api_key: str = Field(default="", repr=False)
    openai_model: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_timeout_seconds: float = 15.0
    openai_max_output_tokens: int = 700
    openai_max_requests_per_minute: int = 20
    conversation_max_turns: int = 8

    # Paid model calls per minute (OpenAI and Gemini together). Over budget, the built-in rules answer instead.
    ai_max_requests_per_minute: int = 120
    ai_max_requests_per_minute_per_client: int = 40
    ai_max_concurrent_requests: int = 8

    # Chirag's natural voice (OpenAI text-to-speech, billed). On when OpenAI is configured; off, the browser's voice speaks.
    tts_enabled: bool = True
    tts_model: str = "gpt-4o-mini-tts"
    tts_voice: str = "coral"
    tts_timeout_seconds: float = 15.0
    tts_max_characters_per_hour_per_client: int = 20_000
    tts_max_characters_per_day: int = 120_000

    wispr_desktop_mode_enabled: bool = True
    wispr_desktop_shortcut_label: str = DEFAULT_SHORTCUT_LABEL

    wispr_api_enabled: bool = False
    wispr_org_api_key: str = Field(default="", repr=False)
    wispr_api_base_url: str = "https://platform-api.wisprflow.ai/api/v1/dash"
    wispr_client_token_ttl_seconds: int = 900
    wispr_allowed_languages: str = "en,hi,kn"

    # Comma-separated exact origins allowed to call the API from another origin (e.g. the Vercel site).
    # Same-origin Docker (Nginx proxy) needs no CORS at all; these defaults cover local dev.
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    # Optional regex for preview deployments, e.g. ^https://seekhscape-[a-z0-9-]+-myteam\.vercel\.app$
    cors_origin_regex: str = ""

    voice_max_session_seconds: int = 90
    voice_token_rate_limit_per_10_minutes: int = 5

    def take_ai_call(self, client: str) -> bool:
        """Reserve one paid model call. True must be followed by limits.AI_BUDGET.release()."""
        return limits.AI_BUDGET.take(client, self.ai_max_requests_per_minute_per_client, self.ai_max_requests_per_minute, self.ai_max_concurrent_requests)

    @property
    def shortcut_label(self) -> str:
        return self.wispr_desktop_shortcut_label.strip() or DEFAULT_SHORTCUT_LABEL

    @property
    def direct_voice_api_available(self) -> bool:
        return self.wispr_api_enabled and bool(self.wispr_org_api_key.strip())

    @property
    def gemini_configured(self) -> bool:
        return self.llm_provider.strip().lower() == "gemini" and bool(self.gemini_api_key.strip())

    @property
    def openai_status(self) -> str:
        """not_configured | missing_model | disabled | configured. Never reveals the key."""
        if not self.openai_api_key.strip():
            return "not_configured"
        if not self.openai_model.strip():
            return "missing_model"
        if not self.openai_enabled or self.ai_provider.strip().lower() == "rules":
            return "disabled"
        return "configured"

    @property
    def natural_voice_available(self) -> bool:
        return self.tts_enabled and self.openai_status == "configured" and bool(self.tts_model.strip())

    @property
    def cors_origin_list(self) -> list[str]:
        """Exact origins, trailing slashes removed. A wildcard is never accepted."""
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",")]
        return [o for o in origins if o and o != "*"]

    @property
    def languages(self) -> list[str]:
        return [lang.strip() for lang in self.wispr_allowed_languages.split(",") if lang.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
