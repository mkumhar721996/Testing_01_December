from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"
    session_ttl_hours: int = 168
    first_password_ttl_hours: int = 72
    smtp_host: str = ""
    smtp_port: int = 25
    smtp_from: str = "no-reply@localhost"
    smtp_username: str = ""
    smtp_password: str = ""
    app_base_url: str = "http://localhost:5173"
    cookie_secure: bool = False


settings = Settings()
