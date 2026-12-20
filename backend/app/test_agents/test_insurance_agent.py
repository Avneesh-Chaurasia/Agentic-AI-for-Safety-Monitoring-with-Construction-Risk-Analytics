
import unittest

from app.agents.insurance_agent import run_insurance_agent


class TestInsuranceAgent(unittest.TestCase):

    def setUp(self):
        self.safety_assessment = {
            "risk_score": 35,
            "risk_level": "Medium",
            "hazards": [
                {
                    "hazard": "Missing Helmet",
                    "category": "PPE Violation",
                    "severity": "High",
                },
                {
                    "hazard": "Missing Safety Vest",
                    "category": "PPE Violation",
                    "severity": "High",
                },
                {
                    "hazard": "Excavator Present",
                    "category": "Site Observation",
                    "severity": "Medium",
                },
            ],
        }

        self.project_details = {
            "name": "Construction Project Alpha",
            "project_code": "CSP-001",
        }

    def test_successful_execution(self):
        result = run_insurance_agent(
            self.safety_assessment,
            self.project_details,
        )

        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["agent"], "Insurance Agent")

    def test_insurance_exposures(self):
        result = run_insurance_agent(
            self.safety_assessment,
            self.project_details,
        )

        self.assertEqual(result["total_exposures"], 2)

    def test_ppe_insurance_exposure(self):
        result = run_insurance_agent(
            self.safety_assessment,
            self.project_details,
        )

        categories = [
            item["insurance_category"]
            for item in result["insurance_exposures"]
        ]

        self.assertIn("Workers' Compensation", categories)

    def test_equipment_insurance_exposure(self):
        result = run_insurance_agent(
            self.safety_assessment,
            self.project_details,
        )

        categories = [
            item["insurance_category"]
            for item in result["insurance_exposures"]
        ]

        self.assertIn("Plant and Equipment Insurance", categories)

    def test_empty_hazards(self):
        assessment = {
            "risk_score": 0,
            "risk_level": "Needs Review",
            "hazards": [],
        }

        result = run_insurance_agent(assessment)

        self.assertEqual(result["total_exposures"], 0)
        self.assertTrue(result["human_review_required"])

    def test_invalid_input(self):
        with self.assertRaises(TypeError):
            run_insurance_agent(
                [],
                self.project_details,
            )

    def test_coverage_not_verified(self):
        result = run_insurance_agent(
            self.safety_assessment,
            self.project_details,
        )

        self.assertFalse(result["coverage_verified"])
        self.assertFalse(result["claim_eligibility_verified"])


if __name__ == "__main__":
    unittest.main()
