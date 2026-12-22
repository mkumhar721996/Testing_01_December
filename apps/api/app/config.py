from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/app"
    menu_item_limit: int = 500
    # Development only: read the caller's role from the X-Dev-Role header.
    auth_dev_role_header: bool = False


settings = Settings()
