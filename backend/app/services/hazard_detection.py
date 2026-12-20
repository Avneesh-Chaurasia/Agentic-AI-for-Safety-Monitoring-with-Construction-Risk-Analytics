from typing import Any

# --------------------------------------------------
# PPE VIOLATION RULES
# --------------------------------------------------
PPE_VIOLATIONS = {
    "no_helmet": {
        "hazard": "Missing Helmet",
        "severity": "High",
        "description": "The model detected a possible missing helmet.",
        "recommendation": (
            "Verify the finding and ensure the worker wears "
            "an approved safety helmet."
        ),
    },
    "no_vest": {
        "hazard": "Missing Safety Vest",
        "severity": "Low",
        "description": "The model detected a possible missing safety vest.",
        "recommendation": (
            "Verify the finding and ensure the worker wears "
            "a high-visibility safety vest."
        ),
    },
    "no_mask": {
        "hazard": "Missing Safety Mask",
        "severity": "Low",
        "description": "The model detected possible missing respiratory protection.",
        "recommendation": (
            "Verify the finding and assess whether respiratory "
            "protection is required for the task."
        ),
    },
    "no_goggle": {
        "hazard": "Missing Safety Goggles",
        "severity": "Low",
        "description": "The model detected possible missing eye protection.",
        "recommendation": (
            "Verify the finding and provide appropriate eye protection."
        ),
    },
    "no_gloves": {
        "hazard": "Missing Safety Gloves",
        "severity": "Medium",
        "description": "The model detected possible missing hand protection.",
        "recommendation": (
            "Verify the finding and provide gloves suitable for the task."
        ),
    },
    "no_boots": {
        "hazard": "Missing Safety Boots",
        "severity": "High",
        "description": "The model detected possible missing safety footwear.",
        "recommendation": (
            "Verify the finding and ensure suitable protective footwear."
        ),
    },
}

# --------------------------------------------------
# CONSTRUCTION-SITE OBSERVATIONS
# --------------------------------------------------

SITE_OBSERVATIONS = {
    "excavators": {
        "hazard": "Excavator Present",
        "severity": "Medium",
        "description": (
            "An excavator was detected. Its operating area and "
            "proximity to workers require assessment."
        ),
        "recommendation": (
            "Verify machinery operating zones, pedestrian separation, "
            "and site traffic controls."
        ),
    },
    "dump_truck": {
        "hazard": "Dump Truck Present",
        "severity": "Medium",
        "description": (
            "A dump truck was detected. Vehicle movement and "
            "pedestrian safety should be assessed."
        ),
        "recommendation": (
            "Check vehicle routes, reversing controls, and "
            "pedestrian exclusion zones."
        ),
    },
    "truck": {
        "hazard": "Construction Truck Present",
        "severity": "Medium",
        "description": (
            "A truck was detected. Its movement and proximity "
            "to workers should be assessed."
        ),
        "recommendation": (
            "Check vehicle routes, blind spots, and pedestrian separation."
        ),
    },
    "wheel_loader": {
        "hazard": "Wheel Loader Present",
        "severity": "Medium",
        "description": (
            "A wheel loader was detected. Its operating area "
            "should be checked."
        ),
        "recommendation": (
            "Check machinery operating zones and separation from workers."
        ),
    },
    "forklift": {
        "hazard": "Forklift Present",
        "severity": "Medium",
        "description": (
            "A forklift was detected. Its operating area, load handling, "
            "and proximity to workers require assessment."
        ),
        "recommendation": (
            "Verify forklift operating zones, load stability, "
            "pedestrian separation, and reversing controls."
        ),
    },
}


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def normalize_class_name(class_name: Any) -> str:
    return (
        str(class_name or "")
        .strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
    )


def valid_confidence(value: Any) -> float | None:
    try:
        confidence = float(value)
    except (TypeError, ValueError):
        return None

    if not 0.0 <= confidence <= 1.0:
        return None

    return confidence


def valid_bbox(value: Any) -> list | None:
    if not isinstance(value, (list, tuple)) or len(value) != 4:
        return None

    try:
        bbox = [round(float(x), 2) for x in value]
    except (TypeError, ValueError):
        return None

    x1, y1, x2, y2 = bbox

    if x2 <= x1 or y2 <= y1:
        return None

    return bbox


def intersection_over_detection(
    detection_bbox: list,
    person_bbox: list,
) -> float:
    """
    Calculates what fraction of the PPE violation box
    lies inside a detected person's bounding box.

    PPE boxes are generally smaller than person boxes,
    so this is more useful than ordinary IoU.
    """

    dx1, dy1, dx2, dy2 = detection_bbox
    px1, py1, px2, py2 = person_bbox

    intersection_x1 = max(dx1, px1)
    intersection_y1 = max(dy1, py1)
    intersection_x2 = min(dx2, px2)
    intersection_y2 = min(dy2, py2)

    intersection_width = max(
        0.0, intersection_x2 - intersection_x1
    )
    intersection_height = max(
        0.0, intersection_y2 - intersection_y1
    )

    intersection_area = intersection_width * intersection_height

    detection_area = (
        (dx2 - dx1) * (dy2 - dy1)
    )

    if detection_area <= 0:
        return 0.0

    return intersection_area / detection_area


def associate_person(
    violation_bbox: list | None,
    person_detections: list[dict[str, Any]],
    minimum_overlap: float = 0.50,
) -> dict[str, Any] | None:
    """
    Associates a PPE violation with the best matching person.

    Returns None when no sufficiently reliable association exists.
    """

    if violation_bbox is None:
        return None

    best_person = None
    best_overlap = 0.0

    for person in person_detections:

        if not isinstance(person, dict):
            continue

        person_bbox = valid_bbox(person.get("bbox"))

        if person_bbox is None:
            continue

        overlap = intersection_over_detection(
            violation_bbox,
            person_bbox,
        )

        if overlap > best_overlap:
            best_overlap = overlap
            best_person = person

    if best_person is None or best_overlap < minimum_overlap:
        return None

    return {
        "person": best_person,
        "overlap": round(best_overlap, 4),
    }

def build_image_findings(
    hazards: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Consolidate worker-level hazards into image-level findings.

    PPE:
      - One entry per violation category.
      - Count unique verified workers.
      - Keep unverified detections separate.

    Site observations:
      - One entry per observation category.
      - Preserve the detected object count.
    """

    groups: dict[str, dict[str, Any]] = {}

    for hazard in hazards:
        class_name = hazard.get("detected_class")

        if not class_name:
            continue

        group = groups.setdefault(
            class_name,
            {
                "hazard": hazard.get("hazard"),
                "category": hazard.get("category"),
                "detected_class": class_name,
                "severity": hazard.get("severity"),
                "description": hazard.get("description"),
                "recommendation": hazard.get("recommendation"),
                "confidence": 0.0,
                "detection_count": 0,
                "worker_ids": set(),
                "unverified_violation_detections": 0,
                "bounding_boxes": [],
            },
        )

        group["confidence"] = max(
            group["confidence"],
            float(hazard.get("confidence") or 0),
        )

        group["detection_count"] += int(
            hazard.get("detection_count") or 1
        )

        bbox = hazard.get("bbox")
        if bbox:
            group["bounding_boxes"].append(bbox)

        if hazard.get("category") == "PPE Violation":
            if hazard.get("worker_count_verified"):
                group["worker_ids"].update(
                    str(worker_id)
                    for worker_id in hazard.get("worker_ids", [])
                    if worker_id is not None
                )
            else:
                group["unverified_violation_detections"] += int(
                    hazard.get("detection_count") or 1
                )

    image_findings = []

    for group in groups.values():
        worker_ids = sorted(group["worker_ids"])
        is_ppe = group["category"] == "PPE Violation"

        finding = {
            "hazard": group["hazard"],
            "category": group["category"],
            "detected_class": group["detected_class"],
            "severity": group["severity"],
            "description": group["description"],
            "recommendation": group["recommendation"],
            "confidence": round(group["confidence"], 4),
            "detection_count": group["detection_count"],
            "bounding_boxes": group["bounding_boxes"],
        }

        if is_ppe:
            finding.update({
                "affected_workers": len(worker_ids),
                "worker_ids": worker_ids,
                "worker_count_verified": (
                    len(worker_ids) > 0
                    and group["unverified_violation_detections"] == 0
                ),
                "unverified_violation_detections": (
                    group["unverified_violation_detections"]
                ),
            })
        else:
            finding["detected_objects"] = group["detection_count"]

        image_findings.append(finding)

    return image_findings

# --------------------------------------------------
# HAZARD DETECTION
# --------------------------------------------------
def detect_hazards(
    detections: list[dict[str, Any]],
    person_detections: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:

    hazards = []
    recommendations = []
    recognized_classes = set()

    person_detections = (
        person_detections
        if isinstance(person_detections, list)
        else []
    )

    if not isinstance(detections, list):
        detections = []

    ppe_groups = {}
    site_findings = {}
    unmatched_violations = []

    for detection in detections:

        if not isinstance(detection, dict):
            continue

        class_name = normalize_class_name(
            detection.get("class_name")
        )

        confidence = valid_confidence(
            detection.get("confidence")
        )

        if confidence is None:
            continue

        source_model = detection.get("source_model")
        bbox = valid_bbox(detection.get("bbox"))

        # ------------------------------
        # PPE VIOLATIONS
        # ------------------------------

        if class_name in PPE_VIOLATIONS:

            if source_model != "specialist_v2":
                continue

            hazard_info = PPE_VIOLATIONS[class_name]

            association = associate_person(
                bbox,
                person_detections,
            )

            recognized_classes.add(class_name)

            if association is not None:

                person = association["person"]
                person_id = person.get("person_id")

                # A person ID is needed for reliable worker deduplication.
                if person_id is not None:

                    group_key = (class_name, str(person_id))

                    group = ppe_groups.setdefault(
                        group_key,
                        {
                            "hazard_info": hazard_info,
                            "class_name": class_name,
                            "person_id": person_id,
                            "confidence": confidence,
                            "bbox": bbox,
                            "detection_count": 0,
                            "association_overlap": association["overlap"],
                            "worker_count_verified": True,
                        },
                    )

                    group["detection_count"] += 1
                    group["confidence"] = max(
                        group["confidence"], confidence
                    )

                    if association["overlap"] > group["association_overlap"]:
                        group["association_overlap"] = association["overlap"]

                    continue

            # No reliable person ID: do not invent a worker count.
            unmatched_violations.append({
                "class_name": class_name,
                "hazard_info": hazard_info,
                "confidence": confidence,
                "bbox": bbox,
                "source_model": source_model,
            })

        # ------------------------------
        # SITE OBSERVATIONS
        # ------------------------------
        elif class_name in SITE_OBSERVATIONS:

            hazard_info = SITE_OBSERVATIONS[class_name]

            finding_key = (
                class_name,
                tuple(bbox) if bbox else (),
                source_model,
            )

            recognized_classes.add(class_name)

            if finding_key in site_findings:
                site_findings[finding_key]["confidence"] = max(
                    site_findings[finding_key]["confidence"],
                    confidence,
                )
                site_findings[finding_key]["detection_count"] += 1
                continue

            site_findings[finding_key] = {
                "hazard_info": hazard_info,
                "class_name": class_name,
                "confidence": confidence,
                "bbox": bbox,
                "source_model": source_model,
                "detection_count": 1,
            }

    # --------------------------------------------------
    # BUILD CONSOLIDATED PPE FINDINGS
    # --------------------------------------------------

    for group in ppe_groups.values():

        hazard_info = group["hazard_info"]

        hazards.append({
            "hazard": hazard_info["hazard"],
            "category": "PPE Violation",
            "severity": hazard_info["severity"],
            "description": hazard_info["description"],
            "confidence": round(group["confidence"], 4),
            "bbox": group["bbox"],
            "detected_class": group["class_name"],
            "source_model": "specialist_v2",
            "recommendation": hazard_info["recommendation"],
            "verification_required": True,

            "affected_workers": 1,
            "worker_ids": [group["person_id"]],
            "worker_count_verified": True,
            "detection_count": group["detection_count"],
            "association_overlap": group["association_overlap"],
        })

    # --------------------------------------------------
    # BUILD UNMATCHED PPE FINDINGS
    # --------------------------------------------------

    # Deduplicate only identical unmatched detections.
    unmatched_groups = {}

    for item in unmatched_violations:

        key = (
            item["class_name"],
            tuple(item["bbox"]) if item["bbox"] else (),
            item["source_model"],
        )

        if key not in unmatched_groups:
            unmatched_groups[key] = item
            unmatched_groups[key]["detection_count"] = 1
        else:
            unmatched_groups[key]["detection_count"] += 1
            unmatched_groups[key]["confidence"] = max(
                unmatched_groups[key]["confidence"],
                item["confidence"],
            )

    for item in unmatched_groups.values():

        hazard_info = item["hazard_info"]

        hazards.append({
            "hazard": hazard_info["hazard"],
            "category": "PPE Violation",
            "severity": hazard_info["severity"],
            "description": hazard_info["description"],
            "confidence": round(item["confidence"], 4),
            "bbox": item["bbox"],
            "detected_class": item["class_name"],
            "source_model": item["source_model"],
            "recommendation": hazard_info["recommendation"],
            "verification_required": True,

            "affected_workers": None,
            "worker_ids": [],
            "worker_count_verified": False,
            "detection_count": item["detection_count"],
            "association_overlap": None,
        })

    # --------------------------------------------------
    # BUILD SITE FINDINGS
    # --------------------------------------------------

    for item in site_findings.values():

        hazard_info = item["hazard_info"]

        hazards.append({
            "hazard": hazard_info["hazard"],
            "category": "Site Observation",
            "severity": hazard_info["severity"],
            "description": hazard_info["description"],
            "confidence": round(item["confidence"], 4),
            "bbox": item["bbox"],
            "detected_class": item["class_name"],
            "source_model": item["source_model"],
            "recommendation": hazard_info["recommendation"],
            "verification_required": True,
            "affected_workers": None,
            "worker_count_verified": False,
            "detection_count": item["detection_count"],
        })

    # --------------------------------------------------
    # SUMMARY
    # --------------------------------------------------

    severity_counts = {
        "High": 0,
        "Medium": 0,
        "Low": 0,
    }

    for hazard in hazards:
        severity_counts[hazard["severity"]] += 1

        recommendation = hazard["recommendation"]

        if recommendation not in recommendations:
            recommendations.append(recommendation)

    verified_worker_ids = {
        str(group["person_id"])
        for group in ppe_groups.values()
    }

    unmatched_count = sum(
        item["detection_count"]
        for item in unmatched_groups.values()
    )

    if not detections:
        assessment_status = "Needs Review"
        assessment_message = (
            "No detections were returned. The image could not "
            "be assessed reliably."
        )

    elif not hazards:
        assessment_status = "Needs Review"
        assessment_message = (
            "No hazards matched the current rules. This does not "
            "confirm that the site is safe. Human review is required."
        )

    else:
        assessment_status = "Findings Identified"
        assessment_message = (
            f"Identified {len(hazards)} consolidated safety finding(s). "
            "Verify these findings before making safety decisions."
        )
    image_findings = build_image_findings(hazards)
    return {
        "total_hazards": len(hazards),
        "hazards": hazards,
        "severity_counts": severity_counts,
        "recommendations": recommendations,
        "assessment_status": assessment_status,
        "assessment_message": assessment_message,
        "recognized_hazard_classes": sorted(recognized_classes),
        "human_review_required": True,
        "image_findings": image_findings,
        "workers_with_violations": len(verified_worker_ids),
        "verified_worker_ids": sorted(verified_worker_ids),
        "unverified_violation_detections": unmatched_count,
        "worker_count_fully_verified": unmatched_count == 0,
    }
