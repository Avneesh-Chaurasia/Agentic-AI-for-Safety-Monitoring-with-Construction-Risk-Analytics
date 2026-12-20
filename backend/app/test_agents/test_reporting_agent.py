
import unittest

from app.agents.reporting_agent import run_reporting_agent


class TestReportingAgent(unittest.TestCase):

    def setUp(self):
        self.inspection_data = {
            "inspection_id": 101,
            "inspection_name": "Site Safety Inspection",
            "project_id": 1,
            "project_name": "Construction Project Alpha",
            "project_code": "CSP-001",
            "location": "Mumbai",
        }

        self.detection_result = {
            "total_detections": 2,
            "detections": [
                {"class_name": "person", "confidence": 0.95},
                {"class_name": "no_helmet", "confidence": 0.92},
            ],
        }

        self.safety_assessment = {
            "agent": "Safety Agent",
            "status": "completed",
            "total_hazards": 1,
            "hazards": [
                {
                    "hazard": "Missing Helmet",
                    "severity": "High",
                    "category": "PPE Violation",
                }
            ],
            "severity_counts": {
                "High": 1,
                "Medium": 0,
                "Low": 0,
            },
            "risk_score": 35,
            "risk_level": "Medium",
            "recommendations": ["Verify PPE"],
        }

        self.risk_assessment = {
            "risk_score": 35,
            "risk_level": "Medium",
            "scoring_method": "rule_based",
            "recommendations": ["Review safety controls"],
        }

        self.compliance_assessment = {
            "total_requirements": 3,
            "potential_issues": 1,
            "insufficient_evidence": 2,
            "evaluated_requirements": [],
            "recommendations": ["Review PPE compliance"],
        }

        self.insurance_assessment = {
            "total_exposures": 1,
            "insurance_exposures": [
                {
                    "insurance_category": "Workers' Compensation",
                    "review_priority": "Medium",
                }
            ],
            "recommendations": ["Review insurance arrangements"],
        }

        self.alert_result = {
            "total_alerts": 1,
            "alerts": [
                {
                    "title": "Missing Helmet",
                    "severity": "High",
                }
            ],
            "status": "completed",
        }

        self.site_risk_result = {
            "summary": "One potential safety finding identified.",
            "action_plan": [
                {
                    "action_id": 1,
                    "priority": "High",
                    "status": "Pending Review",
                }
            ],
            "recommendations": ["Verify PPE"],
        }

    def test_successful_report_generation(self):
        result = run_reporting_agent(
            self.inspection_data,
            self.detection_result,
            self.safety_assessment,
            self.risk_assessment,
            self.compliance_assessment,
            self.insurance_assessment,
            self.alert_result,
            self.site_risk_result,
        )

        self.assertEqual(result["agent"], "Reporting Agent")
        self.assertEqual(result["status"], "completed")

    def test_inspection_information(self):
        result = run_reporting_agent(
            self.inspection_data,
        )

        self.assertEqual(
            result["inspection_overview"]["project_code"],
            "CSP-001",
        )

    def test_all_sources_collected(self):
        result = run_reporting_agent(
            self.inspection_data,
            self.detection_result,
            self.safety_assessment,
            self.risk_assessment,
            self.compliance_assessment,
            self.insurance_assessment,
            self.alert_result,
            self.site_risk_result,
        )

        self.assertEqual(result["available_sources"], 7)
        self.assertEqual(result["total_sources"], 7)

    def test_recommendations_combined(self):
        result = run_reporting_agent(
            self.inspection_data,
            safety_assessment=self.safety_assessment,
            risk_assessment=self.risk_assessment,
            compliance_assessment=self.compliance_assessment,
            insurance_assessment=self.insurance_assessment,
        )

        recommendations = result["consolidated_recommendations"]

        self.assertIn("Verify PPE", recommendations)
        self.assertIn("Review safety controls", recommendations)
        self.assertIn("Review PPE compliance", recommendations)

    def test_partial_report(self):
        result = run_reporting_agent(
            self.inspection_data,
            safety_assessment=self.safety_assessment,
        )

        self.assertEqual(result["status"], "partial")
        self.assertEqual(result["available_sources"], 1)

    def test_invalid_inspection_input(self):
        with self.assertRaises(TypeError):
            run_reporting_agent([])

    def test_invalid_agent_output(self):
        with self.assertRaises(TypeError):
            run_reporting_agent(
                self.inspection_data,
                safety_assessment=[],
            )


if __name__ == "__main__":
    unittest.main()
