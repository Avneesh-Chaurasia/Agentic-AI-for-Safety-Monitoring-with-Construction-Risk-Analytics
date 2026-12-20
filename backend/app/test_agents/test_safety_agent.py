
from pprint import pprint

from app.agents.safety_agent import run_safety_agent


# Simulated detections from specialist_v2.pt
test_detections = [
    {
        "class_name": "no_helmet",
        "confidence": 0.94,
        "bbox": [100, 120, 220, 350],
        "source_model": "specialist_v2",
    },
    {
        "class_name": "no_vest",
        "confidence": 0.89,
        "bbox": [110, 130, 230, 360],
        "source_model": "specialist_v2",
    },
    {
        "class_name": "no_gloves",
        "confidence": 0.86,
        "bbox": [140, 200, 190, 250],
        "source_model": "specialist_v2",
    },
]

print("\n========== SAFETY AGENT TEST ==========\n")

result = run_safety_agent(test_detections)

pprint(result, sort_dicts=False)

print("\n========== TEST SUMMARY ==========")
print("Agent:", result.get("agent"))
print("Status:", result.get("status"))
print("Total detections:", result.get("total_detections"))
print("Total hazards:", result.get("total_hazards"))
print("Severity counts:", result.get("severity_counts"))
print("Assessment:", result.get("assessment_status"))
print("\n========== TEST COMPLETED ==========")
