import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.database import SessionLocal
from models.compliance import ComplianceRequirement

initial_requirements = [
    {
        "requirement": "Personal Protective Equipment",
        "category": "PPE",
        "description": "Verify required PPE is available and used correctly.",
        "status": "Compliant",
        "priority": "High",
        "due_date": "Completed",
    },
    {
        "requirement": "Fall Protection",
        "category": "Work at Height",
        "description": "Review edge protection, fall arrest systems, and access.",
        "status": "Needs Review",
        "priority": "High",
        "due_date": "Oct 28, 2026",
    },
    {
        "requirement": "Equipment Inspection",
        "category": "Equipment",
        "description": "Confirm pre-use checks and equipment inspection records.",
        "status": "Pending",
        "priority": "Medium",
        "due_date": "Oct 29, 2026",
    },
    {
        "requirement": "Emergency Preparedness",
        "category": "Emergency",
        "description": "Check emergency procedures, exits, and first-aid readiness.",
        "status": "Compliant",
        "priority": "High",
        "due_date": "Completed",
    },
    {
        "requirement": "Site Housekeeping",
        "category": "Site Conditions",
        "description": "Review walkways, debris, cable management, and storage.",
        "status": "Pending",
        "priority": "Low",
        "due_date": "Oct 31, 2026",
    },
    {
        "requirement": "Safety Training Records",
        "category": "Training",
        "description": "Review worker induction and applicable safety training.",
        "status": "Needs Review",
        "priority": "Medium",
        "due_date": "Nov 02, 2026",
    },
]


db = SessionLocal()

try:
    if db.query(ComplianceRequirement).count() == 0:
        db.add_all([
            ComplianceRequirement(**item)
            for item in initial_requirements
        ])
        db.commit()
        print("Compliance requirements seeded successfully.")
    else:
        print("Compliance requirements already exist. Skipping seed.")

finally:
    db.close()