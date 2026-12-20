
from pprint import pprint

from app.agents.safety_agent import run_safety_agent
from app.agents.risk_assessment_agent import run_risk_assessment_agent


detections = [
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

print("\n========== SAFETY AGENT ==========")

safety_result = run_safety_agent(detections)

print("Safety status:", safety_result["assessment_status"])
print("Total findings:", safety_result["total_hazards"])

print("\n========== RISK ASSESSMENT AGENT ==========")

risk_result = run_risk_assessment_agent(safety_result)

pprint(risk_result, sort_dicts=False)

print("\n========== FINAL SUMMARY ==========")
print("Risk score:", risk_result.get("risk_score"))
print("Risk level:", risk_result.get("risk_level"))
print("Total hazards:", risk_result.get("total_hazards"))
print("Scoring method:", risk_result.get("scoring_method"))
print("\n========== TEST COMPLETED ==========")
