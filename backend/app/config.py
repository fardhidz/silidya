from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: str = "development"
    database_url: str = "postgresql+psycopg://sidlya:change-me-dev-only@localhost:5432/sidlya"
    # 5173 = Vite dev; localhost/https://localhost/capacitor://localhost = WebView APK (Capacitor Android/iOS)
    cors_origins: str = "http://localhost:5173,http://localhost,https://localhost,capacitor://localhost"
    disclosure_min_cell: int = 5  # placeholder; ditetapkan data steward
    query_max_periods: int = 20
    query_max_geographies: int = 100
    query_max_rows: int = 5000
    wa_number: str = ""
    wa_hours: str = ""
    wa_default_message: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    gcp_project_id: str = ""
    grounding_dir: str = "../web/public"
    knowledge_file: str = "knowledge/pengetahuan_dasar.txt"

settings = Settings()
