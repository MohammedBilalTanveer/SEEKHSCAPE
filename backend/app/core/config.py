"""Typed application settings with safe defaults.

Every value has a default so the app starts with no `.env` file and no secrets.
Secrets (GEMINI_API_KEY, WISPR_ORG_API_KEY) are only ever read on the server.
"""
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_SHORTCUT_LABEL = "your configured Wispr Flow shortcut"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore", case_sensitive=False)

    app_name: str = "BolKeSeekho"
    app_env: str = "production"
    debug: bool = False
    database_url: str = "sqlite:///./data/bolkeseekho.db"

    llm_provider: str = "rules"
    gemini_api_key: str = Field(default="", repr=False)
    gemini_model: str = ""
    llm_timeout_seconds: float = 12.0

    wispr_desktop_mode_enabled: bool = True
    wispr_desktop_shortcut_label: str = DEFAULT_SHORTCUT_LABEL

    wispr_api_enabled: bool = False
    wispr_org_api_key: str = Field(default="", repr=False)
    wispr_api_base_url: str = "https://platform-api.wisprflow.ai/api/v1/dash"
    wispr_client_token_ttl_seconds: int = 900
    wispr_allowed_languages: str = "en,hi,kn"

    voice_max_session_seconds: int = 90
    voice_token_rate_limit_per_10_minutes: int = 5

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
    def languages(self) -> list[str]:
        return [lang.strip() for lang in self.wispr_allowed_languages.split(",") if lang.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
