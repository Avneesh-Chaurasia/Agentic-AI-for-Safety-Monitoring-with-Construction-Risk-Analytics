from typing import Any

# --------------------------------------------------
# PPE CLASS CONFIGURATION
# --------------------------------------------------

PPE_COMPLIANT_CLASSES = {
    "helmet",
    "vest",
    "gloves",
    "boots",
    "goggles",
}

PPE_VIOLATION_CLASSES = {
    "no_helmet",
    "no_vest",
    "no_gloves",
    "no_boots",
    "no_goggle",
}


# --------------------------------------------------
# HELPERS
# --------------------------------------------------

def normalize_class_name(class_name: Any) -> str:
    return (
        str(class_name or "")
        .strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
    )


# --------------------------------------------------
# PPE ANALYSIS
# --------------------------------------------------

def detect_ppe(
    image_path: str | None = None,
    detections: list[dict] | None = None,
) -> dict:
    """
    Interpret PPE detections produced by detector.py.

    This function does not load or execute a YOLO model.
    """

    detections = detections or []

    ppe_detections = []

    for detection in detections:
        if not isinstance(detection, dict):
            continue

        class_name = normalize_class_name(
            detection.get("class_name")
        )

        source_model = detection.get("source_model")

        # Only accept PPE findings from specialist_v2.
        if source_model != "specialist_v2":
            continue

        if (
            class_name in PPE_COMPLIANT_CLASSES
            or class_name in PPE_VIOLATION_CLASSES
        ):
            ppe_detections.append(detection)

    compliant_counts = {
        class_name: 0
        for class_name in sorted(PPE_COMPLIANT_CLASSES)
    }

    violation_counts = {
        class_name: 0
        for class_name in sorted(PPE_VIOLATION_CLASSES)
    }

    compliant_detections = []
    violation_detections = []

    for detection in ppe_detections:
        class_name = normalize_class_name(
            detection.get("class_name")
        )

        if class_name in PPE_COMPLIANT_CLASSES:
            compliant_counts[class_name] += 1
            compliant_detections.append(detection)

        elif class_name in PPE_VIOLATION_CLASSES:
            violation_counts[class_name] += 1
            violation_detections.append(detection)

    return {
        "model": "specialist_v2",
        "detections": ppe_detections,
        "total_detections": len(ppe_detections),
        "compliant_detections": compliant_detections,
        "violation_detections": violation_detections,
        "compliant_counts": compliant_counts,
        "violation_counts": violation_counts,
        "total_compliant_detections": len(compliant_detections),
        "total_violations": len(violation_detections),
        "human_review_required": True,
    }
