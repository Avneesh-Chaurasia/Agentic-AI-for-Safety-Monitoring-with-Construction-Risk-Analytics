
from app.services.gemini_service import (
    generate_gemini_response,
)

try:
    response = generate_gemini_response(
        "Explain why construction workers should wear safety helmets."
    )

    print("\nGEMINI RESPONSE:\n")
    print(response)

except Exception as error:
    print("\nGEMINI TEST FAILED:")
    print(error)
