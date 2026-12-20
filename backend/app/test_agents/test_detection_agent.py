from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from app.agents.detection_agent import run_detection_agent


class TestDetectionAgent(unittest.TestCase):

    def setUp(self):
        self.temp_dir = TemporaryDirectory()
        self.image_path = Path(self.temp_dir.name) / "site.jpg"
        self.image_path.write_bytes(b"test image")

        self.general_result = {
            "detections": [
                {
                    "class_id": 0,
                    "class_name": "person",
                    "confidence": 0.95,
                    "bbox": [10, 20, 100, 200],
                }
            ],
            "annotated_image": "site_annotated.jpg",
            "total_detections": 1,
        }

        self.ppe_result = {
            "model": "helmet_vest_fresh",
            "detections": [
                {
                    "class_id": 1,
                    "class_name": "NoHelmet",
                    "confidence": 0.91,
                    "bbox": [15, 25, 90, 180],
                }
            ],
            "total_detections": 1,
            "annotated_image": object(),
            "image_width": 640,
            "image_height": 480,
        }

    def tearDown(self):
        self.temp_dir.cleanup()

    @patch("app.agents.detection_agent.cv2.imwrite", return_value=True)
    @patch("app.agents.detection_agent.detect_ppe")
    @patch("app.agents.detection_agent.detect_objects")
    def test_successful_detection(
        self, mock_general, mock_ppe, mock_imwrite
    ):
        mock_general.return_value = self.general_result
        mock_ppe.return_value = self.ppe_result

        result = run_detection_agent(self.image_path)

        self.assertEqual(result["status"], "completed")
        self.assertEqual(result["total_detections"], 2)
        self.assertEqual(len(result["detections"]), 2)

        mock_general.assert_called_once()
        mock_ppe.assert_called_once()
        mock_imwrite.assert_called_once()

    @patch("app.agents.detection_agent.cv2.imwrite", return_value=True)
    @patch("app.agents.detection_agent.detect_ppe")
    @patch("app.agents.detection_agent.detect_objects")
    def test_detection_sources(
        self, mock_general, mock_ppe, mock_imwrite
    ):
        mock_general.return_value = self.general_result
        mock_ppe.return_value = self.ppe_result

        result = run_detection_agent(self.image_path)

        self.assertEqual(
            result["detections"][0]["source_model"],
            "general_yolo",
        )

        self.assertEqual(
            result["detections"][1]["source_model"],
            "helmet_vest_fresh",
        )

    @patch("app.agents.detection_agent.cv2.imwrite", return_value=True)
    @patch("app.agents.detection_agent.detect_ppe")
    @patch("app.agents.detection_agent.detect_objects")
    def test_empty_detections(
        self, mock_general, mock_ppe, mock_imwrite
    ):
        mock_general.return_value = {
            **self.general_result,
            "detections": [],
        }

        mock_ppe.return_value = {
            **self.ppe_result,
            "detections": [],
        }

        result = run_detection_agent(self.image_path)

        self.assertEqual(result["total_detections"], 0)
        self.assertEqual(result["detections"], [])

    @patch("app.agents.detection_agent.detect_objects")
    def test_invalid_image_path(self, mock_general):
        with self.assertRaises(FileNotFoundError):
            run_detection_agent("missing_image.jpg")

        mock_general.assert_not_called()

    @patch("app.agents.detection_agent.cv2.imwrite", return_value=False)
    @patch("app.agents.detection_agent.detect_ppe")
    @patch("app.agents.detection_agent.detect_objects")
    def test_annotated_image_save_failure(
        self, mock_general, mock_ppe, mock_imwrite
    ):
        mock_general.return_value = self.general_result
        mock_ppe.return_value = self.ppe_result

        with self.assertRaises(RuntimeError):
            run_detection_agent(self.image_path)


if __name__ == "__main__":
    unittest.main()