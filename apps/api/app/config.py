from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"

    smtp_host: str = ""
    smtp_port: int = 25
    smtp_from: str = ""
    smtp_username: str = ""
    smtp_password: str = ""
    web_base_url: str = "http://localhost:5173"

    session_ttl_hours: int = 12
    set_password_ttl_hours: int = 72
    cookie_secure: bool = False

    bootstrap_email: str = ""
    bootstrap_name: str = ""
    bootstrap_password: str = ""


settings = Settings()
