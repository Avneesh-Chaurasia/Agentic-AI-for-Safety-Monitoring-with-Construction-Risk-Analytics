
from pathlib import Path
from typing import Any

import cv2

from app.services.detector import detect_objects
from app.services.ppe_detector import detect_ppe


def run_detection_agent(
    image_path: str | Path,
    output_dir: str | Path,
) -> dict[str, Any]:
    """
    Run unified YOLO detection once for one image.

    Preserve general, PPE, person, and site detections
    separately for downstream image-wise safety analysis.
    """

    image_path = Path(image_path)
    output_dir = Path(output_dir)

    if not image_path.is_file():
        raise FileNotFoundError(
            f"Inspection image not found: {image_path}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)

    # --------------------------------------------------
    # 1. RUN UNIFIED DETECTION
    # --------------------------------------------------

    inspection_id = image_path.stem.replace(
        "original_", "", 1
    )

    annotated_filename = f"annotated_{inspection_id}.jpg"

    detection_result = detect_objects(
        image_path=image_path,
        output_dir=output_dir,
        annotated_filename=annotated_filename,
    )

    if not isinstance(detection_result, dict):
        raise ValueError(
            "Unified detector returned an invalid result."
        )

    # --------------------------------------------------
    # 2. EXTRACT DETECTION CATEGORIES
    # --------------------------------------------------

    detection_fields = {
        "general_detections": "General",
        "ppe_detections": "PPE",
        "site_detections": "Site",
        "person_detections": "Person",
        "forklift_detections": "Forklift",
        "detections": "Combined",
    }

    extracted = {}

    for field, label in detection_fields.items():
        values = detection_result.get(field, [])

        if not isinstance(values, list):
            raise ValueError(
                f"{label} detections must be a list."
            )

        extracted[field] = values

    general_detections = extracted["general_detections"]
    ppe_detections = extracted["ppe_detections"]
    site_detections = extracted["site_detections"]
    person_detections = extracted["person_detections"]
    forklift_detections = extracted["forklift_detections"]
    combined_detections = extracted["detections"]

    # --------------------------------------------------
    # 3. PPE INTERPRETATION
    # --------------------------------------------------

    ppe_analysis = detect_ppe(
        detections=ppe_detections
    )

    if not isinstance(ppe_analysis, dict):
        raise ValueError(
            "PPE analysis returned an invalid result."
        )

    # --------------------------------------------------
    # 4. VERIFY IMAGE FILES
    # --------------------------------------------------

    annotated_path = output_dir / annotated_filename

    if not annotated_path.is_file():
        raise FileNotFoundError(
            f"Combined annotated image was not saved: "
            f"{annotated_path}"
        )

    ppe_annotated_filename = detection_result.get(
        "ppe_annotated_image"
    )

    if not ppe_annotated_filename:
        raise ValueError(
            "Unified detector did not return a PPE annotation filename."
        )

    ppe_annotated_filename = Path(
        ppe_annotated_filename
    ).name

    ppe_annotated_path = (
        output_dir / ppe_annotated_filename
    )

    if not ppe_annotated_path.is_file():
        raise FileNotFoundError(
            f"PPE annotated image was not saved: "
            f"{ppe_annotated_path}"
        )

    image = cv2.imread(str(image_path))

    if image is None:
        raise RuntimeError(
            f"Could not read inspection image: {image_path}"
        )

    image_height, image_width = image.shape[:2]

    # --------------------------------------------------
    # 5. STRUCTURED GENERAL DETECTION
    # --------------------------------------------------

    general_result = {
        "model": "best.pt",
        "total_detections": len(general_detections),
        "detections": general_detections,
        "annotated_image": annotated_filename,
    }

    # --------------------------------------------------
    # 6. STRUCTURED PPE DETECTION
    # --------------------------------------------------

    ppe_result = {
        "model": "specialist_v2.pt",
        "total_detections": len(ppe_detections),
        "detections": ppe_detections,
        "annotated_image": ppe_annotated_filename,
        "analysis": ppe_analysis,

        # Person detections are retained separately.
        # They are not mixed with PPE violations.
        "person_detections": person_detections,
        "total_person_detections": len(person_detections),
    }

    # --------------------------------------------------
    # 7. STRUCTURED SITE DETECTION
    # --------------------------------------------------

    site_result = {
        "models": ["best.pt", "specialist_v2.pt"],
        "total_detections": len(site_detections),
        "detections": site_detections,
        "forklift_detections": forklift_detections,
        "total_forklift_detections": len(forklift_detections),
    }

    # --------------------------------------------------
    # 8. IMAGE METADATA
    # --------------------------------------------------

    image_metadata = {
        "filename": image_path.name,
        "width": image_width,
        "height": image_height,
    }

    # --------------------------------------------------
    # 9. DEBUG SUMMARY
    # --------------------------------------------------

    print("\n===== DETECTION AGENT SUMMARY =====")
    print("Image:", image_path.name)
    print("General detections:", len(general_detections))
    print("PPE detections:", len(ppe_detections))
    print("Person detections:", len(person_detections))
    print("Site detections:", len(site_detections))
    print("Forklift detections:", len(forklift_detections))
    print("Combined detections:", len(combined_detections))
    print(
        "PPE violations:",
        ppe_analysis.get("total_violations", 0),
    )
    print("Annotated image:", annotated_filename)
    print("PPE annotated image:", ppe_annotated_filename)
    print("===================================\n")

    # --------------------------------------------------
    # 10. RETURN RESULTS
    # --------------------------------------------------

    return {
        "agent": "Detection Agent",
        "status": "completed",

        "image": image_metadata,

        "general_detection": general_result,
        "ppe_detection": ppe_result,
        "site_detection": site_result,

        # Preserve all original detection fields.
        "detections": combined_detections,
        "total_detections": len(combined_detections),

        # Additional structured fields.
        "general_detections": general_detections,
        "ppe_detections": ppe_detections,
        "site_detections": site_detections,
        "person_detections": person_detections,
        "forklift_detections": forklift_detections,

        "total_person_detections": len(person_detections),

        "annotated_image": annotated_filename,
        "ppe_annotated_image": ppe_annotated_filename,
    }
