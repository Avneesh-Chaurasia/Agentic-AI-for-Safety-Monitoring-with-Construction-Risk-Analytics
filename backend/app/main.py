from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import Base, engine
from app import models
from app import policy

from app.routes.auth import router as auth_router
from app.routes.inspections import router as inspection_router
from app.routes.ppe import router as ppe_router
from app.routes.projects import router as projects_router
from app.routes.incidents import router as incidents_router
from app.routes.compliance import router as compliance_router
from app.routes.insurance import router as insurance_router
from app.routes.policies import router as policies_router
from app.routes.agent_studio import router as agent_studio_router
from models import (
    Incident,
    ComplianceRequirement,
    ComplianceAssessment,
    AgentExecution,
    AgentExecutionStep,
)
from app.routes.chat import router as chat_router

# --------------------------------------------------
# Directory Configuration
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[1]

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------
# Database Initialization
# --------------------------------------------------

Base.metadata.create_all(bind=engine)


# --------------------------------------------------
# FastAPI Application
# --------------------------------------------------

app = FastAPI(
    title="ConstructSafe AI API",
    description=(
        "Backend for Agentic AI Safety Monitoring "
        "and Construction Risk Analytics"
    ),
    version="0.1.0",
)


# --------------------------------------------------
# CORS Configuration
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://agentic-ai-for-safety-monitoring-with-construction-luwbpb814.vercel.app/"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# Serve Uploaded and Annotated Images
# --------------------------------------------------

app.mount(
    "/files",
    StaticFiles(directory=str(UPLOAD_DIR)),
    name="files",
)


# --------------------------------------------------
# Register Inspection Routes
# --------------------------------------------------

app.include_router(
    inspection_router,
    prefix="/api",
)

app.include_router(
    ppe_router,
    prefix="/api",
)

app.include_router(
    auth_router, 
    prefix="/api"
)

app.include_router(
    projects_router, 
    prefix="/api"
)

app.include_router(
    incidents_router, 
    prefix="/api"
)

app.include_router(
    compliance_router, 
    prefix="/api"
)

app.include_router(
    chat_router, 
    prefix="/api"
)

app.include_router(
    insurance_router, 
    prefix="/api"
)

app.include_router(
    policies_router,
    prefix="/api",
)

app.include_router(
    agent_studio_router,
    prefix="/api",
)
# --------------------------------------------------
# Home Endpoint
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "ConstructSafe AI backend is running!",
        "status": "success",
    }


# --------------------------------------------------
# Health Check Endpoint
# --------------------------------------------------

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ConstructSafe AI API",
    }