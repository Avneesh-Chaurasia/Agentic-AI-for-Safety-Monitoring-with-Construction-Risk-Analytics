
import os

from dotenv import load_dotenv
from google.auth.transport import requests
from google.oauth2 import id_token

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")


def verify_google_token(credential: str) -> dict:
    if not GOOGLE_CLIENT_ID:
        raise ValueError("Google authentication is not configured.")

    if not credential:
        raise ValueError("Google credential is missing.")

    try:
        identity = id_token.verify_oauth2_token(
            credential,
            requests.Request(),
            GOOGLE_CLIENT_ID,
        )
    except Exception as exc:
        raise ValueError("Invalid or expired Google credential.") from exc

    if identity.get("iss") not in (
        "accounts.google.com",
        "https://accounts.google.com",
    ):
        raise ValueError("Invalid Google token issuer.")

    if identity.get("email_verified") is not True:
        raise ValueError("Your Google email address is not verified.")

    google_id = identity.get("sub")
    email = identity.get("email", "").strip().lower()
    name = identity.get("name", "").strip()

    if not google_id or not email or not name:
        raise ValueError("Google account information is incomplete.")

    return {
        "google_id": google_id,
        "email": email,
        "name": name,
    }
