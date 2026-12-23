from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"
    # Empty means "not configured": the test system counts as unreachable, so no run is created.
    test_system_url: str = ""
    test_system_timeout_seconds: float = 5.0


settings = Settings()
