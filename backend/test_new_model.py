from pathlib import Path
from ultralytics import YOLO

# Paths
MODEL_PATH = Path("models/helmet_vest_fresh.pt")
IMAGE_PATH = Path("test_images/no helmet images.jpeg")
OUTPUT_DIR = Path("test_outputs")

# Verify files
if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model not found: {MODEL_PATH}")

if not IMAGE_PATH.exists():
    raise FileNotFoundError(
        f"Image not found: {IMAGE_PATH}. "
        "Place a test image at this path or update IMAGE_PATH."
    )

# Load the experimental model only
model = YOLO(str(MODEL_PATH))

# Run prediction
results = model.predict(
    source=str(IMAGE_PATH),
    conf=0.25,
    save=True,
    project=str(OUTPUT_DIR),
    name="helmet_vest_test",
    exist_ok=True
)

# Print detections
for result in results:
    print("\nDetected objects:")
    if len(result.boxes) == 0:
        print("No objects detected.")
    else:
        for box in result.boxes:
            class_id = int(box.cls[0].item())
            confidence = float(box.conf[0].item())
            class_name = model.names[class_id]

            print(f"{class_name}: {confidence:.2f}")

print("\nAnnotated image saved in:")
print(OUTPUT_DIR / "helmet_vest_test")
