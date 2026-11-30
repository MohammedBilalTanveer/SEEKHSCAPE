import os
import tempfile

# Isolated DB and no secrets for every test run (set before the app is imported).
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
# Real environment variables beat backend/.env, so pin every provider setting to the offline defaults:
# tests never see the developer's real keys and never call a real AI service.
for key, value in {"GEMINI_API_KEY": "", "GEMINI_MODEL": "", "LLM_PROVIDER": "rules", "WISPR_ORG_API_KEY": "", "WISPR_API_ENABLED": "false",
                   "OPENAI_API_KEY": "", "OPENAI_MODEL": "", "OPENAI_ENABLED": "false", "AI_PROVIDER": "auto"}.items():
    os.environ[key] = value

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import Settings  # noqa: E402

Settings.model_config["env_file"] = None  # nothing in backend/.env (CORS, limits, ...) may change a test result

from app.core import limits  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def _fresh_limits():
    limits.ROUTES.clear()
    limits.AI_BUDGET.clear()


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
