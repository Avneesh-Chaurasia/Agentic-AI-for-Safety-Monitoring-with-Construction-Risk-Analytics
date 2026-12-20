
import unittest

from app.agents.site_risk_agent import run_site_risk_agent


class TestSiteRiskAgent(unittest.TestCase):

    def setUp(self):
        self.hazard_result = {
            "hazards": [
                {
                    "hazard": "Missing Helmet",
                    "severity": "High",
                    "description": "Worker may not have a helmet.",
                    "recommendation": "Verify helmet use.",
                }
            ],
            "recommendations": ["Verify PPE"],
            "assessment_status": "Findings Identified",
        }

        self.risk_result = {
            "risk_score": 35,
            "risk_level": "Medium",
            "recommendations": ["Review safety controls"],
        }

    def test_successful_execution(self):
        result = run_site_risk_agent(
            self.hazard_result,
            self.risk_result,
        )

        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["agent_name"], "Site Risk Agent")

    def test_risk_information(self):
        result = run_site_risk_agent(
            self.hazard_result,
            self.risk_result,
        )

        self.assertEqual(result["risk_score"], 35)
        self.assertEqual(result["risk_level"], "Medium")

    def test_recommendations_combined(self):
        result = run_site_risk_agent(
            self.hazard_result,
            self.risk_result,
        )

        self.assertIn("Verify PPE", result["recommendations"])
        self.assertIn(
            "Review safety controls",
            result["recommendations"],
        )

    def test_action_plan_generated(self):
        result = run_site_risk_agent(
            self.hazard_result,
            self.risk_result,
        )

        action = result["action_plan"][0]

        self.assertEqual(action["priority"], "High")
        self.assertEqual(action["status"], "Pending Review")
        self.assertIn("action_id", action)

    def test_invalid_input(self):
        with self.assertRaises(TypeError):
            run_site_risk_agent(
                [],
                self.risk_result,
            )

    def test_empty_hazards(self):
        hazard_result = {
            "hazards": [],
            "recommendations": [],
            "assessment_status": "Needs Review",
        }

        risk_result = {
            "risk_score": 0,
            "risk_level": "Needs Review",
            "recommendations": [],
        }

        result = run_site_risk_agent(
            hazard_result,
            risk_result,
        )

        self.assertEqual(result["assessment_status"], "Needs Review")
        self.assertTrue(result["requires_human_review"])


if __name__ == "__main__":
    unittest.main()
