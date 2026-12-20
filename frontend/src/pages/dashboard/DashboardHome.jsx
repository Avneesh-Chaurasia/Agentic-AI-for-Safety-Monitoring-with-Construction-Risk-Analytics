import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock3,
  HardHat,
  Plus,
  ShieldCheck,
  TrendingUp,
  Upload,
} from "lucide-react";

import "../../styles/dashboard-home.css";

import {
  API_BASE_URL,
  apiRequest,
  getInspectionHistory,
} from "../../services/aiApi.js";

import { getProjects } from "../../services/projectsApi.js";

/* -------------------------------------------------------
   DASHBOARD CONFIGURATION
------------------------------------------------------- */

const statConfig = [
  {
    label: "Active Projects",
    value: "—",
    change: "Loading projects...",
    positive: true,
    icon: HardHat,
  },
  {
    label: "Inspections",
    value: "—",
    change: "Loading inspections...",
    positive: true,
    icon: ShieldCheck,
  },
  {
    label: "Open Safety Risks",
    value: "—",
    change: "Loading site risks...",
    positive: false,
    icon: AlertTriangle,
  },
  {
    label: "Compliance Score",
    value: "—",
    change: "Loading compliance...",
    positive: true,
    icon: CheckCircle2,
  },
];

const riskConfig = [
  {
    label: "PPE Violations",
    color: "red",
    classes: [
      "no_helmet",
      "no_vest",
      "no_mask",
      "no_goggle",
      "no_goggles",
      "no_gloves",
      "no_boots",
      "no_safety_shoes",
    ],
  },
  {
    label: "Equipment Hazards",
    color: "orange",
    classes: [
      "excavators",
      "dump_truck",
      "truck",
      "wheel_loader",
    ],
  },
  {
    label: "Unsafe Site Conditions",
    color: "blue",
    classes: [
      "barricade",
      "safety_net",
    ],
  },
  {
    label: "Access & Fall Risks",
    color: "purple",
    classes: [
      "fall_risk",
      "unsafe_access",
      "ladder",
    ],
  },
];

/* -------------------------------------------------------
   DATA NORMALIZATION HELPERS
------------------------------------------------------- */

function normalizeInspectionList(data) {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.inspections)) {
    return data.inspections;
  }

  if (Array.isArray(data?.items)) {
    return data.items;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

function normalizeProjectList(data) {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.projects)) {
    return data.projects;
  }

  if (Array.isArray(data?.items)) {
    return data.items;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

function getInspectionDatabaseId(inspection) {
  return inspection?.id ?? inspection?.inspection_id ?? null;
}

function getInspectionId(inspection) {
  const id = getInspectionDatabaseId(inspection);

  return id !== null
    ? `INS-${String(id).padStart(4, "0")}`
    : "INS-UNKNOWN";
}

function getProjectName(inspection, projects) {
  if (inspection?.project_name) {
    return inspection.project_name;
  }

  if (inspection?.project?.name) {
    return inspection.project.name;
  }

  const projectId = inspection?.project_id;

  if (projectId !== null && projectId !== undefined) {
    const project = projects.find(
      (item) => String(item.id) === String(projectId)
    );

    if (project) {
      return (
        project.name ||
        project.project_name ||
        `Project #${projectId}`
      );
    }
  }

  return (
    inspection?.location ||
    "Unassigned site"
  );
}

function getInspectionType(inspection) {
  return (
    inspection?.inspection_name ||
    "Construction Safety Inspection"
  );
}

function getRiskLevel(inspection) {
  const level = String(
    inspection?.risk_level ??
    inspection?.riskLevel ??
    ""
  ).toLowerCase();

  if (level === "high" || level === "critical") {
    return "high";
  }

  if (
    level === "medium" ||
    level === "moderate" ||
    level === "needs review" ||
    level === "review"
  ) {
    return "review";
  }

  if (level === "low") {
    return "resolved";
  }

  return "review";
}

function getStatusLabel(inspection) {
  const level = String(
    inspection?.risk_level ??
    inspection?.riskLevel ??
    ""
  ).toLowerCase();

  if (level === "high" || level === "critical") {
    return "High Risk";
  }

  if (level === "low") {
    return "Low Risk";
  }

  if (level === "processing") {
    return "Processing";
  }

  return "Review";
}

function getDetectionClass(detection) {
  return String(
    detection?.class_name ??
    detection?.className ??
    detection?.name ??
    detection?.class ??
    ""
  )
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function getDetections(inspection) {
  return Array.isArray(inspection?.detections)
    ? inspection.detections
    : [];
}

function formatInspectionDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTimestamp(value) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getIncidentTimestamp(incident) {
  return getTimestamp(
    incident?.created_at ||
    incident?.createdAt ||
    incident?.date
  );
}

function getIncidentSeverity(incident) {
  return String(
    incident?.severity || ""
  ).toLowerCase();
}

function isOpenIncident(incident) {
  const status = String(
    incident?.status || ""
  ).toLowerCase();

  return status !== "resolved" && status !== "closed";
}

/* -------------------------------------------------------
   MAIN DASHBOARD COMPONENT
------------------------------------------------------- */

export default function DashboardHome() {
  const [inspections, setInspections] = useState([]);
  const [projects, setProjects] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [complianceRequirements, setComplianceRequirements] = useState([]);

  const [loading, setLoading] = useState(true);
  const [complianceLoading, setComplianceLoading] = useState(false);

  const [dataErrors, setDataErrors] = useState({});

  /* -----------------------------------------------------
     LOAD DASHBOARD DATA
  ----------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setDataErrors({});

      const results = await Promise.allSettled([
        getInspectionHistory(),

        getProjects(),

        apiRequest(
          `${API_BASE_URL}/api/incidents/`
        ),
      ]);

      if (cancelled) return;

      const errors = {};

      // Inspection History
      if (results[0].status === "fulfilled") {
        setInspections(
          normalizeInspectionList(results[0].value)
        );
      } else {
        setInspections([]);

        errors.inspections =
          results[0].reason?.message ||
          "Unable to load inspection history.";
      }

      // Projects
      if (results[1].status === "fulfilled") {
        setProjects(
          normalizeProjectList(results[1].value)
        );
      } else {
        setProjects([]);

        errors.projects =
          results[1].reason?.message ||
          "Unable to load projects.";
      }

      // Incidents
      if (results[2].status === "fulfilled") {
        const response = results[2].value;

        setIncidents(
          Array.isArray(response?.incidents)
            ? response.incidents
            : []
        );
      } else {
        setIncidents([]);

        errors.incidents =
          results[2].reason?.message ||
          "Unable to load incidents.";
      }

      setDataErrors(errors);
      setLoading(false);
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  /* -----------------------------------------------------
     GET LATEST INSPECTION
  ----------------------------------------------------- */

  const latestInspection = useMemo(() => {
    return [...inspections].sort(
      (a, b) =>
        getTimestamp(b?.created_at || b?.createdAt) -
        getTimestamp(a?.created_at || a?.createdAt)
    )[0] || null;
  }, [inspections]);

  /* -----------------------------------------------------
     LOAD COMPLIANCE REQUIREMENTS FROM THE COMPLIANCE MODULE
     Keep the Dashboard connected to the same API/data source
     used by the Compliance page.
  ----------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadCompliance() {
      setComplianceRequirements([]);

      const inspectionId = getInspectionDatabaseId(latestInspection);

      if (inspectionId == null) {
        setComplianceLoading(false);
        setDataErrors((current) => {
          const updated = { ...current };
          delete updated.compliance;
          return updated;
        });
        return;
      }

      setComplianceLoading(true);

      try {
        const params = new URLSearchParams({
          inspection_id: String(inspectionId),
        });

        if (latestInspection?.project_id != null) {
          params.set("project_id", String(latestInspection.project_id));
        }

        const response = await apiRequest(
          `${API_BASE_URL}/api/compliance/?${params.toString()}`
        );

        if (!cancelled) {
          setComplianceRequirements(
            Array.isArray(response?.requirements)
              ? response.requirements
              : []
          );

          setDataErrors((current) => {
            const updated = { ...current };
            delete updated.compliance;
            return updated;
          });
        }
      } catch (err) {
        if (!cancelled) {
          setComplianceRequirements([]);

          setDataErrors((current) => ({
            ...current,
            compliance:
              err?.message ||
              "Unable to load compliance requirements.",
          }));
        }
      } finally {
        if (!cancelled) {
          setComplianceLoading(false);
        }
      }
    }

    loadCompliance();

    return () => {
      cancelled = true;
    };
  }, [
    latestInspection?.id,
    latestInspection?.inspection_id,
    latestInspection?.project_id,
  ]);

  /* -----------------------------------------------------
     CALCULATE DASHBOARD METRICS
  ----------------------------------------------------- */

  const dashboardData = useMemo(() => {
    const stats = statConfig.map((item) => ({
      ...item,
    }));

    // Active projects
    const activeProjectCount = projects.filter(
      (project) =>
        String(project?.status || "").toLowerCase() === "active"
    ).length;

    // Total saved inspections
    const inspectionCount = inspections.length;

    // Open site risks — use the same source and status rule as SiteRisks.jsx.
    // SiteRisks maps each saved inspection to a risk and defaults a missing
    // inspection status to "Open".
    const openRiskCount = inspections.filter(
      (inspection) =>
        String(inspection?.status || "Open").toLowerCase() === "open"
    ).length;

    // Compliance score uses the same requirement statuses as Compliance.jsx
    const compliantCount = complianceRequirements.filter(
      (item) =>
        String(item?.status || "").toLowerCase() === "compliant"
    ).length;

    const complianceScore =
      complianceRequirements.length > 0
        ? Math.round(
            (compliantCount / complianceRequirements.length) * 100
          )
        : null;

    // Populate KPI cards
    stats[0].value = loading
      ? "—"
      : String(activeProjectCount);

    stats[0].change = loading
      ? "Loading projects..."
      : "Active projects";

    stats[1].value = loading
      ? "—"
      : String(inspectionCount);

    stats[1].change = loading
      ? "Loading inspections..."
      : "Saved inspections";

    stats[2].value = loading
      ? "—"
      : String(openRiskCount);

    stats[2].change = loading
      ? "Loading site risks..."
      : "Open site risks";

    stats[3].value = complianceLoading
      ? "—"
      : complianceScore === null
        ? "—"
        : `${complianceScore}%`;

    stats[3].change = complianceLoading
      ? "Loading compliance..."
      : complianceRequirements.length > 0
        ? `${compliantCount} of ${complianceRequirements.length} compliant`
        : "No compliance requirements available";

    // Detection category counts
    const riskCounts = riskConfig.map((risk) => {
      let count = 0;

      inspections.forEach((inspection) => {
        getDetections(inspection).forEach((detection) => {
          if (
            risk.classes.includes(
              getDetectionClass(detection)
            )
          ) {
            count += 1;
          }
        });
      });

      return {
        ...risk,
        count,
      };
    });

    const maxRiskCount = Math.max(
      1,
      ...riskCounts.map((risk) => risk.count)
    );

    const risks = riskCounts.map((risk) => ({
      ...risk,
      width: `${(risk.count / maxRiskCount) * 100}%`,
    }));

    const totalRisks = riskCounts.reduce(
      (sum, risk) => sum + risk.count,
      0
    );

    // Recent inspections
    const recentInspections = [...inspections]
      .sort(
        (a, b) =>
          getTimestamp(b?.created_at || b?.createdAt) -
          getTimestamp(a?.created_at || a?.createdAt)
      )
      .slice(0, 4)
      .map((inspection) => ({
        ...inspection,
        backendId: getInspectionDatabaseId(inspection),
        id: getInspectionId(inspection),

        site: getProjectName(inspection, projects),

        type: getInspectionType(inspection),

        date: formatInspectionDate(
          inspection?.created_at || inspection?.createdAt
        ),

        status: getStatusLabel(inspection),

        statusClass: getRiskLevel(inspection),
      }));

    // Recent activity from inspections and incidents
    const inspectionActivities = inspections.map(
      (inspection) => {
        const riskLevel = getRiskLevel(inspection);

        const isHighRisk = riskLevel === "high";

        return {
          id: `inspection-${getInspectionDatabaseId(inspection)}`,

          icon: isHighRisk
            ? AlertTriangle
            : CheckCircle2,

          title: isHighRisk
            ? "High-risk inspection recorded"
            : "Inspection completed",

          description: `${getInspectionId(inspection)} · ${getStatusLabel(inspection)}`,

          timestamp: getTimestamp(
            inspection?.created_at || inspection?.createdAt
          ),

          time: formatInspectionDate(
            inspection?.created_at || inspection?.createdAt
          ),

          type: isHighRisk
            ? "danger"
            : "success",
        };
      }
    );

    const incidentActivities = incidents.map(
      (incident) => {
        const severity = getIncidentSeverity(incident);

        const isHighRisk =
          severity === "high" ||
          severity === "critical";

        return {
          id: `incident-${incident?.database_id ?? incident?.id}`,

          icon: isHighRisk
            ? AlertTriangle
            : Activity,

          title: "Safety incident reported",

          description:
            incident?.title ||
            incident?.category ||
            "New safety incident",

          timestamp: getIncidentTimestamp(incident),

          time: formatInspectionDate(
            incident?.created_at ||
            incident?.createdAt ||
            incident?.date
          ),

          type: isHighRisk
            ? "danger"
            : "warning",
        };
      }
    );

    const activities = [
      ...inspectionActivities,
      ...incidentActivities,
    ]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 3);

    return {
      stats,
      risks,
      recentInspections,
      activities,
      totalRisks,
    };
  }, [
    inspections,
    projects,
    incidents,
    complianceRequirements,
    loading,
    complianceLoading,
  ]);

  /* -----------------------------------------------------
     ERROR SUMMARY
  ----------------------------------------------------- */

  const hasErrors = Object.keys(dataErrors).length > 0;

  /* -----------------------------------------------------
     DASHBOARD UI
  ----------------------------------------------------- */

  return (
    <div className="dashboard-home">

      {/* PAGE HEADER */}

      <header className="dh-page-header">
        <div>
          <div className="ih-eyebrow">
            <ShieldCheck size={14} strokeWidth={2} />
            <span>CONSTRUCTION SAFETY INTELLIGENCE</span>
          </div>

          <h1>Safety Overview</h1>

          <p>
            Monitor site safety, identify risks, and keep your projects
            compliant.
          </p>
        </div>

        <div className="dh-header-actions">
          <Link
            to="/dashboard/safety-check"
            className="dh-button dh-button-primary"
          >
            <Plus size={17} />
            New Inspection
          </Link>
        </div>
      </header>

      {/* WELCOME SECTION */}

      <section className="dh-welcome">
        <div className="dh-welcome-content">
          <span className="dh-welcome-label">
            <Activity size={15} />
            YOUR SAFETY COMMAND CENTER
          </span>

          <h2>Build safer. Work smarter.</h2>

          <p>
            Get a clear picture of your construction sites and take action
            before risks become incidents.
          </p>

          <Link
            to="/dashboard/risk-workspace"
            className="dh-welcome-link"
          >
            Explore Risk Workspace
            <ArrowRight size={17} />
          </Link>
        </div>

        <div className="dh-welcome-graphic">
          <div className="dh-graphic-ring dh-ring-one" />
          <div className="dh-graphic-ring dh-ring-two" />

          <div className="dh-graphic-icon">
            <ShieldCheck size={56} strokeWidth={1.4} />
          </div>

          <span className="dh-graphic-dot dh-dot-one" />
          <span className="dh-graphic-dot dh-dot-two" />
        </div>
      </section>

      {/* KPI CARDS */}

      <section className="dh-stats-grid">
        {dashboardData.stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              className="dh-stat-card"
              key={stat.label}
            >
              <div className="dh-stat-top">
                <span className="dh-stat-label">
                  {stat.label}
                </span>

                <span className="dh-stat-icon">
                  <Icon size={19} />
                </span>
              </div>

              <div className="dh-stat-value">
                {stat.value}
              </div>

              <div
                className={`dh-stat-change ${
                  stat.positive
                    ? "dh-positive"
                    : "dh-attention"
                }`}
              >
                {stat.positive ? (
                  <ArrowUpRight size={15} />
                ) : (
                  <ArrowDownRight size={15} />
                )}

                <span>{stat.change}</span>
              </div>
            </article>
          );
        })}
      </section>

      {/* RISK OVERVIEW + RECENT ACTIVITY */}

      <section className="dh-main-grid">

        {/* SITE RISK OVERVIEW */}

        <article className="dh-panel dh-risk-panel">
          <div className="dh-panel-header">
            <div>
              <h3>Site Risk Overview</h3>

              <p>
                AI-detected safety indicators across your inspections
              </p>
            </div>

            <Link
              to="/dashboard/site-risks"
              className="dh-text-link"
            >
              View all
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="dh-risk-summary">
            <div>
              <span className="dh-risk-total">
                {loading ? "—" : dashboardData.totalRisks}
              </span>

              <span className="dh-risk-total-label">
                {" "}detected indicators
              </span>
            </div>

            <span className="dh-risk-live">
              <span />
              Live overview
            </span>
          </div>

          <div className="dh-risk-bars">
            {dashboardData.risks.map((risk) => (
              <div
                className="dh-risk-row"
                key={risk.label}
              >
                <div className="dh-risk-row-heading">
                  <span>{risk.label}</span>

                  <strong>
                    {loading ? "—" : risk.count}
                  </strong>
                </div>

                <div className="dh-risk-track">
                  <div
                    className={`dh-risk-fill ${risk.color}`}
                    style={{
                      width: loading ? "0%" : risk.width,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <Link
            to="/dashboard/site-risks"
            className="dh-panel-footer-link"
          >
            Review identified hazards
            <ArrowRight size={16} />
          </Link>
        </article>

        {/* RECENT ACTIVITY */}

        <article className="dh-panel dh-activity-panel">
          <div className="dh-panel-header">
            <div>
              <h3>Recent Activity</h3>

              <p>
                Latest updates from your workspace
              </p>
            </div>

            <Activity
              size={19}
              className="dh-muted-icon"
            />
          </div>

          <div className="dh-activity-list">
            {loading ? (
              <div className="dh-activity-item">
                <div className="dh-activity-content">
                  <p>Loading recent activity...</p>
                </div>
              </div>
            ) : dashboardData.activities.length > 0 ? (
              dashboardData.activities.map((activity) => {
                const Icon = activity.icon;

                return (
                  <div
                    className="dh-activity-item"
                    key={activity.id}
                  >
                    <div
                      className={`dh-activity-icon ${activity.type}`}
                    >
                      <Icon size={17} />
                    </div>

                    <div className="dh-activity-content">
                      <h4>{activity.title}</h4>

                      <p>{activity.description}</p>

                      <span>
                        <Clock3 size={12} />
                        {activity.time}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="dh-activity-item">
                <div className="dh-activity-content">
                  <h4>No recent activity</h4>

                  <p>
                    Inspections and incidents will appear here.
                  </p>
                </div>
              </div>
            )}
          </div>

          <Link
            to="/dashboard/history"
            className="dh-panel-footer-link"
          >
            View inspection history
            <ArrowRight size={16} />
          </Link>
        </article>
      </section>

      {/* RECENT INSPECTIONS */}

      <section className="dh-panel dh-inspections-panel">
        <div className="dh-panel-header dh-inspections-header">
          <div>
            <h3>Recent Inspections</h3>

            <p>
              Track your latest site safety assessments
            </p>
          </div>

          <div className="dh-inspection-actions">
            <Link
              to="/dashboard/safety-check"
              className="dh-button dh-button-secondary"
            >
              <Upload size={16} />
              Upload Inspection
            </Link>

            <Link
              to="/dashboard/history"
              className="dh-text-link"
            >
              View all
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* API ERRORS */}

        {hasErrors && (
          <div
            role="alert"
            className="dh-demo-note"
          >
            <AlertTriangle size={13} />

            Some dashboard information could not be loaded:
            {" "}

            {Object.entries(dataErrors)
              .map(([section]) => section)
              .join(", ")}
            .

            Check the backend API and browser console.
          </div>
        )}

        {/* INSPECTION TABLE */}

        <div className="dh-table-wrapper">
          <table className="dh-table">
            <thead>
              <tr>
                <th>Inspection ID</th>
                <th>Project / Site</th>
                <th>Inspection Type</th>
                <th>Date & Time</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    Loading inspections...
                  </td>
                </tr>
              ) : dashboardData.recentInspections.length > 0 ? (
                dashboardData.recentInspections.map((inspection) => (
                  <tr key={inspection.backendId || inspection.id}>
                    <td>
                      <span className="dh-inspection-id">
                        {inspection.id}
                      </span>
                    </td>

                    <td className="dh-site-name">
                      {inspection.site}
                    </td>

                    <td>
                      {inspection.type}
                    </td>

                    <td>
                      {inspection.date}
                    </td>

                    <td>
                      <span
                        className={`dh-status ${inspection.statusClass}`}
                      >
                        <span />
                        {inspection.status}
                      </span>
                    </td>

                    <td>
                      <Link
                        to="/dashboard/history"
                        className="dh-row-link"
                        aria-label={`View ${inspection.id}`}
                      >
                        <ArrowRight size={17} />
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    No inspections found. Upload an inspection to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* QUICK ACCESS CARDS */}

      <section className="dh-bottom-grid">

        <Link
          to="/dashboard/ai-agents"
          className="dh-quick-card"
        >
          <div className="dh-quick-icon">
            <Bot size={22} />
          </div>

          <div>
            <h3>AI Safety Agents</h3>

            <p>
              Review automated safety insights and recommendations.
            </p>

            <span>
              Explore AI agents
              <ArrowRight size={15} />
            </span>
          </div>

          <ArrowUpRight
            className="dh-quick-arrow"
            size={18}
          />
        </Link>

        <Link
          to="/dashboard/compliance"
          className="dh-quick-card"
        >
          <div className="dh-quick-icon dh-compliance-icon">
            <TrendingUp size={22} />
          </div>

          <div>
            <h3>Compliance Center</h3>

            <p>
              Review safety standards and outstanding compliance tasks.
            </p>

            <span>
              View compliance
              <ArrowRight size={15} />
            </span>
          </div>

          <ArrowUpRight
            className="dh-quick-arrow"
            size={18}
          />
        </Link>
      </section>

      {/* FOOTER STATUS */}

      <p className="dh-demo-note">
        <Activity size={13} />

        {hasErrors
          ? "Some dashboard sections could not retrieve their backend data."
          : "Dashboard metrics are connected to your projects, inspections, incidents and compliance assessments."}
      </p>
    </div>
  );
}
