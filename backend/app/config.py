from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = Field(
        default="postgresql+psycopg://postgres:postgres@localhost:5431/upskill_v2"
    )
    as_of_date: str | None = None
    app_timezone: str = "Asia/Kolkata"
    cors_origins: str = "http://localhost:3000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        configured = {
            item.strip().rstrip("/")
            for item in self.cors_origins.split(",")
            if item.strip()
        }
        configured.add("https://frontend-upskill.vercel.app")
        return sorted(configured)
