
from pprint import pprint

from app.agents.safety_agent import run_safety_agent
from app.agents.risk_assessment_agent import run_risk_assessment_agent
from app.agents.site_risk_agent import run_site_risk_agent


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

print("\n========== SAFETY RECOMMENDATION ==========")

recommendation_result = run_site_risk_agent(
    hazard_result=safety_result,
    risk_result=risk_result,
)

pprint(recommendation_result, sort_dicts=False)

print("\n========== TEST SUMMARY ==========")
print("Agent:", recommendation_result.get("agent_name"))
print("Status:", recommendation_result.get("status"))
print("Risk score:", recommendation_result.get("risk_score"))
print("Risk level:", recommendation_result.get("risk_level"))
print("Total hazards:", recommendation_result.get("total_hazards"))
print("Action plan items:", len(recommendation_result.get("action_plan", [])))
print("Human review:", recommendation_result.get("requires_human_review"))

print("\n========== TEST COMPLETED ==========")
