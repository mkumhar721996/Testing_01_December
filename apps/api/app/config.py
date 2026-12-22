from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"

    session_idle_minutes: int = 30
    lockout_threshold: int = 5
    lockout_minutes: int = 15
    reset_token_hours: int = 1
    reset_cooldown_minutes: int = 2
    reset_requests_per_ip: int = 10
    reset_ip_window_minutes: int = 10
    min_password_length: int = 8
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_from: str = "no-reply@product.example.com"
    app_base_url: str = "http://localhost:5173"
    cookie_secure: bool = False


settings = Settings()
