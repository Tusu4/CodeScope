from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "CodeScope API"
    API_V1_STR: str = "/api/v1"
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    MAX_EXECUTION_STEPS: int = 500
    DATABASE_URL: str = "sqlite:///./codescope.db"

    model_config = SettingsConfigDict(case_sensitive=True)


settings = Settings()