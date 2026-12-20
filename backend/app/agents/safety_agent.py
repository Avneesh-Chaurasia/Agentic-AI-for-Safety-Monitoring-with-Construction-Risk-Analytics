
from typing import Any
from pathlib import Path

from app.services.hazard_detection import detect_hazards


def _get_image_detections(
    image_result: dict[str, Any],
) -> tuple[list, list, list]:
    """
    Extract already-computed detections from one image result.

    No YOLO inference is performed here.
    """

    ppe_result = image_result.get("ppe_detection", {})

    if not isinstance(ppe_result, dict):
        ppe_result = {}

    ppe_detections = image_result.get("ppe_detections")

    if not isinstance(ppe_detections, list):
        ppe_detections = ppe_result.get("detections", [])

    if not isinstance(ppe_detections, list):
        ppe_detections = []

    site_detections = image_result.get("site_detections", [])

    if not isinstance(site_detections, list):
        site_detections = []

    # Backward-compatible fallback for older detection results.
    if not ppe_detections and not site_detections:
        all_detections = image_result.get("detections", [])
        if isinstance(all_detections, list):
            ppe_detections = all_detections

    person_detections = image_result.get("person_detections")

    if not isinstance(person_detections, list):
        person_detections = ppe_result.get("person_detections", [])

    if not isinstance(person_detections, list):
        person_detections = []

    return ppe_detections, site_detections, person_detections


def _get_image_metadata(
    image_result: dict[str, Any],
    index: int,
) -> dict[str, Any]:
    """Prepare image identification information."""

    image_path = image_result.get("image_path")

    image_metadata = image_result.get("image", {})

    if not isinstance(image_metadata, dict):
        image_metadata = {}

    filename = (
        image_result.get("filename")
        or image_metadata.get("filename")
        or image_metadata.get("original_image")
    )

    if not filename and image_path:
        filename = Path(str(image_path)).name

    return {
        "image_index": image_result.get("image_index", index),
        "filename": filename or f"Image {index + 1}",
        "image_path": image_path,
        "annotated_image": image_result.get("annotated_image"),
        "ppe_annotated_image": image_result.get("ppe_annotated_image"),
    }


def _validate_hazard_result(
    hazard_result: dict[str, Any],
) -> None:

    required_keys = [
        "total_hazards",
        "hazards",
        "severity_counts",
        "recommendations",
        "assessment_status",
        "assessment_message",
        "recognized_hazard_classes",
    ]

    missing_keys = [
        key for key in required_keys
        if key not in hazard_result
    ]

    if missing_keys:
        raise ValueError(
            f"Hazard detection result is missing: {missing_keys}"
        )

    if not isinstance(hazard_result["hazards"], list):
        raise ValueError("Hazards must be a list.")

    if not isinstance(hazard_result["recommendations"], list):
        raise ValueError("Hazard recommendations must be a list.")


def _unique_recommendations(
    recommendations: list,
) -> list[str]:

    return list(
        dict.fromkeys(
            item.strip()
            for item in recommendations
            if isinstance(item, str) and item.strip()
        )
    )


def _count_person_instances(
    person_detections: list[dict[str, Any]],
) -> int:
    """
    Count person detections within one image.

    person_id is image-local. These counts must not be
    interpreted as unique people across multiple images.
    """

    valid_persons = [
        person
        for person in person_detections
        if isinstance(person, dict)
        and person.get("class_name", "person") == "person"
        and isinstance(person.get("bbox"), (list, tuple))
        and len(person["bbox"]) == 4
    ]

    # Deduplicate repeated records with the same person_id.
    person_ids = [
        person.get("person_id")
        for person in valid_persons
        if person.get("person_id") is not None
    ]

    if person_ids:
        return len(set(str(person_id) for person_id in person_ids))

    return len(valid_persons)


PPE_HAZARD_NAMES = {
    "no_helmet": "Missing Helmet",
    "no_vest": "Missing Safety Vest",
    "no_mask": "Missing Safety Mask",
    "no_goggle": "Missing Safety Goggles",
    "no_gloves": "Missing Safety Gloves",
    "no_boots": "Missing Safety Boots",
}


def _build_ppe_counts(hazards: list[dict[str, Any]]) -> dict[str, int]:
    """Count affected workers by PPE violation type."""

    counts = {
        name: 0
        for name in PPE_HAZARD_NAMES.values()
    }

    for hazard in hazards:
        if not isinstance(hazard, dict):
            continue

        detected_class = hazard.get("detected_class")
        hazard_name = PPE_HAZARD_NAMES.get(detected_class)

        if not hazard_name:
            continue

        affected_workers = hazard.get("affected_workers")

        # Do not invent a worker count for unverified findings.
        if isinstance(affected_workers, int) and not isinstance(
            affected_workers, bool
        ):
            counts[hazard_name] += affected_workers

    return counts

def _build_image_assessment(
    image_result: dict[str, Any],
    index: int,
) -> dict[str, Any]:

    metadata = _get_image_metadata(image_result, index)

    ppe_detections, site_detections, person_detections = (
        _get_image_detections(image_result)
    )

    # Reuse the existing detections. No model inference.
    combined_detections = ppe_detections + site_detections

    hazard_result = detect_hazards(
        combined_detections,
        person_detections=person_detections,
    )

    _validate_hazard_result(hazard_result)

    workers_detected = _count_person_instances(person_detections)

    workers_with_violations = hazard_result.get(
        "workers_with_violations", 0
    )

    unmatched_count = hazard_result.get(
        "unverified_violation_detections", 0
    )

    worker_count_fully_verified = (
        unmatched_count == 0
        and hazard_result.get("worker_count_fully_verified", False)
    )
    if worker_count_fully_verified:
        workers_without_detected_violations = max(
            workers_detected - workers_with_violations,
            0,
        )
    else:
        workers_without_detected_violations = None

    findings = []

    for hazard in hazard_result["hazards"]:
        finding = {
            **hazard,
            "image_index": metadata["image_index"],
            "filename": metadata["filename"],
        }
        findings.append(finding)

    image_findings = []
    for finding in hazard_result.get("image_findings", []):
        image_findings.append({
            **finding,
            "image_index": metadata["image_index"],
            "filename": metadata["filename"],
        })

    corrective_actions = _unique_recommendations(
        hazard_result["recommendations"]
    )
    ppe_violation_counts = _build_ppe_counts(findings)
    return {
        **metadata,

        "total_detections": (
            len(image_result.get("detections", []))
            if isinstance(image_result.get("detections"), list)
            else len(combined_detections)
        ),

        "workers_detected": workers_detected,
        "workers_with_violations": workers_with_violations,
        "workers_without_detected_violations": (
            workers_without_detected_violations
        ),
        "ppe_violation_counts": ppe_violation_counts,
        "image_findings": image_findings,
        "worker_count_fully_verified": worker_count_fully_verified,
        "unverified_violation_detections": unmatched_count,

        "total_hazards": hazard_result["total_hazards"],
        "hazards": findings,
        "findings": findings,

        "severity_counts": hazard_result["severity_counts"],
        "recognized_hazard_classes": (
            hazard_result["recognized_hazard_classes"]
        ),

        "assessment_status": hazard_result["assessment_status"],
        "assessment_message": hazard_result["assessment_message"],

        "corrective_actions": corrective_actions,
        "recommendations": corrective_actions,

        "human_review_required": hazard_result.get(
            "human_review_required", True
        ),
    }


def run_safety_agent(
    detections: list[dict[str, Any]] | None = None,
    person_detections: list[dict[str, Any]] | None = None,
    *,
    image_results: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Safety Agent.

    Supports:
    1. Existing single-image detection input.
    2. Multiple image results with independent assessments.

    Does not calculate risk scores.
    Does not execute YOLO inference.
    """

    # --------------------------------------------------
    # 1. MULTI-IMAGE ASSESSMENT
    # --------------------------------------------------

    if image_results is not None:

        if not isinstance(image_results, list):
            raise TypeError(
                "image_results must be a list of dictionaries."
            )

        if not all(isinstance(item, dict) for item in image_results):
            raise TypeError(
                "Each image result must be a dictionary."
            )

        image_assessments = []

        for index, image_result in enumerate(image_results):

            assessment = _build_image_assessment(
                image_result,
                index,
            )

            image_assessments.append(assessment)

        # --------------------------------------------------
        # 2. COMBINE IMAGE-LEVEL RESULTS
        # --------------------------------------------------

        all_hazards = []
        all_recommendations = []
        recognized_classes = set()

        severity_counts = {
            "High": 0,
            "Medium": 0,
            "Low": 0,
        }

        total_detections = 0
        total_workers = 0
        total_workers_with_violations = 0
        total_unverified_violations = 0
        total_hazards = 0

        for assessment in image_assessments:

            all_hazards.extend(assessment["hazards"])

            total_detections += assessment["total_detections"]
            total_workers += assessment["workers_detected"]

            total_workers_with_violations += (
                assessment["workers_with_violations"]
            )

            total_unverified_violations += (
                assessment["unverified_violation_detections"]
            )

            total_hazards += assessment["total_hazards"]

            for severity in severity_counts:
                severity_counts[severity] += (
                    assessment["severity_counts"].get(severity, 0)
                )

            recognized_classes.update(
                assessment["recognized_hazard_classes"]
            )

            all_recommendations.extend(
                assessment["corrective_actions"]
            )

        all_recommendations = _unique_recommendations(
            all_recommendations
        )

        # Only claim a count of workers without detected violations
        # when every PPE violation was successfully associated.
        worker_count_fully_verified = (
            all(
                item["worker_count_fully_verified"]
                for item in image_assessments
            )
            if image_assessments
            else False
        )

        if worker_count_fully_verified:
            total_workers_without_violations = max(
                total_workers - total_workers_with_violations,
                0,
            )
        else:
            total_workers_without_violations = None

        if not image_assessments:
            assessment_status = "Needs Review"
            assessment_message = (
                "No image results were available for safety assessment."
            )

        elif total_hazards:
            assessment_status = "Findings Identified"
            assessment_message = (
                f"Identified {total_hazards} consolidated safety findings "
                f"across {len(image_assessments)} image(s). "
                "Human verification is required."
            )

        else:
            assessment_status = "Needs Review"
            assessment_message = (
                "No hazards matched the current rules. "
                "This does not confirm that the site is safe."
            )

        corrective_actions_by_image = [
            {
                "image_index": item["image_index"],
                "filename": item["filename"],
                "corrective_actions": item["corrective_actions"],
                "findings": item["findings"],
            }
            for item in image_assessments
        ]
        ppe_violation_counts = _build_ppe_counts(all_hazards)

        overall_summary = {
            "total_images": len(image_assessments),
            "total_detections": total_detections,
            "total_hazards": total_hazards,

            "ppe_violation_counts": ppe_violation_counts,
            "total_worker_instances": total_workers,
            "workers_with_violations": (
                total_workers_with_violations
            ),
            "workers_without_detected_violations": (
                total_workers_without_violations
            ),

            "unverified_violation_detections": (
                total_unverified_violations
            ),
            "worker_count_fully_verified": (
                worker_count_fully_verified
            ),
            "cross_image_identity_available": False,

            "severity_counts": severity_counts,
        }
        return {
            "agent": "Safety Agent",
            "status": "completed",

            # Backward-compatible top-level fields.
            "total_detections": total_detections,
            "total_hazards": total_hazards,
            "hazards": all_hazards,
            "severity_counts": severity_counts,
            "recognized_hazard_classes": sorted(
                recognized_classes
            ),
            "assessment_status": assessment_status,
            "assessment_message": assessment_message,
            "recommendations": all_recommendations,
            "human_review_required": True,

            # New image-wise information.
            "image_assessments": image_assessments,
            "ppe_violation_counts": ppe_violation_counts,
            "overall_summary": overall_summary,
            "corrective_actions_by_image": (
                corrective_actions_by_image
            ),

            "workers_detected": total_workers,
            "workers_with_violations": (
                total_workers_with_violations
            ),
            "workers_without_detected_violations": (
                total_workers_without_violations
            ),
            "unverified_violation_detections": (
                total_unverified_violations
            ),
            "worker_count_fully_verified": (
                worker_count_fully_verified
            ),
        }

    # --------------------------------------------------
    # 3. BACKWARD-COMPATIBLE SINGLE-IMAGE ASSESSMENT
    # --------------------------------------------------
    if not isinstance(detections, list):
        raise TypeError(
            "detections must be a list of dictionaries."
        )

    if not all(isinstance(item, dict) for item in detections):
        raise TypeError(
            "Each detection must be a dictionary."
        )

    if person_detections is None:
        person_detections = []

    if not isinstance(person_detections, list):
        raise TypeError(
            "person_detections must be a list."
        )

    hazard_result = detect_hazards(
        detections,
        person_detections=person_detections,
    )

    _validate_hazard_result(hazard_result)

    recommendations = _unique_recommendations(
        hazard_result["recommendations"]
    )

    workers_detected = _count_person_instances(person_detections)

    workers_with_violations = hazard_result.get(
        "workers_with_violations", 0
    )

    unmatched_count = hazard_result.get(
        "unverified_violation_detections", 0
    )

    worker_count_fully_verified = (
        unmatched_count == 0
        and hazard_result.get("worker_count_fully_verified", False)
    )

    workers_without_violations = (
        max(workers_detected - workers_with_violations, 0)
        if worker_count_fully_verified
        else None
    )
    ppe_violation_counts = _build_ppe_counts(
        hazard_result["hazards"]
    )
    return {
        "agent": "Safety Agent",
        "status": "completed",

        "total_detections": len(detections),

        "total_hazards": hazard_result["total_hazards"],
        "hazards": hazard_result["hazards"],
        "image_findings": hazard_result.get("image_findings", []),
        "severity_counts": hazard_result["severity_counts"],
        "recognized_hazard_classes": (
            hazard_result["recognized_hazard_classes"]
        ),
        "ppe_violation_counts": ppe_violation_counts,
        "assessment_status": hazard_result["assessment_status"],
        "assessment_message": hazard_result["assessment_message"],
        "recommendations": recommendations,

        "human_review_required": hazard_result.get(
            "human_review_required", True
        ),

        "workers_detected": workers_detected,
        "workers_with_violations": workers_with_violations,
        "workers_without_detected_violations": workers_without_violations,
        "unverified_violation_detections": unmatched_count,
        "worker_count_fully_verified": worker_count_fully_verified,
    }
