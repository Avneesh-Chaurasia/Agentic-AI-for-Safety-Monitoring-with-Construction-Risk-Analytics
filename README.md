<div align="center">

# 🏗️ ConstructSafe AI

### Agentic AI for Safety Monitoring with Construction Risk Analytics

**An intelligent construction safety platform combining Computer Vision, Agentic AI, PPE Detection, Risk Assessment and Automated Compliance Reporting.**

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![YOLO](https://img.shields.io/badge/YOLO-00FFFF?style=for-the-badge&logo=ultralytics&logoColor=black)
![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)
![Agentic AI](https://img.shields.io/badge/Agentic_AI-8B5CF6?style=for-the-badge)
![Computer Vision](https://img.shields.io/badge/Computer_Vision-5C3EE8?style=for-the-badge)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-2563EB?style=for-the-badge)](https://agentic-ai-for-safety-monitoring-wi.vercel.app)
[![GitHub Repository](https://img.shields.io/badge/GitHub_Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AvneeshChaurasia/Agentic-AI-for-Safety-Monitoring-with-Construction-Risk-Analytics)

</div>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Problem Statement](#-problem-statement)
- [Objectives](#-objectives)
- [Key Features](#-key-features)
- [AI Agent Studio](#-ai-agent-studio)
- [PPE Detection](#-ppe-detection)
- [System Architecture](#-system-architecture)
- [Workflow](#-workflow)
- [Technology Stack](#-technology-stack)
- [Inspection Report](#-inspection-report)
- [Project Structure](#-project-structure)
- [API Integration](#-api-integration)
- [Installation](#-installation)
- [Deployment](#-deployment)
- [Future Scope](#-future-scope)
- [Author](#-author)

---

## 🌐 Overview

ConstructSafe AI is an intelligent construction safety monitoring and risk analytics platform designed to transform construction site images into structured, actionable safety intelligence.

The platform combines object detection with multiple specialized AI agents to identify potential hazards, evaluate PPE compliance, assess construction risks, review regulatory requirements and generate comprehensive inspection reports.

Instead of stopping at object detection, ConstructSafe AI processes visual evidence through an agentic workflow to support informed safety decisions.

---

## ⚠️ Problem Statement

Construction sites involve multiple safety challenges:

- Missing or improper Personal Protective Equipment (PPE).
- Manual inspection processes that are time-consuming.
- Difficulty identifying hazards across multiple site images.
- Repeated violations and fragmented inspection records.
- Complex regulatory compliance requirements.
- Delayed corrective actions and risk assessment.
- Limited integration between safety, compliance and insurance reviews.

ConstructSafe AI aims to address these challenges through a unified AI-powered inspection workflow.

---

## 🎯 Objectives

- Automate construction site safety inspections.
- Detect workers and PPE-related violations using computer vision.
- Identify and categorize potential construction hazards.
- Evaluate risk severity and recommend corrective actions.
- Connect findings with relevant compliance requirements.
- Support insurance-related risk reviews.
- Generate structured, downloadable inspection reports.
- Provide a centralized dashboard for safety analysis.

---

## ✨ Key Features

### 📷 AI-Powered Site Inspection

- Construction site image analysis.
- Visual hazard identification.
- Object detection using YOLO.
- Annotated detection results.
- PPE violation identification.
- Multiple-image inspection workflow.

### 🦺 PPE Compliance Monitoring

- Helmet detection.
- Safety vest detection.
- Safety mask detection.
- Safety goggles detection.
- Safety gloves detection.
- Safety boots detection.
- Missing PPE identification.
- Detection confidence and occurrence tracking.

### 🤖 Agent Studio

- Specialized AI agents for different inspection domains.
- Agent selection and execution workflow.
- Centralized agent execution results.
- Structured inspection reports.
- Evidence-based findings and recommendations.

### 📊 Construction Risk Analytics

- Hazard categorization.
- Risk severity assessment.
- Site-level risk analysis.
- Safety and compliance insights.
- Corrective action recommendations.
- Consolidated inspection findings.

### 🚨 Safety Alerts

- Identification of safety violations.
- Severity-based findings.
- Consolidated alerts.
- Violation occurrence tracking.
- Recommended corrective measures.

### 📄 Automated Inspection Reporting

- Safety assessment summary.
- Detected hazards and PPE violations.
- Original and annotated inspection images.
- Risk assessment findings.
- Compliance requirements and references.
- Insurance review results.
- Corrective action recommendations.
- Consolidated violation counts.
- Printable and downloadable inspection reports.

---

## 🤖 AI Agent Studio

ConstructSafe AI uses a multi-agent architecture to separate inspection responsibilities into specialized domains.

| AI Agent | Responsibility |
|---|---|
| 🦺 Safety Assessment Agent | Identifies hazards, PPE violations and unsafe site conditions. |
| 📊 Risk Assessment Agent | Evaluates identified hazards and their potential risk severity. |
| 📋 Compliance Review Agent | Reviews violations against relevant safety requirements and provides corrective actions. |
| 🛡️ Insurance Review Agent | Reviews safety findings from an insurance and risk exposure perspective. |

### Agentic Workflow

```mermaid
flowchart TD
    A[Construction Site Images] --> B[Image Processing]
    B --> C[YOLO Object Detection]
    C --> D[Detected Objects and PPE Findings]
    D --> E[Agent Studio]
    E --> F[LangGraph Workflow]
    F --> G[Safety Assessment Agent]
    F --> H[Risk Assessment Agent]
    F --> I[Compliance Review Agent]
    F --> J[Insurance Review Agent]
    G --> K[Consolidated Inspection Report]
    H --> K
    I --> K
    J --> K
    K --> L[Dashboard and PDF Report]
```

The diagram represents the logical flow of inspection information through the platform.

---

## 🦺 PPE Detection

The computer vision module identifies PPE-related findings from construction site images.

| PPE Category | Example Detection Class |
|---|---|
| Safety Helmet | `no_helmet` |
| Safety Vest | `no_vest` |
| Face Mask | `no_mask` |
| Safety Goggles | `no_goggle` |
| Safety Gloves | `no_gloves` |
| Safety Boots | `no_boots` |

### Detection Output

- Detected PPE violations.
- Annotated images with bounding boxes.
- Detection confidence.
- Number of occurrences.
- Image-level findings.
- Associated safety recommendations.

### Consolidated Violation Reporting

Rather than displaying the same violation repeatedly, the reporting workflow is designed to consolidate unique violations while retaining:

- Total occurrence count.
- Severity level.
- Detection confidence.
- Violation description.
- Corrective actions.
- Related compliance requirement IDs.
- Associated image evidence.

This makes inspection reports easier to review without losing important detection information.

---

## 🏛️ System Architecture

```mermaid
flowchart TB
    subgraph Frontend
        A[React and Vite]
        B[Inspection Dashboard]
        C[Agent Studio]
        D[Inspection Report UI]
        A --> B
        A --> C
        A --> D
    end

    subgraph Backend
        E[Python Backend API]
        F[Image Processing]
        G[YOLO Detection]
        H[Agent Orchestration]
        I[Report Generation]
        E --> F
        F --> G
        G --> H
        H --> I
    end

    subgraph AI Agents
        J[Safety Agent]
        K[Risk Agent]
        L[Compliance Agent]
        M[Insurance Agent]
    end

    C --> E
    H --> J
    H --> K
    H --> L
    H --> M
    J --> I
    K --> I
    L --> I
    M --> I
    I --> D
```

---

## 🔄 Inspection Workflow

1. **Image Input:** The user provides construction site images for inspection.
2. **Computer Vision:** The detection pipeline analyzes the images for workers, PPE and relevant hazards.
3. **Evidence Generation:** Detection results and annotated images are prepared.
4. **Agent Selection:** The user selects the required inspection agents.
5. **Agent Execution:** The agentic workflow processes the available inspection evidence.
6. **Risk Analysis:** Findings are evaluated for severity and potential risk.
7. **Compliance Review:** Violations are reviewed against applicable safety requirements.
8. **Report Consolidation:** Duplicate findings are grouped while preserving occurrence counts and supporting evidence.
9. **Final Report:** The inspection results are presented in a structured, printable report.

---

## 🛠️ Technology Stack

### 🎨 Frontend Development

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Lucide](https://img.shields.io/badge/Lucide_Icons-F56565?style=for-the-badge)

### ⚙️ Backend Development

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![REST API](https://img.shields.io/badge/REST_API-009688?style=for-the-badge)
![JSON](https://img.shields.io/badge/JSON-000000?style=for-the-badge&logo=json&logoColor=white)

### 🤖 Artificial Intelligence & Agentic AI

![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)
![Agentic AI](https://img.shields.io/badge/Agentic_AI-8B5CF6?style=for-the-badge)
![Multi Agent](https://img.shields.io/badge/Multi_Agent_Systems-2563EB?style=for-the-badge)
![Generative AI](https://img.shields.io/badge/Generative_AI-9333EA?style=for-the-badge)
![LLM](https://img.shields.io/badge/LLM_Reasoning-0D9488?style=for-the-badge)

### 👁️ Computer Vision & Object Detection

![YOLO](https://img.shields.io/badge/YOLO-00FFFF?style=for-the-badge&logo=ultralytics&logoColor=black)
![Computer Vision](https://img.shields.io/badge/Computer_Vision-5C3EE8?style=for-the-badge)
![Object Detection](https://img.shields.io/badge/Object_Detection-16A34A?style=for-the-badge)
![PPE Detection](https://img.shields.io/badge/PPE_Detection-EAB308?style=for-the-badge)

### 📊 Data Processing & Analytics

![Risk Analytics](https://img.shields.io/badge/Risk_Analytics-2563EB?style=for-the-badge)
![Compliance](https://img.shields.io/badge/Compliance_Analysis-0D9488?style=for-the-badge)
![Reporting](https://img.shields.io/badge/Automated_Reporting-7C3AED?style=for-the-badge)

### 🚀 Deployment & Version Control

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)

---

## 📄 Inspection Report

The inspection report provides a consolidated view of the results generated by the selected AI agents.

### Report Sections

- Inspection overview.
- Safety assessment summary.
- PPE compliance findings.
- Hazard identification.
- Risk assessment.
- Compliance review.
- Insurance review.
- Original and annotated image evidence.
- Corrective actions and recommendations.

### Reporting Capabilities

- Grouped unique violations.
- Occurrence counts.
- Severity and confidence information.
- Related compliance requirements.
- Image-level evidence.
- Print-friendly report layout.
- Multi-page report output.

---

## 📁 Project Structure

```text
Agentic-AI-for-Safety-Monitoring-with-Construction-Risk-Analytics/
│
├── backend/
│   └── Python backend, detection and agent workflows
│
├── frontend/
│   └── React and Vite application
│
├── .gitignore
└── README.md
```

---

## 🔌 API Integration

The frontend communicates with the backend through API endpoints for inspection execution and report retrieval.

| API functionality | Purpose |
|---|---|
| Agent Execution | Execute selected AI agents. |
| Execution Report | Retrieve consolidated inspection reports. |
| Execution Details | Retrieve inspection execution information. |
| Inspection Images | Retrieve original and processed image evidence. |

### Inspection Image Endpoint

```text
GET /api/agent-studio/executions/{executionId}/images/{index}/{type}
```

Image types include original, annotated and PPE detection images, depending on the available execution results.

---

## 💻 Installation

### Prerequisites

- Python
- Node.js and npm
- Git
- Required AI model files and backend dependencies
- Environment variables required by the backend services

### 1. Clone the Repository

```bash
git clone https://github.com/AvneeshChaurasia/Agentic-AI-for-Safety-Monitoring-with-Construction-Risk-Analytics.git
```

```bash
cd Agentic-AI-for-Safety-Monitoring-with-Construction-Risk-Analytics
```

### 2. Set Up the Backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Linux:

```bash
source venv/bin/activate
```

Install the backend dependencies according to the backend requirements file.

Configure the required environment variables and model paths before starting the backend.

### 3. Set Up the Frontend

Open another terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```

### 4. Configure the Backend URL

Create a `.env` file inside the frontend directory:

```env
VITE_API_BASE_URL=http://127.0.0.1:8001
```

Update the URL if the backend is running on a different port.

### 5. Run the Application

Open the local URL displayed by Vite after starting the frontend and ensure the backend is running.

---

## 🌍 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Python API service |
| Version Control | GitHub |

### Live Application

[![Open ConstructSafe AI](https://img.shields.io/badge/Open_ConstructSafe_AI-2563EB?style=for-the-badge&logo=vercel&logoColor=white)](https://agentic-ai-for-safety-monitoring-wi.vercel.app)

---

## 🔮 Future Scope

- Live CCTV and video stream integration.
- Real-time safety notifications.
- Worker tracking across multiple camera feeds.
- IoT sensor integration.
- Predictive construction risk analytics.
- Dynamic insurance risk scoring.
- Automated corrective action tracking.
- Multi-site safety monitoring.
- Expanded regulatory knowledge integration.
- Historical violation trend analysis.
- Mobile inspection application.

---

## ⚠️ Disclaimer

ConstructSafe AI is an AI-assisted construction safety and risk analytics platform.

Its findings and recommendations are intended to support safety professionals and should be reviewed by qualified personnel. AI-generated detections and compliance assessments are not a substitute for professional site inspections or authoritative regulatory and insurance decisions.

---

## 👨‍💻 Author

**Avneesh Chaurasia**

AI/ML Engineering | Agentic AI | Computer Vision | Full-Stack Development

[![GitHub](https://img.shields.io/badge/GitHub-AvneeshChaurasia-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AvneeshChaurasia)

---

<div align="center">

### 🏗️ ConstructSafe AI

**Intelligent Monitoring • Proactive Safety • Risk Analytics • Agentic Intelligence**

⭐ If you find this project interesting, consider giving it a star.

</div>
