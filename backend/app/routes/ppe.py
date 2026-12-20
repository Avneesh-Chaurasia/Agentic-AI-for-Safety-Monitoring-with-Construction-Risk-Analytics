from pathlib import Path
from uuid import uuid4

import cv2
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.services.ppe_detector import detect_ppe

router = APIRouter(
    prefix="/ppe",
    tags=["PPE Model Testing"],
)

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/detect")
async def detect_ppe_image(file: UploadFile = File(...)):
    """Run the experimental four-class PPE model on an uploaded image."""

    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided.")

    extension = Path(file.filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Upload a JPG, JPEG, PNG, or WEBP image.",
        )

    image_filename = f"ppe_{uuid4().hex}{extension}"
    image_path = UPLOAD_DIR / image_filename
    annotated_filename = f"ppe_annotated_{uuid4().hex}.jpg"
    annotated_path = UPLOAD_DIR / annotated_filename

    try:
        content = await file.read(MAX_FILE_SIZE + 1)

        if not content:
            raise HTTPException(status_code=400, detail="Uploaded image is empty.")

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Image size must not exceed 10 MB.",
            )

        image_path.write_bytes(content)

        result = detect_ppe(image_path)

        if not cv2.imwrite(str(annotated_path), result["annotated_image"]):
            raise RuntimeError("Could not save the annotated image.")

        return {
            "message": "Experimental PPE detection completed.",
            "model": result["model"],
            "total_detections": result["total_detections"],
            "image_width": result["image_width"],
            "image_height": result["image_height"],
            "detections": result["detections"],
            "original_image_url": f"/files/{image_filename}",
            "annotated_image_url": f"/files/{annotated_filename}",
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="PPE detection failed. Check the backend terminal.",
        ) from exc

    finally:
        await file.close()
