
from pathlib import Path
import time
import cv2
from ultralytics import YOLO

# --------------------------------------------------
# PATH CONFIGURATION
# --------------------------------------------------
BASE_DIR = Path(__file__).resolve().parents[2]
GENERAL_MODEL_PATH = BASE_DIR / "models" / "best.pt"
PPE_MODEL_PATH = BASE_DIR / "models" / "specialist_v2.pt"


# --------------------------------------------------
# CLASS CONFIGURATION
# --------------------------------------------------
PPE_CLASSES = {
    "helmet",
    "gloves",
    "vest",
    "boots",
    "goggles",
    "no_helmet",
    "no_goggle",
    "no_gloves",
    "no_boots",
    "no_vest",
}
# These classes are excluded from best.pt general detection.
GENERAL_EXCLUDED_CLASSES = {
    "helmet",
    "vest",
    "mask",
    "gloves",
    "safety_shoe",
    "goggles",
    "no_helmet",
    "no_mask",
    "no_vest",
}

PPE_MODEL_CLASSES = PPE_CLASSES
SPECIALIST_SITE_CLASSES = {"forklift"}
# --------------------------------------------------
# LOAD BOTH MODELS
# --------------------------------------------------
for model_path in (GENERAL_MODEL_PATH, PPE_MODEL_PATH):
    if not model_path.is_file():
        raise FileNotFoundError(
            f"YOLO model not found: {model_path}"
        )

general_model = YOLO(str(GENERAL_MODEL_PATH))
ppe_model = YOLO(str(PPE_MODEL_PATH))

# --------------------------------------------------
# HELPER: EXTRACT DETECTIONS
# --------------------------------------------------
def extract_detections(result, model, model_name, allowed_classes=None,
                       excluded_classes=None):

    detections = []
    if result.boxes is None:
        return detections
    for box in result.boxes:
        class_id = int(box.cls[0].item())
        confidence = float(box.conf[0].item())
        raw_name = model.names.get(class_id, str(class_id))
        class_name = str(raw_name).strip().lower()

        if allowed_classes is not None and class_name not in allowed_classes:
            continue
        if excluded_classes and class_name in excluded_classes:
            continue

        coordinates = box.xyxy[0].tolist()
        detections.append({
            "class_id": class_id,
            "class_name": class_name,
            "confidence": round(confidence, 4),
            "bbox": [
                round(float(value), 2)
                for value in coordinates
            ],
            "source_model": model_name,
        })

    return detections


def draw_annotations(image, detections, person_detections=None):
    annotated_image = image.copy()

    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = 0.55
    thickness = 2

    # -----------------------------------------------
    # DRAW OBJECT AND PPE DETECTIONS
    # -----------------------------------------------
    for detection in detections:
        class_name = detection["class_name"]

        # Person boxes are drawn separately below to avoid
        # duplicate boxes from the two detection models.
        if class_name == "person":
            continue

        x1, y1, x2, y2 = map(int, detection["bbox"])
        confidence = detection["confidence"]
        source_model = detection.get("source_model", "")

        if source_model == "specialist_v2":
            color = (255, 140, 0)  # Orange
        else:
            color = (200, 80, 0)   # Blue

        label = f"{class_name} {confidence:.2f}"

        cv2.rectangle(
            annotated_image,
            (x1, y1),
            (x2, y2),
            color,
            2
        )

        (text_width, text_height), baseline = cv2.getTextSize(
            label, font, font_scale, thickness
        )

        label_x = max(0, x1)
        label_y = max(text_height + baseline + 6, y1)

        cv2.rectangle(
            annotated_image,
            (label_x, label_y - text_height - baseline - 6),
            (label_x + text_width + 8, label_y),
            color,
            -1
        )

        cv2.putText(
            annotated_image,
            label,
            (label_x + 4, label_y - baseline - 3),
            font,
            font_scale,
            (255, 255, 255),
            thickness,
            cv2.LINE_AA
        )

    # -----------------------------------------------
    # DRAW WORKER BOUNDING BOXES
    # -----------------------------------------------
    for person in person_detections or []:
        x1, y1, x2, y2 = map(int, person["bbox"])

        person_id = person.get("person_id", "?")
        confidence = person["confidence"]

        # Green worker bounding box.
        color = (0, 200, 0)

        label = f"Person {person_id} {confidence:.2f}"

        cv2.rectangle(
            annotated_image,
            (x1, y1),
            (x2, y2),
            color,
            3
        )

        (text_width, text_height), baseline = cv2.getTextSize(
            label, font, font_scale, thickness
        )

        # Position the label above the worker when possible.
        label_x = max(0, x1)
        label_y = max(text_height + baseline + 6, y1)

        cv2.rectangle(
            annotated_image,
            (label_x, label_y - text_height - baseline - 6),
            (label_x + text_width + 8, label_y),
            color,
            -1
        )

        cv2.putText(
            annotated_image,
            label,
            (label_x + 4, label_y - baseline - 3),
            font,
            font_scale,
            (255, 255, 255),
            thickness,
            cv2.LINE_AA
        )

    return annotated_image

def detect_objects(
    image_path: str | Path,
    output_dir: str | Path,
    annotated_filename: str | None = None,
) -> dict:

    image_path = Path(image_path)
    output_dir = Path(output_dir)

    if not image_path.is_file():
        raise FileNotFoundError(
            f"Input image not found: {image_path}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)

    print("\n===== IMAGE SAVE PATH DEBUG =====")
    print("Input image:", image_path.resolve())
    print("Output directory:", output_dir.resolve())

    # -----------------------------------------------
    # GENERATE EXPECTED FILENAMES
    # -----------------------------------------------

    if not annotated_filename:
        if image_path.stem.startswith("original_"):
            inspection_id = image_path.stem.replace(
                "original_", "", 1
            )
            annotated_filename = (
                f"annotated_{inspection_id}.jpg"
            )
        else:
            annotated_filename = (
                f"{image_path.stem}_annotated.jpg"
            )

    annotated_filename = Path(
        annotated_filename
    ).name

    general_filename = annotated_filename

    general_path = output_dir / general_filename
    print("General image path:", general_path.resolve())

    ppe_filename = (f"{Path(general_filename).stem}_ppe.jpg")
    ppe_path = output_dir / ppe_filename

    print("General image path:", general_path.resolve())
    print("PPE image path:", ppe_path.resolve())
    print("================================\n")

    # -----------------------------------------------
    # READ ORIGINAL IMAGE
    # -----------------------------------------------

    original_image = cv2.imread(str(image_path))

    if original_image is None:
        raise RuntimeError(
            f"Could not read input image: {image_path}"
        )

    # -----------------------------------------------
    # RUN GENERAL YOLO
    # -----------------------------------------------
    general_start = time.perf_counter()
    general_results = general_model.predict(
        source=original_image,
        conf=0.25,
        iou=0.45,
        save=False,
        verbose=False,
        imgsz=640,
    )
    general_time = time.perf_counter() - general_start
    if not general_results:
        raise RuntimeError(
            "General YOLO returned no results."
        )

    # -----------------------------------------------
    # RAW GENERAL YOLO DEBUG
    # -----------------------------------------------

    # print("\n===== RAW GENERAL YOLO DEBUG =====")
    # print("Model classes:", general_model.names)

    # raw_boxes = general_results[0].boxes

    # if raw_boxes is not None:
    #     for box in raw_boxes:
    #         class_id = int(box.cls[0].item())
    #         confidence = float(box.conf[0].item())
    #         class_name = general_model.names.get(
    #             class_id,
    #             str(class_id)
    #         )

    #         print(
    #             f"Class: {class_name} | "
    #             f"ID: {class_id} | "
    #             f"Confidence: {confidence:.4f}"
    #         )

    # print("==================================\n")

    general_detections = extract_detections(
        general_results[0],
        general_model,
        "best",
        excluded_classes=GENERAL_EXCLUDED_CLASSES,
    )

    # -----------------------------------------------
    # RUN PPE YOLO
    # -----------------------------------------------
    ppe_start = time.perf_counter()
    ppe_results = ppe_model.predict(
        source=original_image,
        conf=0.25,
        save=False,
        verbose=False,
        imgsz=640,
    )
    ppe_time = time.perf_counter() - ppe_start
    if not ppe_results:
        raise RuntimeError(
            "PPE YOLO returned no results."
        )
    
    ppe_detections = extract_detections(
        ppe_results[0],
        ppe_model,
        "specialist_v2",
        allowed_classes=PPE_MODEL_CLASSES,
    )
    # Forklift is a site observation, not a PPE finding.
    forklift_detections = extract_detections(
        ppe_results[0],
        ppe_model,
        "specialist_v2",
        allowed_classes=SPECIALIST_SITE_CLASSES,
    )
    # -----------------------------------------------
    # PERSON DETECTION FROM PPE SPECIALIST MODEL
    # -----------------------------------------------

    person_detections = extract_detections(
        ppe_results[0],
        ppe_model,
        "specialist_v2",
        allowed_classes={"person"},
    )

    # Keep only reliable person detections.
    PERSON_CONFIDENCE_THRESHOLD = 0.50

    person_detections = [
        detection
        for detection in person_detections
        if detection["confidence"] >= PERSON_CONFIDENCE_THRESHOLD
    ]

    # Assign a unique ID to each detected worker in this image.
    for person_id, person in enumerate(person_detections, start=1):
        person["person_id"] = person_id

    print("\n===== PERSON DETECTIONS =====")
    print("Person detections:", len(person_detections))

    for person in person_detections:
        print(
            "Person confidence:",
            person["confidence"],
            "Bounding box:",
            person["bbox"],
        )

    # -----------------------------------------------
    # CREATE INDEPENDENT ANNOTATED IMAGES
    # -----------------------------------------------

    # General image: general objects + identified workers.
    general_annotated = draw_annotations(
        original_image,
        general_detections,
        person_detections,
    )

    # PPE image: ONLY PPE detections.
    ppe_annotated = draw_annotations(
        original_image,
        ppe_detections,
    )

    # -----------------------------------------------
    # SAVE BOTH IMAGES
    # -----------------------------------------------

    if not cv2.imwrite(
        str(general_path),
        general_annotated,
    ):
        raise RuntimeError(
            f"Failed to save general annotation: {general_path}"
        )

    if not cv2.imwrite(
        str(ppe_path),
        ppe_annotated,
    ):
        raise RuntimeError(
            f"Failed to save PPE annotation: {ppe_path}"
        )

    # -----------------------------------------------
    # PREPARE SITE DETECTIONS FOR HAZARD ANALYSIS
    # -----------------------------------------------
    site_detections = (
        general_detections
        + person_detections
        + forklift_detections
    )
    # Keep PPE findings separate from site observations.
    all_detections = (
        general_detections
        + ppe_detections
        + person_detections
        + forklift_detections
    )

    # -----------------------------------------------
    # DEBUG INFORMATION
    # -----------------------------------------------

    print("\n===== GENERAL YOLO =====")
    print("Model:", GENERAL_MODEL_PATH.name)
    print("Detections:", len(general_detections))
    print("Annotated image:", general_filename)

    print("\n===== PPE YOLO =====")
    print("Model:", PPE_MODEL_PATH.name)
    print("PPE detections:", len(ppe_detections))
    print("Forklift detections:", len(forklift_detections))
    print("Annotated image:", ppe_filename)

    # -----------------------------------------------
    # RESPONSE
    # -----------------------------------------------
    print("\n===== YOLO PERFORMANCE =====")
    print(f"General model: {general_time:.2f} seconds")
    print(f"PPE model:     {ppe_time:.2f} seconds")
    print(f"Total YOLO:    {general_time + ppe_time:.2f} seconds")
    print("============================\n")

    return {
        # General detector result
        "detections": all_detections,
        "general_detections": general_detections,
        "site_detections": site_detections,
        "annotated_image": general_filename,
        "total_general_detections": len(general_detections),
        "total_site_detections": len(site_detections),

        # PPE detector result
        "ppe_detection": {
            "model": "specialist_v2",
            "detections": ppe_detections,
            "annotated_image": ppe_filename,
            "total_detections": len(ppe_detections),
        },
        "ppe_detections": ppe_detections,
        "ppe_annotated_image": ppe_filename,
        "total_ppe_detections": len(ppe_detections),

        # Additional site detection information
        "person_detections": person_detections,
        "total_person_detections": len(person_detections),

        "forklift_detections": forklift_detections,
        "total_forklift_detections": len(forklift_detections),

        "total_detections": len(all_detections),
    }