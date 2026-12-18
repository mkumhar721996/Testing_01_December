from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"
    email_backend: str = "log"  # "log" writes the email to the log; "smtp" uses smtp_host
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    mail_from: str = "no-reply@localhost"
    web_base_url: str = "http://localhost:5173"
    invitation_ttl_hours: int = 168
    import_max_rows: int = 500
    import_max_bytes: int = 5 * 1024 * 1024


settings = Settings()
