import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  // AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  // CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileText,
  MessageSquare,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  Workflow,
  HardHat,
  Camera,
} from "lucide-react";

/* AGENT CONFIGURATION */
const agents = [
  {
    id: "safety",
    name: "Safety Agent",
    description:
      "Identifies PPE violations, unsafe activities and construction-site hazards from inspection findings.",
    category: "Safety Analysis",
    icon: ShieldCheck,
    color: "blue",
    features: ["PPE Detection", "Hazard Analysis", "Safety Findings"],
  },
  {
    id: "risk",
    name: "Risk Agent",
    description:
      "Evaluates construction-site hazards, determines risk severity and prioritizes critical safety concerns.",
    category: "Risk Assessment",
    icon: Activity,
    color: "rose",
    features: ["Risk Classification", "Severity Analysis", "Risk Prioritization"],
  },
  {
    id: "compliance",
    name: "Compliance Agent",
    description:
      "Evaluates inspection findings against configured safety standards and compliance requirements.",
    category: "Regulatory",
    icon: ClipboardCheck,
    color: "violet",
    features: ["Requirement Checks", "Compliance Review", "Gap Identification"],
  },
  {
    id: "insurance",
    name: "Insurance Agent",
    description:
      "Reviews project risks and recorded insurance policy information for potential concerns.",
    category: "Risk Protection",
    icon: Shield,
    color: "amber",
    features: ["Policy Review", "Risk Evaluation", "Coverage Concerns"],
  },
  {
    id: "alert",
    name: "Alert Agent",
    description:
      "Generates priority-based notifications for critical hazards and high-risk construction-site conditions.",
    category: "Safety Notifications",
    icon: Activity,
    color: "orange",
    features: ["Critical Alerts", "Priority Notifications", "Corrective Actions"],
  },
  {
    id: "reporting",
    name: "Reporting Agent",
    description:
      "Organizes selected agent findings into structured inspection reports.",
    category: "Documentation",
    icon: FileText,
    color: "emerald",
    features: ["Finding Summary", "Report Generation", "Documentation"],
  },
];

const colorNames = {
  blue: "agent-blue",
  violet: "agent-violet",
  amber: "agent-amber",
  emerald: "agent-emerald",
  rose: "agent-rose",
  orange: "agent-orange",
};

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8001";

const formatDateTime = (dateString) => {
  if (!dateString) return "—";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatAgentName = (agentId) => {
  const agent = agents.find(
    (item) => item.id.toLowerCase() === String(agentId).toLowerCase()
  );

  return agent?.name || String(agentId)
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getStatusClass = (status) => {
  const normalized = String(status || "").toLowerCase();

  if (["completed", "success", "successful"].includes(normalized)) {
    return "as-status-completed";
  }

  if (["running", "pending", "processing", "in_progress"].includes(normalized)) {
    return "as-status-running";
  }

  return "as-status-failed";
};

const formatStatus = (status) => {
  if (!status) return "Unknown";

  return String(status)
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

function SectionHeader({ eyebrow, title, description, action }) {
  return (
    <div className="as-section-header">
      <div>
        {eyebrow && <p className="as-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="as-section-description">{description}</p>}
      </div>
      {action && <div className="as-section-action">{action}</div>}
    </div>
  );
}

const AGENT_DISPLAY_NAMES = {
  safety: "Safety Agent",
  risk_assessment: "Risk Agent",
  risk: "Risk Agent",
  compliance: "Compliance Agent",
  insurance: "Insurance Agent",
  alert: "Alert Agent",
  reporting: "Reporting Agent",
};

const getAgentDisplayName = (agent) => {
  const agentName =
    typeof agent === "string"
      ? agent
      : agent?.name || agent?.agent_name || "";

  const normalizedName = agentName
    .toLowerCase()
    .replace(/\s+/g, "_");

  return (
    AGENT_DISPLAY_NAMES[normalizedName] ||
    agentName ||
    "Agent"
  );
};

export default function AgentStudioDashboard() {
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const startInspection = (agentId = null) => {
    navigate("/agent-studio/new-inspection", {
      state: agentId ? { selectedAgent: agentId } : {},
    });
  };

  const openAgentDetails = (agentId) => {
    navigate(`/agent-studio/agents/${agentId}`);
  };

  const openHistory = () => navigate("/agent-studio/history");
  const openChat = () => navigate("/agent-studio/chat");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError("");

        const token =
          localStorage.getItem("constructsafe_access_token") ||
          sessionStorage.getItem("constructsafe_access_token");

        if (!token) {
          throw new Error(
            "Authentication token not found. Please log in again."
          );
        }

        const response = await fetch(
          `${API_BASE_URL}/api/agent-studio/dashboard/overview`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.detail ||
              `Unable to load dashboard data (${response.status}).`
          );
        }

        const data = await response.json();

        console.log("FULL DASHBOARD API RESPONSE:", data);
        console.log("STATISTICS:", data.statistics);
        console.log("RECENT EXECUTIONS:", data.recent_executions);

        setDashboardData(data);

      } catch (err) {
        console.error("Agent Studio dashboard error:", err);
        setError(err.message || "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const stats = dashboardData?.statistics || {};
  const statistics = [
    {
      label: "Total Projects",
      value: stats.total_projects ?? 0,
      description: "Projects in your workspace",
      icon: ClipboardCheck,
      color: "blue",
      note: "Workspace projects",
    },
    {
      label: "Active Projects",
      value: stats.active_projects ?? 0,
      description: "Currently active projects",
      icon: Activity,
      color: "emerald",
      note: "Active projects",
    },
    {
      label: "Total Inspections",
      value: stats.total_inspections ?? stats.total_executions ?? 0,
      description: "Inspection workflows executed",
      icon: Camera,
      color: "violet",
      note: "Inspection activity",
    },
    {
      label: "Total Working Agents",
      value: agents.length,
      description: "Distinct agents used in workflows",
      icon: Bot,
      color: "amber",
      note: "Agents in use",
    },
  ];

  const recentExecutions = dashboardData?.recent_executions || [];

  return (
    <div className="agent-dashboard">

      <style>{`
        .agent-dashboard {
          --as-bg: #0b1423;
          --as-card: #111e30;
          --as-card-hover: #16253a;
          --as-border: #24344a;
          --as-muted: #91a0b5;
          --as-blue: #438bfa;
          --as-white: #f4f7fc;
          width: 100%;
          max-width: 1600px;
          margin: 0 auto;
          padding: 4px 0 30px;
          color: var(--as-white);
          font-family: inherit;
          box-sizing: border-box;
        }

        .agent-dashboard *,
        .agent-dashboard *::before,
        .agent-dashboard *::after {
          box-sizing: border-box;
        }

        .agent-dashboard button {
          font-family: inherit;
          cursor: pointer;
        }

        .as-page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 28px;
        }

        .as-brand-line {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #70aaff;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.8px;
          text-transform: uppercase;
          margin-bottom: 10px;
        }

        .as-page-header h1 {
          margin: 0;
          font-size: clamp(25px, 3vw, 32px);
          line-height: 1.2;
          letter-spacing: -1px;
          font-weight: 750;
          color: #f7f9ff;
        }

        .as-page-header p {
          margin: 10px 0 0;
          max-width: 650px;
          color: var(--as-muted);
          font-size: 13px;
          line-height: 1.8;
        }

        .as-header-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .as-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border-radius: 10px;
          padding: 11px 16px;
          font-size: 12px;
          font-weight: 700;
          transition: .2s ease;
          white-space: nowrap;
        }

        .as-btn-secondary {
          color: #d1dbea;
          background: #152338;
          border: 1px solid #30425b;
        }

        .as-btn-secondary:hover {
          background: #20334e;
          border-color: #58708e;
        }

        .as-btn-primary {
          color: white;
          background: #2869d8;
          border: 1px solid #347be9;
          box-shadow: 0 7px 20px rgba(24, 91, 204, .2);
        }

        .as-btn-primary:hover {
          background: #397fe9;
          transform: translateY(-1px);
          box-shadow: 0 9px 24px rgba(24, 91, 204, .3);
        }

        /* HERO */

        .as-hero {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 30px;
          min-height: 270px;
          padding: 34px 40px;
          margin-bottom: 35px;
          border: 1px solid rgba(86, 147, 255, .23);
          border-radius: 18px;
          background:
            radial-gradient(ellipse at 90% 20%, rgba(69, 112, 224, .22), transparent 38%),
            linear-gradient(115deg, #142e51 0%, #17294a 55%, #202346 100%);
        }

        .as-hero::before {
          content: "";
          position: absolute;
          z-index: -1;
          width: 300px;
          height: 300px;
          right: 16%;
          bottom: -230px;
          border-radius: 50%;
          background: rgba(74, 117, 239, .14);
          filter: blur(45px);
        }

        .as-hero-content {
          max-width: 760px;
        }

        .as-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 12px;
          margin-bottom: 18px;
          border: 1px solid rgba(145, 181, 255, .24);
          border-radius: 30px;
          background: rgba(96, 145, 232, .12);
          color: #c3d9ff;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .as-live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #34d399;
          box-shadow: 0 0 10px rgba(52, 211, 153, .6);
        }

        .as-hero h2 {
          max-width: 650px;
          margin: 0;
          color: white;
          font-size: clamp(23px, 3vw, 32px);
          line-height: 1.3;
          letter-spacing: -.8px;
          font-weight: 750;
        }

        .as-hero-description {
          max-width: 620px;
          margin: 13px 0 0;
          color: #b9c9e1;
          font-size: 13px;
          line-height: 1.9;
        }

        .as-hero-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 23px;
        }

        .as-hero-light-btn {
          color: #1b4f9c;
          background: #f7faff;
          border: 1px solid white;
        }

        .as-hero-light-btn:hover {
          background: #dceaff;
          transform: translateY(-1px);
        }

        .as-hero-outline-btn {
          color: white;
          background: rgba(255,255,255,.06);
          border: 1px solid rgba(255,255,255,.22);
        }

        .as-hero-outline-btn:hover {
          background: rgba(255,255,255,.13);
        }

        .as-hero-visual {
          position: relative;
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          width: 190px;
          height: 190px;
          margin-right: 25px;
        }

        .as-orbit {
          position: absolute;
          border: 1px solid rgba(163, 194, 255, .22);
          border-radius: 50%;
        }

        .as-orbit-one { width: 180px; height: 180px; }
        .as-orbit-two { width: 135px; height: 135px; }
        .as-orbit-three {
          width: 90px;
          height: 90px;
          border-radius: 24px;
          background: rgba(80, 140, 255, .1);
        }

        .as-hero-bot {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 66px;
          height: 66px;
          border-radius: 19px;
          color: #b9d5ff;
          background: rgba(75, 135, 244, .2);
          box-shadow: 0 0 35px rgba(72, 126, 255, .2);
        }

        .as-orbit-dot {
          position: absolute;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #4e9aff;
          box-shadow: 0 0 12px currentColor;
        }

        .as-dot-one { top: 22px; right: 40px; color: #34d399; background: #34d399; }
        .as-dot-two { bottom: 25px; left: 30px; }
        .as-dot-three { right: 6px; bottom: 65px; color: #a78bfa; background: #a78bfa; }

        /* SECTIONS */

        .as-section {
          margin-bottom: 35px;
        }

        .as-section-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 18px;
        }

        .as-eyebrow {
          margin: 0 0 7px;
          color: #6e9fe9;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.8px;
          text-transform: uppercase;
        }

        .as-section-header h2 {
          margin: 0;
          color: #f1f5fc;
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -.3px;
        }

        .as-section-description {
          margin: 7px 0 0;
          color: #8595ab;
          font-size: 12px;
          line-height: 1.6;
        }

        .as-sample-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 11px;
          border: 1px solid rgba(245, 158, 11, .2);
          border-radius: 8px;
          background: rgba(245, 158, 11, .06);
          color: #fbbf24;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .8px;
          white-space: nowrap;
        }

        .as-sample-badge span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #fbbf24;
        }

        /* STATISTICS */

        .as-stat-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
        }

        .as-stat-card {
          min-width: 0;
          padding: 20px;
          border: 1px solid var(--as-border);
          border-radius: 14px;
          background: var(--as-card);
          transition: .2s ease;
        }

        .as-stat-card:hover {
          transform: translateY(-3px);
          border-color: #3a506e;
          background: #142238;
          box-shadow: 0 12px 25px rgba(0,0,0,.13);
        }

        .as-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .as-stat-label {
          color: #a5b2c4;
          font-size: 12px;
          font-weight: 600;
        }

        .as-stat-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 39px;
          height: 39px;
          flex-shrink: 0;
          border-radius: 11px;
        }

        .agent-blue { --agent-color: #60a5fa; --agent-bg: rgba(59,130,246,.12); --agent-border: rgba(59,130,246,.23); }
        .agent-rose { --agent-color: #fb7185; --agent-bg: rgba(244,63,94,.12); --agent-border: rgba(244,63,94,.23); }
        .agent-violet { --agent-color: #a78bfa; --agent-bg: rgba(139,92,246,.12); --agent-border: rgba(139,92,246,.23); }
        .agent-amber { --agent-color: #fbbf24; --agent-bg: rgba(245,158,11,.12); --agent-border: rgba(245,158,11,.23); }
        .agent-orange { --agent-color: #fb923c; --agent-bg: rgba(249,115,22,.12); --agent-border: rgba(249,115,22,.23); }
        .agent-emerald { --agent-color: #34d399; --agent-bg: rgba(16,185,129,.12); --agent-border: rgba(16,185,129,.23); }
        
        .as-stat-icon,
        .as-agent-icon {
          color: var(--agent-color);
          background: var(--agent-bg);
        }

        .as-stat-bottom {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 8px;
          margin-top: 19px;
        }

        .as-stat-value {
          color: white;
          font-size: 31px;
          font-weight: 800;
          line-height: 1;
          letter-spacing: -1px;
        }

        .as-stat-note {
          color: var(--agent-color);
          font-size: 9px;
          font-weight: 700;
          text-align: right;
        }

        .as-stat-description {
          margin: 10px 0 0;
          color: #77889e;
          font-size: 11px;
        }

        /* AGENT CARDS */

        .as-agent-grid {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: 280px;
          grid-template-columns: none;
          gap: 18px;

          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;

          padding: 4px 4px 16px;
          scroll-behavior: smooth;
          scroll-snap-type: x proximity;
          -webkit-overflow-scrolling: touch;
        }

        /* Each agent card */
        .as-agent-grid > * {
          min-width: 0;
          scroll-snap-align: start;
        }

        /* Horizontal scrollbar */
        .as-agent-grid::-webkit-scrollbar {
          height: 8px;
        }

        .as-agent-grid::-webkit-scrollbar-track {
          background: rgba(148, 163, 184, 0.12);
          border-radius: 10px;
        }

        .as-agent-grid::-webkit-scrollbar-thumb {
          background: rgba(148, 163, 184, 0.45);
          border-radius: 10px;
        }

        .as-agent-grid::-webkit-scrollbar-thumb:hover {
          background: rgba(148, 163, 184, 0.7);
        }

        .as-agent-card {
          position: relative;
          display: flex;
          flex-direction: column;
          min-width: 0;
          overflow: hidden;
          border: 1px solid var(--as-border);
          border-radius: 15px;
          background: var(--as-card);
          transition: .23s ease;
        }

        .as-agent-card::before {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 100px;
          background: linear-gradient(140deg, var(--agent-bg), transparent 80%);
          pointer-events: none;
        }

        .as-agent-card:hover {
          transform: translateY(-4px);
          border-color: var(--agent-border);
          box-shadow: 0 14px 30px rgba(0,0,0,.18);
        }

        .as-agent-body {
          position: relative;
          display: flex;
          flex: 1;
          flex-direction: column;
          padding: 19px;
        }

        .as-agent-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .as-agent-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 47px;
          height: 47px;
          border-radius: 13px;
        }

        .as-available {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 8px;
          border: 1px solid rgba(16,185,129,.2);
          border-radius: 20px;
          color: #4adea7;
          background: rgba(16,185,129,.07);
          font-size: 9px;
          font-weight: 700;
        }

        .as-available span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #34d399;
        }

        .as-agent-category {
          margin: 19px 0 7px;
          color: var(--agent-color);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.4px;
          text-transform: uppercase;
        }

        .as-agent-card h3 {
          margin: 0;
          color: white;
          font-size: 16px;
          font-weight: 750;
        }

        .as-agent-description {
          min-height: 78px;
          margin: 9px 0 15px;
          color: #94a3b8;
          font-size: 11px;
          line-height: 1.8;
        }

        .as-feature-list {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: auto;
        }

        .as-feature {
          padding: 5px 7px;
          border: 1px solid var(--agent-border);
          border-radius: 5px;
          color: var(--agent-color);
          background: var(--agent-bg);
          font-size: 9px;
          font-weight: 600;
        }

        .as-agent-actions {
          position: relative;
          display: flex;
          gap: 8px;
          padding: 13px;
          border-top: 1px solid #26364a;
        }

        .as-agent-actions button {
          display: inline-flex;
          flex: 1;
          align-items: center;
          justify-content: center;
          gap: 5px;
          min-width: 0;
          padding: 10px 6px;
          border-radius: 8px;
          font-size: 10px;
          font-weight: 700;
          transition: .2s ease;
        }

        .as-view-btn {
          color: #c0ccdc;
          background: #17263a;
          border: 1px solid #34445a;
        }

        .as-view-btn:hover {
          background: #24374f;
          border-color: #62758e;
        }

        .as-use-btn {
          color: white;
          background: #2869d8;
          border: 1px solid #3678e8;
        }

        .as-use-btn:hover {
          background: #4285f1;
        }

        .as-text-link {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 0;
          border: 0;
          color: #6ca7ff;
          background: transparent;
          font-size: 11px;
          font-weight: 700;
          transition: .2s ease;
        }

        .as-text-link:hover {
          color: #a6cbff;
        }

        /* EXECUTION TABLE */

        .as-execution-panel {
          overflow: hidden;
          margin-bottom: 35px;
          border: 1px solid var(--as-border);
          border-radius: 15px;
          background: var(--as-card);
        }

        .as-execution-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          padding: 19px 22px;
          border-bottom: 1px solid var(--as-border);
        }

        .as-execution-title {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .as-execution-title svg {
          color: #70aaff;
        }

        .as-execution-title h2 {
          margin: 0;
          color: #f1f5fc;
          font-size: 16px;
          font-weight: 750;
        }

        .as-execution-subtitle {
          margin: 6px 0 0;
          color: #8190a5;
          font-size: 11px;
        }

        .as-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .as-table {
          width: 100%;
          min-width: 760px;
          border-collapse: collapse;
          text-align: left;
        }

        .as-table thead {
          background: #0d192a;
        }

        .as-table th {
          padding: 14px 20px;
          color: #8392a7;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .as-table td {
          padding: 15px 20px;
          border-top: 1px solid rgba(43,59,80,.65);
          color: #c5cfdd;
          font-size: 11px;
        }

        .as-table tbody tr {
          transition: background .2s ease;
        }

        .as-table tbody tr:hover {
          background: rgba(59, 130, 246, .045);
        }

        .as-execution-id {
          color: #70aaff !important;
          font-weight: 750 !important;
          white-space: nowrap;
        }

        .as-project-name {
          color: #e0e7f1 !important;
          font-weight: 600 !important;
        }

        .as-agent-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }

        .as-agent-tag {
          padding: 5px 7px;
          border: 1px solid #35455a;
          border-radius: 5px;
          color: #c1ccdb;
          background: #1b2a3e;
          font-size: 9px;
        }

        .as-date {
          color: #8b9bb0 !important;
          white-space: nowrap;
        }

        .as-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 9px;
          border-radius: 20px;
          font-size: 9px;
          font-weight: 700;
          white-space: nowrap;
        }

        .as-status::before {
          content: "";
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
        }

        .as-status-completed {
          color: #4adea7;
          background: rgba(16,185,129,.1);
        }

        .as-status-failed {
          color: #fb8585;
          background: rgba(239,68,68,.1);
        }

        .as-table-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 31px;
          height: 31px;
          border: 0;
          border-radius: 7px;
          color: #93a3b8;
          background: transparent;
          transition: .2s ease;
        }

        .as-table-action:hover {
          color: white;
          background: #2b405c;
        }

        .as-table-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 12px 20px;
          border-top: 1px solid var(--as-border);
        }

        .as-table-footer p {
          margin: 0;
          color: #728198;
          font-size: 10px;
        }

        /* WORKSPACE TOOLS */

        .as-tools-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        .as-tool-card {
          display: flex;
          align-items: center;
          gap: 16px;
          min-width: 0;
          padding: 21px;
          border: 1px solid var(--as-border);
          border-radius: 14px;
          color: inherit;
          background: var(--as-card);
          text-align: left;
          transition: .22s ease;
        }

        .as-tool-card:hover {
          transform: translateY(-2px);
          background: var(--as-card-hover);
        }

        .as-tool-workflow:hover { border-color: rgba(167,139,250,.5); }
        .as-tool-chat:hover { border-color: rgba(96,165,250,.5); }

        .as-tool-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 49px;
          height: 49px;
          flex-shrink: 0;
          border-radius: 12px;
        }

        .as-tool-workflow .as-tool-icon {
          color: #b69aff;
          background: rgba(139,92,246,.13);
        }

        .as-tool-chat .as-tool-icon {
          color: #79b5ff;
          background: rgba(59,130,246,.13);
        }

        .as-tool-content {
          flex: 1;
          min-width: 0;
        }

        .as-tool-content h3 {
          margin: 0;
          color: #f1f5fc;
          font-size: 13px;
          font-weight: 750;
        }

        .as-tool-content p {
          margin: 6px 0 0;
          color: #8797ad;
          font-size: 11px;
          line-height: 1.7;
        }

        .as-tool-arrow {
          flex-shrink: 0;
          color: #8493a9;
          transition: .2s ease;
        }

        .as-tool-card:hover .as-tool-arrow {
          transform: translate(3px, -3px);
          color: #a8caff;
        }

        /* FOOTER */

        .as-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 35px;
          padding-top: 18px;
          border-top: 1px solid #26364a;
          color: #718198;
          font-size: 10px;
        }

        .as-footer-right {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }

        /* RESPONSIVE */

        @media (max-width: 1200px) {
          .as-stat-grid,
          .as-agent-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .as-hero-visual {
            margin-right: 0;
          }
        }

        @media (max-width: 850px) {
          .as-page-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .as-hero {
            padding: 27px;
          }

          .as-hero-visual {
            display: none;
          }
        }

        @media (max-width: 600px) {
          .agent-dashboard {
            padding-top: 0;
          }

          .as-header-actions {
            width: 100%;
          }

          .as-header-actions .as-btn {
            flex: 1;
            padding: 11px 9px;
            font-size: 10px;
          }

          .as-hero {
            min-height: auto;
            padding: 23px 19px;
            border-radius: 13px;
          }

          .as-hero h2 {
            font-size: 23px;
          }

          .as-hero-description {
            font-size: 12px;
          }

          .as-hero-actions {
            flex-direction: column;
          }

          .as-hero-actions .as-btn {
            width: 100%;
          }

          .as-stat-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .as-stat-card {
            padding: 14px;
          }

          .as-stat-label {
            font-size: 10px;
          }

          .as-stat-icon {
            width: 33px;
            height: 33px;
          }

          .as-stat-value {
            font-size: 26px;
          }

          .as-stat-note {
            display: none;
          }

          .as-agent-grid {
            grid-template-columns: 1fr;
          }

          .as-agent-description {
            min-height: auto;
          }

          .as-section-header {
            align-items: flex-start;
          }

          .as-section-action {
            align-self: center;
          }

          .as-sample-badge {
            font-size: 8px;
          }

          .as-execution-heading {
            padding: 16px;
          }

          .as-tools-grid {
            grid-template-columns: 1fr;
          }

          .as-tool-card {
            padding: 16px;
          }

          .as-footer {
            align-items: flex-start;
            flex-direction: column;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .agent-dashboard *,
          .agent-dashboard *::before,
          .agent-dashboard *::after {
            transition-duration: .01ms !important;
            animation-duration: .01ms !important;
          }
        }
      `}</style>

      {/* PAGE HEADER */}

      <header className="as-page-header">
        <div>
          <div className="as-brand-line">
            <Sparkles size={14} />
            Construction Safety Intelligence
          </div>

          <h1>AI Agent Studio</h1>

          <p>
            Manage specialized AI agents, run site inspections and monitor
            your safety workflows from one workspace.
          </p>
        </div>

        <div className="as-header-actions">
          <button
            type="button"
            onClick={() => startInspection()}
            className="as-btn as-btn-primary"
          >
            <Plus size={17} />
            New Inspection
          </button>
        </div>
      </header>

      {/* HERO */}

      <section className="as-hero">
        <div className="as-hero-content">
          <div className="as-hero-badge">
            <span className="as-live-dot" />
            Intelligent Agent Workspace
          </div>

          <h2>
            Turn site inspections into actionable safety intelligence.
          </h2>

          <p className="as-hero-description">
            Upload construction-site images, select the agents you need and
            review their findings through a coordinated inspection workflow.
          </p>

          <div className="as-hero-actions">
            <button
              type="button"
              onClick={() => startInspection()}
              className="as-btn as-hero-light-btn"
            >
              <Camera size={17} />
              Upload & Inspect
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              onClick={openHistory}
              className="as-btn as-hero-outline-btn"
            >
              <Clock3 size={16} />
              Execution History
            </button>
          </div>
        </div>

        <div className="as-hero-visual" aria-hidden="true">
          <div className="as-orbit as-orbit-one" />
          <div className="as-orbit as-orbit-two" />
          <div className="as-orbit as-orbit-three" />

          <div className="as-hero-bot">
            <Bot size={39} strokeWidth={1.5} />
          </div>

          <span className="as-orbit-dot as-dot-one" />
          <span className="as-orbit-dot as-dot-two" />
          <span className="as-orbit-dot as-dot-three" />
        </div>
      </section>

      {/* EXECUTION OVERVIEW */}

      <section className="as-section">
        <SectionHeader
          eyebrow="Workspace Performance"
          title="Execution Overview"
          description="A summary of activity across your inspection workflows."
        />

        <div className="as-stat-grid">
          {statistics.map((stat) => {
            const Icon = stat.icon;

            return (
              <article className="as-stat-card" key={stat.label}>
                <div className="as-stat-top">
                  <span className="as-stat-label">{stat.label}</span>

                  <div className={`as-stat-icon ${colorNames[stat.color]}`}>
                    <Icon size={19} />
                  </div>
                </div>

                <div className="as-stat-bottom">
                  <span className="as-stat-value">{stat.value}</span>
                  <span className={`as-stat-note ${colorNames[stat.color]}`}>
                    {stat.note}
                  </span>
                </div>

                <p className="as-stat-description">{stat.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* AVAILABLE AGENTS */}

      <section className="as-section" id="available-agents">
        <SectionHeader
          eyebrow="Agent Library"
          title="Available AI Agents"
          description="Choose a specialized agent based on the task you want to perform."
          action={
            <button
              type="button"
              onClick={() => startInspection()}
              className="as-text-link"
            >
              Configure & Run
              <ArrowRight size={15} />
            </button>
          }
        />

        <div className="as-agent-grid">
          {agents.map((agent) => {
            const Icon = agent.icon;

            return (
              <article
                key={agent.id}
                className={`as-agent-card ${colorNames[agent.color]}`}
              >
                <div className="as-agent-body">
                  <div className="as-agent-top">
                    <div className="as-agent-icon">
                      <Icon size={23} />
                    </div>

                    <span className="as-available">
                      <span />
                      Available
                    </span>
                  </div>

                  <p className="as-agent-category">{agent.category}</p>

                  <h3>{agent.name}</h3>

                  <p className="as-agent-description">
                    {agent.description}
                  </p>

                  <div className="as-feature-list">
                    {agent.features.map((feature) => (
                      <span className="as-feature" key={feature}>
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="as-agent-actions">
                  <button
                    type="button"
                    className="as-view-btn"
                    onClick={() => openAgentDetails(agent.id)}
                  >
                    View Details
                  </button>

                  <button
                    type="button"
                    className="as-use-btn"
                    onClick={() => startInspection(agent.id)}
                  >
                    Use Agent
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* RECENT EXECUTIONS */}
      <section className="as-execution-panel">
        <div className="as-execution-heading">
          <div>
            <div className="as-execution-title">
              <Clock3 size={18} />
              <h2>Recent Executions</h2>
            </div>

            <p className="as-execution-subtitle">
              Review the latest inspection workflow activity.
            </p>
          </div>

          <button
            type="button"
            onClick={openHistory}
            className="as-btn as-btn-secondary"
          >
            View Execution History
            <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="as-table-wrap">
          <table className="as-table">
            <thead>
              <tr>
                <th>Execution ID</th>
                <th>Project / Site</th>
                <th>Agents Used</th>
                <th>Date & Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {recentExecutions.length > 0 ? (
                recentExecutions.map((execution) => {
                  const agents = Array.isArray(execution.selected_agents)
                    ? execution.selected_agents
                    : [];

                  const formattedDate = execution.created_at
                    ? new Date(execution.created_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : "N/A";

                  const status = execution.status || "Unknown";

                  return (
                    <tr key={execution.id}>
                      <td className="as-execution-id">
                        {execution.id}
                      </td>

                      <td className="as-project-name">
                        {execution.project_name || "Project not linked"}
                      </td>

                      <td>
                        <div className="as-agent-tags">
                          {Array.isArray(execution.selected_agents) &&
                          execution.selected_agents.length > 0 ? (
                            execution.selected_agents.map((agent, index) => (
                              <span
                                className="as-agent-tag"
                                key={`${execution.id}-${index}`}
                              >
                                {getAgentDisplayName(agent)}
                              </span>
                            ))
                          ) : (
                            <span>Not specified</span>
                          )}
                        </div>
                      </td>

                      <td className="as-date">
                        {formattedDate}
                      </td>

                      <td>
                        <span
                          className={`as-status ${
                            status.toLowerCase() === "completed"
                              ? "as-status-completed"
                              : status.toLowerCase() === "failed"
                              ? "as-status-failed"
                              : "as-status-running"
                          }`}
                        >
                          {status}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          onClick={openHistory}
                          className="as-table-action"
                          title="View execution history"
                          aria-label={`View ${execution.id}`}
                        >
                          <ArrowUpRight size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="6" className="as-empty-state">
                    No executions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="as-table-footer">
          <p>Showing the latest {recentExecutions.length} executions</p>

          <button
            type="button"
            onClick={openHistory}
            className="as-text-link"
          >
            Open history
            <ArrowRight size={13} />
          </button>
        </div>
      </section>

      {/* WORKSPACE TOOLS */} 
      <section className="as-section">
        <SectionHeader
          eyebrow="Quick Access"
          title="Workspace Tools"
          description="Continue working with your inspection and agent workflows."
        />

        <div className="as-tools-grid">
          <button
            type="button"
            onClick={openHistory}
            className="as-tool-card as-tool-workflow"
          >
            <div className="as-tool-icon">
              <Workflow size={23} />
            </div>

            <div className="as-tool-content">
              <h3>Execution History</h3>
              <p>
                View past agent executions, monitor their status, and review execution details and results.
              </p>
            </div>

            <ArrowUpRight className="as-tool-arrow" size={19} />
          </button>

          <button
            type="button"
            onClick={openChat}
            className="as-tool-card as-tool-chat"
          >
            <div className="as-tool-icon">
              <MessageSquare size={23} />
            </div>

            <div className="as-tool-content">
              <h3>Agent Chat</h3>
              <p>
                Discuss inspection findings and interact with your AI workspace.
              </p>
            </div>

            <ArrowUpRight className="as-tool-arrow" size={19} />
          </button>
        </div>
      </section>

      {/* FOOTER */}

      <footer className="as-footer">
        <p>ConstructSafe AI · Agent Studio</p>

        <span className="as-footer-right">
          <HardHat size={13} />
          Construction Safety Intelligence Workspace
        </span>
      </footer>
    </div>
  );
}
