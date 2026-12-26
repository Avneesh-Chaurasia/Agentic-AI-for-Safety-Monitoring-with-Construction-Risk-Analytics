<div align="center">
    
# 🏗️ ConstructSafe AI

### Agentic AI for Safety Monitoring with Construction Risk Analytics

An intelligent construction safety platform combining Computer Vision,
Agentic AI, PPE Detection and automated risk assessment.

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![YOLO](https://img.shields.io/badge/YOLO-00FFFF?style=for-the-badge&logo=ultralytics&logoColor=black)
![Agentic AI](https://img.shields.io/badge/Agentic_AI-8B5CF6?style=for-the-badge)
![Computer Vision](https://img.shields.io/badge/Computer_Vision-2563EB?style=for-the-badge)

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-2563EB?style=for-the-badge)](https://agentic-ai-for-safety-monitoring-wi.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub_Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AvneeshChaurasia/Agentic-AI-for-Safety-Monitoring-with-Construction-Risk-Analytics)

</div>

---

## 🌐 Project Overview

ConstructSafe AI transforms construction site images into
structured safety insights using object detection and
specialized AI agents.

The platform identifies PPE violations, analyzes potential
hazards, assesses risk severity, reviews compliance and
generates consolidated inspection reports with corrective
recommendations.

---

## ✨ Key Features

- **AI-Powered PPE Detection** — Identify missing safety equipment.
- **Multi-Agent AI System** — Specialized agents for inspection tasks.
- **Risk Assessment** — Evaluate hazards and their severity.
- **Compliance Review** — Review violations against safety requirements.
- **Insurance Review** — Analyze safety findings from a risk exposure perspective.
- **Inspection Reports** — Consolidated findings with image evidence.
- **Duplicate Violation Grouping** — Group repeated findings with occurrence counts.
- **Printable Reports** — Structured inspection report output.

---

## 🤖 AI Agent Studio

ConstructSafe AI uses four specialized agents to analyze
construction site inspection evidence.

| AI Agent | Responsibility |
|---|---|
| 🦺 Safety Assessment | Identifies hazards and PPE violations. |
| 📊 Risk Assessment | Evaluates risk severity and potential consequences. |
| 📋 Compliance Review | Reviews safety requirements and corrective actions. |
| 🛡️ Insurance Review | Evaluates insurance-related risk exposure. |

---

## 👁️ PPE Detection

The computer vision pipeline analyzes construction site images
for the following PPE categories.

![Helmet](https://img.shields.io/badge/Helmet-EAB308?style=for-the-badge)
![Safety Vest](https://img.shields.io/badge/Safety_Vest-F97316?style=for-the-badge)
![Mask](https://img.shields.io/badge/Mask-0EA5E9?style=for-the-badge)
![Goggles](https://img.shields.io/badge/Goggles-6366F1?style=for-the-badge)
![Gloves](https://img.shields.io/badge/Gloves-10B981?style=for-the-badge)
![Safety Boots](https://img.shields.io/badge/Safety_Boots-64748B?style=for-the-badge)

Detection results include annotated images, bounding boxes,
violation counts and available confidence information.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    A[Construction Site Images] --> B[Computer Vision - YOLO]
    B --> C[PPE Detection and Visual Evidence]
    C --> D[Agent Studio]

    D --> E[Safety Agent]
    D --> F[Risk Agent]
    D --> G[Compliance Agent]
    D --> H[Insurance Agent]

    E --> I[Consolidated Inspection Report]
    F --> I
    G --> I
    H --> I

    I --> J[Dashboard and Printable Report]
```

---

## Project Screenshots

<p align="center">
  <img src="./Images/admin_dashboard.png" width="48%" />
  <img src="./Images/project&site.png" width="48%" />
</p>

<p align="center">
  <img src="./Images/safety-check.png" width="48%" />
  <img src="./Images/AIChat.png" width="48%" />
</p>

<p align="center">
  <img src="./Images/agent_dashboard.png" width="48%" />
  <img src="./Images/NewInspection.png" width="48%" />
</p>

<h3 align="center">Inspection Results</h3>

<table>
  <tr>
    <th align="center">Original Image</th>
    <th align="center">YOLO Inspection Image</th>
    <th align="center">PPE Inspection Image</th>
  </tr>
  <tr>
    <td align="center">
      <img src="./Images/result1.jpeg" width="100%" />
    </td>
    <td align="center">
      <img src="./Images/result2.jpg" width="100%" />
    </td>
    <td align="center">
      <img src="./Images/result3.jpg" width="100%" />
    </td>
  </tr>
</table>

## 🛠️ Technology Stack

### Frontend

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Lucide](https://img.shields.io/badge/Lucide_Icons-F56565?style=for-the-badge)

### Backend & API

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![REST API](https://img.shields.io/badge/REST_API-009688?style=for-the-badge)
![JSON](https://img.shields.io/badge/JSON-000000?style=for-the-badge)

### AI & Computer Vision

![YOLO](https://img.shields.io/badge/YOLO-00FFFF?style=for-the-badge&logo=ultralytics&logoColor=black)
![Agentic AI](https://img.shields.io/badge/Agentic_AI-8B5CF6?style=for-the-badge)
![Multi Agent](https://img.shields.io/badge/Multi_Agent_System-2563EB?style=for-the-badge)
![Generative AI](https://img.shields.io/badge/Generative_AI-9333EA?style=for-the-badge)
![Computer Vision](https://img.shields.io/badge/Computer_Vision-5C3EE8?style=for-the-badge)

### Deployment & Version Control

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)

---

## 🔄 Project Workflow

1. Upload construction site images.
2. Detect PPE violations using computer vision.
3. Generate annotated images and detection findings.
4. Select and execute specialized AI agents.
5. Analyze safety, risk, compliance and insurance findings.
6. Consolidate repeated violations.
7. Generate a structured inspection report.

---

## 🚀 Future Scope

- Real-time CCTV and video stream monitoring.
- Automated safety alerts and notifications.
- Multi-site monitoring and historical risk analytics.
- IoT sensor integration.

---

## ⚠️ Disclaimer

ConstructSafe AI is designed to assist safety professionals.
AI-generated detections and compliance recommendations
should be reviewed by qualified personnel.

---

## 👨‍💻 Author

**Avneesh Chaurasia**

AI/ML Engineering | Agentic AI | Computer Vision | Full-Stack Development

[![GitHub](https://img.shields.io/badge/GitHub-AvneeshChaurasia-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/AvneeshChaurasia)

---

<div align="center">

### 🏗️ ConstructSafe AI

**Intelligent Monitoring • Proactive Safety • Agentic Intelligence**

⭐ If you find this project interesting, consider giving it a star.

</div>
