
from pathlib import Path
import csv
import time

from ultralytics import YOLO

# Project paths
BASE_DIR = Path(__file__).resolve().parent
MODEL_A_PATH = BASE_DIR / "models" / "best.pt"
MODEL_B_PATH = BASE_DIR / "models" / "helmet_vest_fresh.pt"
TEST_DIR = BASE_DIR / "test_images"
OUTPUT_DIR = BASE_DIR / "model_comparison"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# Use the same confidence threshold for both models
CONFIDENCE_THRESHOLD = 0.25
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

def main():
    # Validate paths before loading models
    for path in (MODEL_A_PATH, MODEL_B_PATH):
        if not path.is_file():
            raise FileNotFoundError(f"Model not found: {path}")

    images = sorted(
        path for path in TEST_DIR.iterdir()
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    )

    if not images:
        raise FileNotFoundError(f"No test images found in {TEST_DIR}")

    print("Loading Model A: best.pt")
    model_a = YOLO(str(MODEL_A_PATH))

    print("Loading Model B: helmet_vest_fresh.pt")
    model_b = YOLO(str(MODEL_B_PATH))

    models = [
        ("best.pt", model_a),
        ("helmet_vest_fresh.pt", model_b),
    ]

    rows = []

    for image_path in images:
        print(f"\n{'=' * 65}")
        print(f"Image: {image_path.name}")

        for model_name, model in models:
            start = time.perf_counter()

            results = model.predict(
                source=str(image_path),
                conf=CONFIDENCE_THRESHOLD,
                save=False,
                verbose=False,
                device="cpu",
            )

            elapsed = time.perf_counter() - start
            result = results[0]

            detections = []

            if result.boxes is not None:
                for box in result.boxes:
                    class_id = int(box.cls[0].item())
                    confidence = float(box.conf[0].item())
                    class_name = model.names.get(
                        class_id, str(class_id)
                    )

                    detections.append({
                        "class_id": class_id,
                        "class_name": class_name,
                        "confidence": round(confidence, 4),
                    })

            # Save a separate annotated image for each model
            annotated_path = (
                OUTPUT_DIR
                / f"{image_path.stem}__{model_name.replace('.pt', '')}.jpg"
            )

            if not result.save(str(annotated_path)):
                raise RuntimeError(
                    f"Could not save annotated image: {annotated_path}"
                )

            class_counts = {}
            for detection in detections:
                name = detection["class_name"]
                class_counts[name] = class_counts.get(name, 0) + 1

            rows.append({
                "image": image_path.name,
                "model": model_name,
                "total_detections": len(detections),
                "inference_time_seconds": round(elapsed, 4),
                "class_counts": str(class_counts),
                "detections": str(detections),
                "annotated_image": str(annotated_path),
            })

            print(f"\nModel: {model_name}")
            print(f"Detections: {len(detections)}")
            print(f"Inference time: {elapsed:.4f} seconds")
            print(f"Class counts: {class_counts}")
            print(f"Annotated image: {annotated_path}")

    # Save a CSV report for later analysis
    report_path = OUTPUT_DIR / "comparison_report.csv"

    with report_path.open("w", newline="", encoding="utf-8") as csvfile:
        fieldnames = [
            "image",
            "model",
            "total_detections",
            "inference_time_seconds",
            "class_counts",
            "detections",
            "annotated_image",
        ]

        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"\n{'=' * 65}")
    print("Comparison completed successfully.")
    print(f"CSV report: {report_path}")
    print(f"Annotated images: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
