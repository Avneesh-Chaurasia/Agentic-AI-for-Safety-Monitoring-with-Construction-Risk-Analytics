
import unittest

from app.agents.compliance_agent import run_compliance_agent


class TestComplianceAgent(unittest.TestCase):

    def setUp(self):
        self.safety_assessment = {
            "hazards": [
                {
                    "hazard": "Missing Helmet",
                    "category": "PPE Violation",
                    "severity": "High",
                    "description": "Possible missing helmet.",
                    "confidence": 0.91,
                }
            ]
        }

        self.requirements = [
            {
                "id": 1,
                "requirement": "Personal Protective Equipment",
                "category": "PPE",
                "description": "Verify required PPE is available and used.",
                "priority": "High",
            },
            {
                "id": 2,
                "requirement": "Fall Protection",
                "category": "Work at Height",
                "description": "Review fall arrest systems.",
                "priority": "High",
            },
            {
                "id": 3,
                "requirement": "Safety Training Records",
                "category": "Training",
                "description": "Review worker safety training.",
                "priority": "Medium",
            },
        ]

    def test_compliance_assessment(self):
        result = run_compliance_agent(
            self.safety_assessment,
            self.requirements,
        )

        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["total_requirements"], 3)
        self.assertEqual(result["potential_issues"], 1)
        self.assertEqual(result["insufficient_evidence"], 2)

    def test_ppe_potential_issue(self):
        result = run_compliance_agent(
            self.safety_assessment,
            self.requirements,
        )

        ppe_result = result["evaluated_requirements"][0]

        self.assertEqual(
            ppe_result["assessment"],
            "Potential Issue",
        )

        self.assertEqual(
            ppe_result["suggested_status"],
            "Needs Review",
        )

    def test_insufficient_evidence(self):
        result = run_compliance_agent(
            self.safety_assessment,
            self.requirements,
        )

        fall_result = result["evaluated_requirements"][1]

        self.assertEqual(
            fall_result["assessment"],
            "Insufficient Evidence",
        )

    def test_empty_requirements(self):
        result = run_compliance_agent(
            self.safety_assessment,
            [],
        )

        self.assertEqual(result["total_requirements"], 0)
        self.assertEqual(result["potential_issues"], 0)

    def test_invalid_input(self):
        with self.assertRaises(TypeError):
            run_compliance_agent(
                [],
                self.requirements,
            )


if __name__ == "__main__":
    unittest.main()
