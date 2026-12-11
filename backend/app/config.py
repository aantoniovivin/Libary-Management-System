import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./library.db").strip()
SECRET_KEY = os.getenv(
    "SECRET_KEY", "library_secret_key_change_in_production"
).strip()

try:
    DAILY_FINE_RATE = int(os.getenv("DAILY_FINE_RATE", "10"))
except ValueError as error:
    raise RuntimeError("DAILY_FINE_RATE must be a non-negative integer") from error

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL must not be empty")
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY must not be empty")
if DAILY_FINE_RATE < 0:
    raise RuntimeError("DAILY_FINE_RATE must be a non-negative integer")
