from pprint import pprint

from app.agents.safety_agent import run_safety_agent
from app.agents.risk_assessment_agent import run_risk_assessment_agent
from app.agents.alert_generation_agent import run_alert_generation_agent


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

print("\n========== RISK ASSESSMENT ==========")
risk_result = run_risk_assessment_agent(safety_result)

print("\n========== ALERT GENERATION ==========")

alert_result = run_alert_generation_agent(
    safety_assessment=safety_result,
    risk_assessment=risk_result,
)

pprint(alert_result, sort_dicts=False)

print("\n========== TEST SUMMARY ==========")
print("Agent:", alert_result.get("agent"))
print("Status:", alert_result.get("status"))
print("Total alerts:", alert_result.get("total_alerts"))
print("Risk level:", risk_result.get("risk_level"))
print("Severity summary:", alert_result.get("alert_summary"))
print("Human review:", alert_result.get("human_review_required"))

print("\n========== TEST COMPLETED ==========")
