import os

from dotenv import load_dotenv

load_dotenv()

from functools import lru_cache
from pathlib import Path
from pydantic import BaseModel, model_validator


class Settings(BaseModel):
    database_url: str = os.getenv("DATABASE_URL", "postgresql://procureai:procureai@localhost:5432/procureai")
    app_env: str = os.getenv("APP_ENV", "development")
    storage_root: Path = Path(os.getenv("STORAGE_ROOT", "storage"))
    max_upload_bytes: int = int(os.getenv("MAX_UPLOAD_BYTES", "25000000"))
    api_cors_origins: str = os.getenv("API_CORS_ORIGINS", "http://localhost:3000")
    azure_openai_endpoint: str | None = os.getenv("AZURE_OPENAI_ENDPOINT")
    azure_api_key: str | None = os.getenv("AZURE_API_KEY")
    azure_openai_model: str = os.getenv("AZURE_OPENAI_MODEL", "gpt-5.6-luna")
    extractor_provider: str = os.getenv("EXTRACTOR_PROVIDER", "")
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")
    gemini_timeout_seconds: float = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "30"))
    demo_fallback_enabled: bool = os.getenv("DEMO_FALLBACK_ENABLED", "false").lower() in {"1", "true", "yes"}

    @model_validator(mode="after")
    def default_extractor_for_environment(self):
        if not self.extractor_provider:
            self.extractor_provider = "gemini" if self.app_env == "production" else "mock"
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.api_cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
