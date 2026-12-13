from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "CodeScope API"
    API_V1_STR: str = "/api/v1"
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    MAX_EXECUTION_STEPS: int = 500
    DATABASE_URL: str = "sqlite:///./codescope.db"

    # Docker sandbox (Phase 3)
    SANDBOX_ENABLED: bool = False
    SANDBOX_IMAGE: str = "codescope-sandbox:latest"
    SANDBOX_TIMEOUT_SECONDS: float = 3.0
    SANDBOX_MEMORY_LIMIT: str = "128m"
    SANDBOX_CPUS: str = "0.5"
    SANDBOX_PIDS_LIMIT: int = 64

    # AI explainer (Phase 4): any OpenAI-compatible /v1/chat/completions server
    # (Ollama, LM Studio, vLLM, ...). The defaults target a local Ollama.
    EXPLAINER_ENABLED: bool = True
    LLM_BASE_URL: str = "http://127.0.0.1:11434/v1"
    LLM_MODEL: str = "qwen2.5-coder:7b"
    LLM_API_KEY: str = "ollama"
    LLM_TIMEOUT_SECONDS: float = 20.0
    LLM_MAX_TOKENS: int = 450

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=".env",
        extra="ignore",
    )


settings = Settings()