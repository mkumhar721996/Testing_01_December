from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"
    facebook_app_id: str = ""
    facebook_app_secret: str = ""
    session_ttl_hours: int = 24
    # Set SESSION_COOKIE_SECURE=false only for plain-HTTP local development.
    session_cookie_secure: bool = True


settings = Settings()
