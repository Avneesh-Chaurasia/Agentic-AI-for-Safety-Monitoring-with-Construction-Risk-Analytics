import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  Filter,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
// import "../../styles/dashboard.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8001"
).replace(/\/+$/, "");

const DETECTION_LABELS = {
  excavators: "Excavators",
  vest: "Safety Vest",
  helmet: "Safety Helmet",
  no_vest: "Missing Safety Vest",
  no_helmet: "Missing Helmet",
  boots: "Safety Boots",
  no_gloves: "Missing Gloves",
  no_boots: "Missing Safety Boots",
  person: "Workers",
};

function getDetectionLabel(className) {
  const normalized = String(className || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return (
    DETECTION_LABELS[normalized] ||
    normalized
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

function buildDetectionSummary(detections = []) {
  const groups = new Map();

  detections.forEach((item) => {
    const className = String(item.class_name || "unknown")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");

    if (!groups.has(className)) {
      groups.set(className, {
        className,
        label: getDetectionLabel(className),
        count: 0,
        confidences: [],
      });
    }

    const group = groups.get(className);
    group.count += 1;

    const confidence = Number(item.confidence);

    if (
      item.confidence !== null &&
      item.confidence !== undefined &&
      item.confidence !== "" &&
      Number.isFinite(confidence)
    ) {
      group.confidences.push(
        confidence <= 1 ? confidence * 100 : confidence
      );
    }
  });

  return [...groups.values()].map((group) => ({
    ...group,
    averageConfidence:
      group.confidences.length > 0
        ? group.confidences.reduce((sum, value) => sum + value, 0) /
          group.confidences.length
        : null,
  }));
}

function mapInspectionToRisk(inspection, projectMap = new Map()) {
  const project = projectMap.get(String(inspection.project_id));

  const detections = Array.isArray(inspection.detections)
    ? inspection.detections
    : [];

  const detectionSummary = buildDetectionSummary(detections);
  const missingPPE = detectionSummary.filter((item) =>
    ["no_helmet", "no_vest", "no_gloves", "no_boots"].includes(
      item.className
    )
  );

  const detectedObjects = detectionSummary.filter(
    (item) =>
      !["no_helmet", "no_vest", "no_gloves", "no_boots"].includes(
        item.className
      )
  );

  const recommendations = Array.isArray(inspection.recommendations)
    ? inspection.recommendations
        .map((item) =>
          typeof item === "string"
            ? item
            : item.recommendation || item.action || ""
        )
        .filter(Boolean)
    : [];

  const projectName =
    inspection.project_name ||
    project?.name ||
    "Project not assigned";

  const projectCode =
    inspection.project_code ||
    project?.project_code ||
    "";

  const projectAddress = [
    inspection.project_address || project?.site_address || project?.address,
    inspection.project_city || project?.city,
    inspection.project_state || project?.state,
    inspection.project_pin_code || project?.pin_code,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    id: `INS-${inspection.id}`,
    inspectionId: inspection.id,

    title:
      inspection.inspection_name ||
      `Safety Inspection #${inspection.id}`,

    project: projectName,
    projectCode,
    projectAddress,

    severity: inspection.risk_level || "Needs Review",
    score: Number(inspection.risk_score ?? 0),
    status: inspection.status || "Open",

    reportedAt: inspection.created_at || null,

    notes: inspection.notes || "",

    totalDetections: detections.length,

    descriptionPoints: {
      total: detections.length,
      objects: detectedObjects,
      missingPPE,
    },

    recommendation:
      recommendations.length > 0
        ? recommendations.join(" ")
        : "Review the inspection image and verify the site conditions.",

    // Protected original image endpoint.
    originalImage:
      inspection.original_image_url ||
      `/api/inspections/${inspection.id}/image/original`,
  };
}

const severityStyles = {
  Critical: "critical",
  High: "high",
  Medium: "medium",
  Low: "low",
  "Needs Review": "review",
};

const statusStyles = {
  Open: "open",
  "In Progress": "progress",
  Resolved: "resolved",
};

const ALL = "All";
const PAGE_SIZE = 10;

export default function SiteRisks() {
  const [risks, setRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [projectFilter, setProjectFilter] = useState(ALL);
  const [sortBy, setSortBy] = useState("newest");
  const [selectedRisk, setSelectedRisk] = useState(null);
  const [notice, setNotice] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [originalImageUrl, setOriginalImageUrl] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let isMounted = true;

    async function fetchSiteRisks() {
      try {
        setLoading(true);
        setError("");

        const token =
          localStorage.getItem("constructsafe_access_token") ||
          sessionStorage.getItem("constructsafe_access_token");

        if (!token) {
          throw new Error("Please sign in again to view site risks.");
        }

        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        };

        const [inspectionResponse, projectResponse] =
          await Promise.all([
            fetch(`${API_BASE_URL}/api/inspections/`, {
              method: "GET",
              headers,
            }),

            fetch(`${API_BASE_URL}/api/projects/`, {
              method: "GET",
              headers,
            }),
          ]);

        const inspectionData = await inspectionResponse
          .json()
          .catch(() => ({}));

        const projectData = await projectResponse
          .json()
          .catch(() => ({}));

        if (!inspectionResponse.ok) {
          throw new Error(
            inspectionData?.detail ||
              "Failed to load inspection records."
          );
        }

        if (!projectResponse.ok) {
          throw new Error(
            projectData?.detail ||
              "Failed to load project information."
          );
        }

        const inspections = Array.isArray(inspectionData)
          ? inspectionData
          : inspectionData.inspections || [];
        
        const projectRecords =
          Array.isArray(projectData)
            ? projectData
            : projectData.projects || [];

        const projectMap = new Map(
          projectRecords.map((project) => [
            String(project.id),
            project,
          ])
        );

        const mappedRisks = inspections.map((inspection) =>
          mapInspectionToRisk(inspection, projectMap)
        );

        if (isMounted) {
          setRisks(mappedRisks);
        }
      } catch (err) {
        console.error("Site Risks API error:", err);

        if (isMounted) {
          setError(
            err.message || "Unable to connect to backend."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchSiteRisks();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRisk?.inspectionId) {
      setOriginalImageUrl("");
      setImageError("");
      return;
    }

    let isMounted = true;
    let objectUrl = null;

    async function fetchOriginalImage() {
      try {
        setImageLoading(true);
        setImageError("");
        setOriginalImageUrl("");

        const token =
          localStorage.getItem("constructsafe_access_token") ||
          sessionStorage.getItem("constructsafe_access_token");

        if (!token) {
          throw new Error("Please sign in again to view this image.");
        }

        const imagePath =
          selectedRisk.originalImage ||
          `/api/inspections/${selectedRisk.inspectionId}/image/original`;

        const imageUrl = /^https?:\/\//i.test(imagePath)
          ? imagePath
          : `${API_BASE_URL}/${imagePath.replace(/^\/+/, "")}`;

        const response = await fetch(imageUrl, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error(
            `Unable to retrieve original image (${response.status}).`
          );
        }

        const blob = await response.blob();

        if (!blob.type.startsWith("image/")) {
          throw new Error("The original inspection file is not a valid image.");
        }

        objectUrl = URL.createObjectURL(blob);

        if (isMounted) {
          setOriginalImageUrl(objectUrl);
        }
      } catch (error) {
        console.error("Original inspection image error:", error);

        if (isMounted) {
          setImageError(error.message || "Unable to load original image.");
        }
      } finally {
        if (isMounted) {
          setImageLoading(false);
        }
      }
    }

    fetchOriginalImage();

    return () => {
      isMounted = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selectedRisk?.inspectionId, selectedRisk?.originalImage]);

  const projects = useMemo(
    () => [...new Set(risks.map((risk) => risk.project))],
    [risks]
  );

  const stats = useMemo(() => {
    const active = risks.filter((risk) => risk.status !== "Resolved");

    return {
      total: risks.length,
      critical: active.filter((risk) => risk.severity === "Critical").length,
      high: active.filter((risk) => risk.severity === "High").length,
      open: active.filter((risk) => risk.status === "Open").length,
      resolved: risks.filter((risk) => risk.status === "Resolved").length,
    };
  }, [risks]);

  const filteredRisks = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = risks.filter((risk) => {
      const matchesSearch =
        !query ||
        [
          risk.id,
          risk.title,
          risk.project,
          risk.projectCode,
        ].some((value) => value.toLowerCase().includes(query));

      return (
        matchesSearch &&
        (severityFilter === ALL || risk.severity === severityFilter) &&
        (statusFilter === ALL || risk.status === statusFilter) &&
        (projectFilter === ALL || risk.project === projectFilter)
      );
    });

    return [...filtered].sort((a, b) => {
      const dateA = parseRiskDate(a.reportedAt)?.getTime() || 0;
      const dateB = parseRiskDate(b.reportedAt)?.getTime() || 0;

      if (sortBy === "newest") {
        return dateB - dateA;
      }

      if (sortBy === "oldest") {
        return dateA - dateB;
      }

      if (sortBy === "score") {
        return b.score - a.score;
      }

      return a.title.localeCompare(b.title);
    });
  }, [risks, search, severityFilter, statusFilter, projectFilter, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, severityFilter, statusFilter, projectFilter, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRisks.length / PAGE_SIZE)
  );

  const paginatedRisks = filteredRisks.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const firstRecord =
    filteredRisks.length === 0
      ? 0
      : (currentPage - 1) * PAGE_SIZE + 1;

  const lastRecord = Math.min(
    currentPage * PAGE_SIZE,
    filteredRisks.length
  );

  function clearFilters() {
    setSearch("");
    setSeverityFilter(ALL);
    setStatusFilter(ALL);
    setProjectFilter(ALL);
    setSortBy("newest");
  }

async function updateStatus(id, status) {
  const risk = risks.find((item) => item.id === id);

  if (!risk?.inspectionId) {
    setNotice("Unable to identify the inspection.");
    return;
  }

  const token =
    localStorage.getItem("constructsafe_access_token") ||
    sessionStorage.getItem("constructsafe_access_token");

  if (!token) {
    setNotice("Please sign in again.");
    return;
  }

  try {
    setUpdatingStatus(true);
    const response = await fetch(
      `${API_BASE_URL}/api/inspections/${risk.inspectionId}/status`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ status }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail || `Status update failed (${response.status}).`
      );
    }

    const savedStatus = data.status;

    setRisks((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, status: savedStatus }
          : item
      )
    );

    setSelectedRisk((current) =>
      current && current.id === id
        ? { ...current, status: savedStatus }
        : current
    );

    setNotice(`${id} status updated to ${savedStatus}.`);
  } catch (error) {
    console.error("Risk status update failed:", error);
    setNotice(error.message || "Unable to update risk status.");
  } finally {
    setUpdatingStatus(false);
  }
}

  function exportRisks() {
    const headers = [
      "Inspection ID",
      "Inspection Name",
      "Project",
      "Project Code",
      "Severity",
      "Risk Score",
      "Status",
      "Reported At",
      "Description",
      "Recommendation",
    ];

    const rows = filteredRisks.map((risk) => [
      risk.id,
      risk.title,
      risk.project,
      risk.projectCode,
      risk.severity,
      risk.score,
      risk.status,
      formatReportedAt(risk.reportedAt),
      [
        `Total detected objects: ${risk.descriptionPoints.total}`,
        ...risk.descriptionPoints.objects.map(
          (item) => `${item.label} × ${item.count}`
        ),
        ...risk.descriptionPoints.missingPPE.map(
          (item) => `${item.label} × ${item.count}`
        ),
      ].join("; "),
      risk.recommendation,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "constructsafe-site-risks.csv";
    anchor.click();
    URL.revokeObjectURL(url);

    setNotice("Site risks exported to CSV.");
  }

  return (
    <div className="dh-page sr-page">
      <style>{`
/* Scoped Site Risks theme — independent of dashboard.css */
.sr-page { --sr-bg:#0b111d;--sr-card:#111a29;--sr-inner:#0c1421;--sr-border:#29364a;--sr-text:#e8eef7;--sr-muted:#93a1b5;--sr-orange:#f97316; color:var(--sr-text)!important; background:var(--sr-bg)!important; font-family:'DM Sans',sans-serif; display:flex;flex-direction:column;gap:24px;min-width:0;width:100%;padding:8px 0 30px; }
.sr-page *, .sr-page *::before,.sr-page *::after{box-sizing:border-box}
.sr-page button,.sr-page select,.sr-page input{font:inherit}
.sr-page button{cursor:pointer}
.sr-page .sr-header{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;flex-wrap:wrap;margin:0;padding:0;background:none;border:0}
.sr-page .dh-eyebrow{display:flex;align-items:center;gap:7px;color:#fbad70!important;font-size:11px;font-weight:750;letter-spacing:.6px}
.sr-page .sr-header h1{font-family:Manrope,sans-serif;color:#f4f7fc!important;font-size:clamp(27px,3vw,35px);font-weight:800;letter-spacing:-1px;line-height:1.25;margin:9px 0 0}
.sr-page .sr-header p{color:var(--sr-muted)!important;font-size:12px;line-height:1.8;margin:9px 0 0;max-width:730px}
.sr-page .sr-header-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.sr-page .dh-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 15px;min-height:41px;border-radius:9px;text-decoration:none;font-size:11px;font-weight:750;transition:.2s ease;white-space:nowrap}
.sr-page .dh-btn-primary{color:white!important;background:#f97316!important;border:1px solid #f97316!important}
.sr-page .dh-btn-primary:hover{background:#ea690d!important}
.sr-page .dh-btn-secondary{color:#dbe5f2!important;background:#172235!important;border:1px solid var(--sr-border)!important}
.sr-page .dh-btn-secondary:hover{background:#202e43!important}
.sr-page .sr-notice{display:flex;align-items:center;gap:10px;padding:12px 15px;border:1px solid rgba(52,211,153,.25);border-radius:10px;background:#10271f;color:#6ee7b7;font-size:12px}
.sr-page .sr-notice button{margin-left:auto;border:0;background:none;color:inherit}
.sr-page .sr-stat-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}
.sr-page .dh-card{background:linear-gradient(145deg,#121d2d,#101827)!important;border:1px solid rgba(155,174,202,.15)!important;border-radius:13px!important;color:var(--sr-text)!important;box-shadow:none!important}
.sr-page .sr-stat-card{display:flex;align-items:flex-start;gap:12px;min-width:0;padding:19px!important;min-height:125px}
.sr-page .sr-stat-icon{display:grid;place-items:center;width:39px;height:39px;flex-shrink:0;border-radius:10px;background:rgba(59,130,246,.13);color:#60a5fa}
.sr-page .sr-stat-icon.red{background:rgba(244,63,94,.12);color:#fb7185}
.sr-page .sr-stat-icon.orange{background:rgba(249,115,22,.12);color:#fb923c}
.sr-page .sr-stat-icon.purple{background:rgba(168,85,247,.12);color:#c084fc}
.sr-page .sr-stat-copy{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}
.sr-page .sr-stat-copy>span{color:var(--sr-muted)!important;font-size:11px}
.sr-page .sr-stat-copy>strong{color:#f4f7fc!important;font-family:Manrope,sans-serif;font-size:30px;font-weight:800;line-height:1.25}
.sr-page .sr-stat-copy>small{color:#8191a7!important;font-size:10px;line-height:1.5}
.sr-page .sr-stat-trend{color:#718198;margin-left:auto;flex-shrink:0}
.sr-page .sr-summary-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:15px}
.sr-page .sr-severity-card,.sr-page .sr-priority-card,.sr-page .sr-register-card{padding:23px!important;min-width:0}
.sr-page .sr-card-heading,.sr-page .sr-register-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:22px}
.sr-page .sr-card-heading h2,.sr-page .sr-register-heading h2{font:800 15px Manrope,sans-serif;color:#eaf0f8!important;margin:0}
.sr-page .sr-card-heading p,.sr-page .sr-register-heading p{color:var(--sr-muted)!important;font-size:11px;line-height:1.7;margin:6px 0 0}
.sr-page .sr-card-heading>svg{color:#fb923c}
.sr-page .sr-severity-list{display:flex;flex-direction:column;gap:14px}
.sr-page .sr-severity-row{width:100%;display:grid;grid-template-columns:9px 65px minmax(0,1fr) 22px;align-items:center;gap:12px;background:transparent!important;border:1px solid transparent;border-radius:7px;padding:6px;color:var(--sr-muted)!important;text-align:left;font-size:11px}
.sr-page .sr-severity-row:hover,.sr-page .sr-severity-row.selected{background:#1b293c!important;border-color:#344257}
.sr-page .sr-severity-dot{width:8px;height:8px;border-radius:50%;background:#34d399}
.sr-page .sr-severity-dot.critical,.sr-page .sr-progress-fill.critical{background:#f43f5e}
.sr-page .sr-severity-dot.high,.sr-page .sr-progress-fill.high{background:#f97316}
.sr-page .sr-severity-dot.medium,.sr-page .sr-progress-fill.medium{background:#fbbf24}
.sr-page .sr-severity-dot.low,.sr-page .sr-progress-fill.low{background:#34d399}
.sr-page .sr-progress-track{display:block;width:100%;height:7px;background:#263247!important;border-radius:30px;overflow:hidden}
.sr-page .sr-progress-fill{display:block;height:100%;border-radius:30px}
.sr-page .sr-severity-row strong{color:#e8eef7!important;text-align:right}
.sr-page .sr-summary-footer{display:flex;align-items:center;gap:8px;margin-top:21px;padding-top:17px;border-top:1px solid var(--sr-border);color:#34d399!important;font-size:11px}
.sr-page .sr-priority-item{display:flex;align-items:center;gap:12px;width:100%;padding:13px 0;background:transparent!important;border:0;border-bottom:1px solid var(--sr-border);text-align:left;color:var(--sr-text)!important}
.sr-page .sr-priority-item:hover .sr-priority-copy strong{color:#fbad70!important}
.sr-page .sr-priority-icon{display:grid;place-items:center;flex-shrink:0;width:36px;height:36px;border-radius:9px;background:rgba(52,211,153,.1);color:#34d399}
.sr-page .sr-priority-icon.critical{background:rgba(244,63,94,.13);color:#fb7185}
.sr-page .sr-priority-icon.high{background:rgba(249,115,22,.13);color:#fb923c}
.sr-page .sr-priority-icon.medium{background:rgba(245,158,11,.13);color:#fbbf24}
.sr-page .sr-priority-copy{display:flex;flex-direction:column;gap:5px;flex:1;min-width:0}
.sr-page .sr-priority-copy strong{font-size:11px;font-weight:750;color:#e8eef7!important;line-height:1.5}
.sr-page .sr-priority-copy small{font-size:10px;color:#8191a7!important;line-height:1.5}
.sr-page .sr-priority-score{font-size:12px;font-weight:800;color:#fbad70!important;white-space:nowrap}
.sr-page .sr-workspace-link{display:inline-flex;align-items:center;gap:5px;margin-top:17px;color:#fbad70!important;font-size:11px;font-weight:750;text-decoration:none}
.sr-page .sr-empty-priority{display:flex;flex-direction:column;gap:8px;align-items:center;padding:30px;color:#34d399;text-align:center}
.sr-page .sr-empty-priority span{font-size:11px;color:var(--sr-muted)}
.sr-page .sr-count-pill{padding:7px 10px;border:1px solid rgba(249,115,22,.17);background:rgba(249,115,22,.09);border-radius:8px;color:#fbad70!important;font-size:10px;font-weight:750;white-space:nowrap}
.sr-page .sr-filter-bar{display:grid;grid-template-columns:minmax(190px,2fr) minmax(120px,1fr) minmax(120px,1fr) minmax(140px,1.2fr) minmax(125px,1fr) 42px;gap:9px;margin-bottom:20px}
.sr-page .sr-search,.sr-page .sr-filter-select-wrap{display:flex;align-items:center;gap:8px;padding:0 11px;min-width:0;background:#0b1320!important;border:1px solid #344257!important;border-radius:9px;color:#8191a7!important}
.sr-page .sr-search:focus-within,.sr-page .sr-filter-select-wrap:focus-within{border-color:#f97316!important}
.sr-page .sr-search input,.sr-page .sr-filter-select-wrap select{width:100%;height:42px;min-width:0;border:0!important;outline:0;background:transparent!important;color:#e8eef7!important;font-size:11px}
.sr-page .sr-search input::placeholder{color:#718198!important}
.sr-page .sr-select{width:100%;min-width:0;height:44px;padding:0 10px;border:1px solid #344257!important;border-radius:9px;background:#0b1320!important;color:#dbe5f2!important;font-size:11px;outline:0}
.sr-page .sr-select:focus{border-color:#f97316!important}
.sr-page select option{background:#111a29;color:#e8eef7}
.sr-page .sr-reset-button{display:grid;place-items:center;height:44px;width:42px;border:1px solid #344257!important;border-radius:9px;background:#172235!important;color:#fbad70!important}
.sr-page .sr-table-scroll{overflow-x:auto;width:100%;border:1px solid var(--sr-border);border-radius:11px;background:#0c1421}
.sr-page .sr-table{width:100%;border-collapse:collapse;min-width:780px;color:#e8eef7!important;background:transparent!important;font-size:11px}
.sr-page .sr-table th{padding:14px 12px;text-align:left;background:#182437!important;color:#a8b5c8!important;font-size:10px;font-weight:750;white-space:nowrap;border-bottom:1px solid var(--sr-border)}
.sr-page .sr-table td{padding:15px 12px;vertical-align:middle;border-bottom:1px solid rgba(155,174,202,.12);color:#c6d1df!important;background:transparent!important}
.sr-page .sr-table tbody tr:hover{background:#152135!important}
.sr-page .sr-table tbody tr:last-child td{border-bottom:0}
.sr-page .sr-risk-cell,.sr-page .sr-project-cell,.sr-page .sr-score-cell{display:flex;flex-direction:column;gap:5px}
.sr-page .sr-risk-cell strong,.sr-page .sr-project-cell strong,.sr-page .sr-score-cell strong{color:#eef3fa!important;font-size:11px;font-weight:750}
.sr-page .sr-risk-cell span{display:flex;align-items:center;gap:4px}
.sr-page .sr-risk-cell span,.sr-page .sr-risk-cell small,.sr-page .sr-project-cell small,.sr-page .sr-score-cell small{color:#8191a7!important;font-size:10px}
.sr-page .sr-score-cell{flex-direction:row;align-items:baseline;flex-wrap:wrap}
.sr-page .sr-score-cell strong{font-size:16px}
.sr-page .sr-score-cell span{color:#8191a7}
.sr-page .sr-score-cell small{width:100%}
.sr-page .sr-badge,.sr-page .sr-status{display:inline-flex;align-items:center;padding:6px 9px;border-radius:7px;font-size:10px;font-weight:750;white-space:nowrap;border:1px solid transparent}
.sr-page .sr-badge.critical{color:#fb8b96!important;background:rgba(244,63,94,.1);border-color:rgba(244,63,94,.2)}
.sr-page .sr-badge.high{color:#fbad70!important;background:rgba(249,115,22,.1);border-color:rgba(249,115,22,.2)}
.sr-page .sr-badge.medium{color:#fbbf24!important;background:rgba(245,158,11,.1);border-color:rgba(245,158,11,.2)}
.sr-page .sr-badge.low{color:#4adea6!important;background:rgba(52,211,153,.1);border-color:rgba(52,211,153,.2)}
.sr-page .sr-status.open{color:#fb8b96!important;background:rgba(244,63,94,.1)}
.sr-page .sr-status.progress{color:#fbbf24!important;background:rgba(245,158,11,.1)}
.sr-page .sr-status.resolved{color:#4adea6!important;background:rgba(52,211,153,.1)}
.sr-page .sr-date{color:#93a1b5!important;white-space:nowrap}
.sr-page .sr-view-button{display:inline-flex;align-items:center;gap:5px;padding:7px 10px;border:1px solid rgba(249,115,22,.2);border-radius:8px;background:rgba(249,115,22,.09)!important;color:#fbad70!important;font-size:10px;font-weight:750}
.sr-page .sr-view-button:hover{background:rgba(249,115,22,.18)!important}
.sr-page .sr-table-footer{display:flex;justify-content:space-between;gap:10px;padding-top:15px;color:#93a1b5!important;font-size:10px}
.sr-page .sr-table-footer span{color:#718198}
.sr-page .sr-empty-state{display:flex;flex-direction:column;align-items:center;gap:10px;padding:38px 15px;color:#93a1b5;text-align:center}
.sr-page .sr-empty-state strong{color:#e8eef7}
.sr-page .sr-empty-state span{font-size:11px}
.sr-page .sr-bottom-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
.sr-page .sr-bottom-link{display:flex;align-items:center;gap:13px;padding:20px;border:1px solid rgba(155,174,202,.15);border-radius:13px;background:linear-gradient(145deg,#121d2d,#101827)!important;text-decoration:none;color:#e8eef7!important}
.sr-page .sr-bottom-link:hover{border-color:rgba(249,115,22,.4)}
.sr-page .sr-bottom-icon{display:grid;place-items:center;width:42px;height:42px;flex-shrink:0;border-radius:10px;color:#fb923c;background:rgba(249,115,22,.1)}
.sr-page .sr-bottom-link>span:nth-child(2){display:flex;flex-direction:column;gap:5px;flex:1;min-width:0}
.sr-page .sr-bottom-link strong{color:#e8eef7!important;font-size:12px}
.sr-page .sr-bottom-link small{color:#93a1b5!important;font-size:10px}
.sr-page .sr-bottom-link>svg{color:#fbad70}
.sr-page .sr-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:18px;background:rgba(3,7,14,.8);backdrop-filter:blur(7px);overflow-y:auto}
.sr-page .sr-modal{width:min(100%,650px);max-height:88vh;overflow-y:auto;padding:25px;background:#111a29!important;border:1px solid #344257!important;border-radius:16px;color:#e8eef7!important;box-shadow:0 25px 90px rgba(0,0,0,.5)}
.sr-page .sr-modal-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:17px}
.sr-page .sr-modal-header h2{margin:8px 0;color:#f4f7fc!important;font:800 20px Manrope,sans-serif}
.sr-page .sr-modal-header p{color:#93a1b5!important;font-size:11px;margin:0}
.sr-page .sr-close-button{display:grid;place-items:center;width:35px;height:35px;flex-shrink:0;border:1px solid #344257;border-radius:9px;background:#192538;color:#a8b5c8}
.sr-page .sr-modal-badges{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0 20px}
.sr-page .sr-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
.sr-page .sr-detail-item{display:flex;flex-direction:column;gap:7px;padding:13px;background:#0b1320!important;border:1px solid rgba(155,174,202,.15);border-radius:10px}
.sr-page .sr-detail-item span{color:#8191a7!important;font-size:10px}
.sr-page .sr-detail-item strong{color:#e8eef7!important;font-size:12px}
.sr-page .sr-detail-score{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:15px;margin:18px 0;border:1px solid rgba(249,115,22,.2);border-radius:10px;background:rgba(249,115,22,.07)}
.sr-page .sr-detail-score>div{display:flex;flex-direction:column;gap:5px}
.sr-page .sr-detail-score span{color:#e8eef7;font-size:12px;font-weight:750}
.sr-page .sr-detail-score small{color:#93a1b5;font-size:10px}
.sr-page .sr-detail-score strong{color:#fbad70;font-size:24px}
.sr-page .sr-detail-section,.sr-page .sr-detail-recommendation{margin-top:16px;padding:15px;border:1px solid var(--sr-border);border-radius:10px;background:#0b1320}
.sr-page .sr-detail-section h3,.sr-page .sr-detail-recommendation h3{display:flex;align-items:center;gap:8px;color:#eef3fa!important;font-size:12px;margin:0 0 9px}
.sr-page .sr-detail-section h3 svg{color:#fb923c}
.sr-page .sr-detail-recommendation h3 svg{color:#34d399}
.sr-page .sr-detail-section p,.sr-page .sr-detail-recommendation p{color:#a8b5c8!important;font-size:11px;line-height:1.8;margin:0}
.sr-page .sr-status-field{display:flex;flex-direction:column;gap:8px;margin-top:18px;color:#c6d1df;font-size:11px;font-weight:700}
.sr-page .sr-status-field select{height:42px;padding:0 12px;background:#0b1320!important;color:#e8eef7!important;border:1px solid #344257!important;border-radius:9px}
.sr-page .sr-modal-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:20px}
@media(max-width:1150px){.sr-page .sr-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sr-page .sr-filter-bar{grid-template-columns:repeat(3,minmax(0,1fr))}.sr-page .sr-search{grid-column:span 2}}
@media(max-width:800px){.sr-page .sr-summary-grid{grid-template-columns:1fr}.sr-page .sr-filter-bar{grid-template-columns:repeat(2,minmax(0,1fr))}.sr-page .sr-search{grid-column:span 2}.sr-page .sr-reset-button{width:100%}}
@media(max-width:600px){.sr-page{gap:18px}.sr-page .sr-header-actions{width:100%}.sr-page .sr-header-actions .dh-btn{flex:1}.sr-page .sr-stat-grid{gap:10px}.sr-page .sr-stat-card{padding:14px!important}.sr-page .sr-stat-copy>strong{font-size:25px}.sr-page .sr-severity-card,.sr-page .sr-priority-card,.sr-page .sr-register-card{padding:16px!important}.sr-page .sr-filter-bar{grid-template-columns:1fr}.sr-page .sr-search{grid-column:auto}.sr-page .sr-bottom-links{grid-template-columns:1fr}.sr-page .sr-detail-grid{grid-template-columns:1fr}.sr-page .sr-modal{padding:18px}.sr-page .sr-severity-row{grid-template-columns:8px 55px minmax(0,1fr) 20px;gap:8px}}
@media(prefers-reduced-motion:reduce){.sr-page *{transition:none!important}}
.sr-page .sr-badge.review {
  color: #93c5fd !important;
  background: rgba(59,130,246,.12);
  border-color: rgba(59,130,246,.25);
}

.sr-page .sr-severity-dot.review,
.sr-page .sr-progress-fill.review {
  background: #60a5fa;
}
  .sr-page .sr-backend-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 750;
}

.sr-page .sr-backend-status.active {
  color: #4ade80;
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.25);
}

.sr-page .sr-backend-status.inactive {
  color: #f87171;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.25);
}

.sr-page .sr-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

/* Original uploaded inspection image */
.sr-page .sr-original-image-section {
  margin: 16px 0 20px;
  padding: 15px;
  border: 1px solid var(--sr-border);
  border-radius: 11px;
  background: #0b1320;
}
.sr-page .sr-image-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 13px;
}
.sr-page .sr-image-heading h3 {
  margin: 0;
  color: #eef3fa;
  font-size: 13px;
}
.sr-page .sr-image-heading p {
  margin: 5px 0 0;
  color: #93a1b5;
  font-size: 10px;
}
.sr-page .sr-image-heading > span {
  padding: 6px 9px;
  border-radius: 7px;
  background: rgba(52, 211, 153, .1);
  color: #4adea6;
  font-size: 10px;
  white-space: nowrap;
}
.sr-page .sr-original-image {
  display: block;
  width: 100%;
  max-height: 380px;
  object-fit: contain;
  border-radius: 9px;
  background: #050a12;
}
.sr-page .sr-image-placeholder {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
  min-height: 150px;
  padding: 20px;
  border: 1px dashed #344257;
  border-radius: 9px;
  color: #93a1b5;
  font-size: 11px;
  text-align: center;
}
.sr-page .sr-image-error {
  color: #fb8b96;
}
.sr-page .sr-date-details {
  display: flex;
  flex-direction: column;
  gap: 5px;
  white-space: nowrap;
}
.sr-page .sr-date-details strong {
  color: #e8eef7;
  font-size: 11px;
}
.sr-page .sr-date-details small {
  color: #93a1b5;
  font-size: 10px;
}
.sr-page .sr-description-list {
  display: flex;
  flex-direction: column;
  gap: 11px;
  margin: 0;
  padding-left: 20px;
  color: #a8b5c8;
  font-size: 11px;
  line-height: 1.8;
}
.sr-page .sr-description-list li {
  padding-left: 4px;
}
.sr-page .sr-description-list li::marker {
  color: #fb923c;
}
.sr-page .sr-date strong {
  color: #e8eef7;
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;
}

.sr-page .sr-description-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px;
  margin-bottom: 17px;
  background: #172235;
  border: 1px solid #344257;
  border-radius: 9px;
}

.sr-page .sr-description-summary span {
  color: #a8b5c8;
  font-size: 11px;
}

.sr-page .sr-description-summary strong {
  color: #fbad70;
  font-size: 19px;
}

.sr-page .sr-detection-group {
  margin-top: 17px;
}

.sr-page .sr-detection-group h4 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 10px;
  color: #e8eef7;
  font-size: 11px;
}

.sr-page .sr-detection-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sr-page .sr-detection-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 12px;
  background: #172235;
  border: 1px solid rgba(155,174,202,.13);
  border-radius: 8px;
}

.sr-page .sr-detection-item > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.sr-page .sr-detection-item strong {
  color: #e8eef7;
  font-size: 11px;
}

.sr-page .sr-detection-item small {
  color: #8191a7;
  font-size: 10px;
}

.sr-page .sr-detection-item > span {
  color: #fbad70;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

.sr-page .sr-missing-ppe h4 {
  color: #fb8b96;
}

.sr-page .sr-missing-ppe .sr-detection-item {
  background: rgba(244,63,94,.07);
  border-color: rgba(244,63,94,.2);
}

.sr-page .sr-missing-ppe .sr-detection-item > span {
  color: #fb8b96;
}
.sr-page .sr-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid var(--sr-border);
  color: #93a1b5;
  font-size: 11px;
}

.sr-page .sr-pagination strong {
  color: #e8eef7;
}

.sr-page .sr-pagination-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sr-page .sr-pagination-controls button {
  padding: 8px 12px;
  border: 1px solid #344257;
  border-radius: 7px;
  background: #172235;
  color: #e8eef7;
  font-size: 10px;
  font-weight: 700;
}

.sr-page .sr-pagination-controls button:hover:not(:disabled) {
  border-color: #f97316;
  color: #fbad70;
}

.sr-page .sr-pagination-controls button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sr-page .sr-pagination-controls span {
  color: #a8b5c8;
  font-size: 10px;
}

@media (max-width: 600px) {
  .sr-page .sr-pagination {
    align-items: flex-start;
    flex-direction: column;
  }

  .sr-page .sr-pagination-controls {
    width: 100%;
    justify-content: space-between;
  }
}
      `}</style>
      <div className="dh-page-header sr-header">
        <div>
          <div className="dh-eyebrow">
            <ShieldAlert size={15} />
            CONSTRUCTION RISK MONITORING
          </div>
          <h1>Site Risks</h1>
          <p>
            Review identified hazards, prioritize risk levels, and track
            corrective actions across your construction sites.
          </p>
        </div>

        <div className="sr-header-actions">
          <button
            type="button"
            className="dh-btn dh-btn-secondary"
            onClick={exportRisks}
          >
            <Download size={16} />
            Export CSV
          </button>

          <Link
            to="/dashboard/safety-check"
            className="dh-btn dh-btn-primary"
          >
            <ShieldCheck size={16} />
            New inspection
          </Link>
        </div>
      </div>
      {loading && (
        <div className="sr-notice">
          <RefreshCw size={17} />
          Loading inspection records from backend...
        </div>
      )}

      {error && (
        <div className="sr-notice" role="alert">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      {notice && (
        <div className="sr-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="sr-stat-grid">
        <StatCard
          label="Total risks"
          value={stats.total}
          description="Recorded risk items"
          icon={<Target size={20} />}
          tone="blue"
        />
        <StatCard
          label="Critical risks"
          value={stats.critical}
          description="Require urgent review"
          icon={<ShieldAlert size={20} />}
          tone="red"
        />
        <StatCard
          label="High risks"
          value={stats.high}
          description="Prioritize corrective actions"
          icon={<TrendingUp size={20} />}
          tone="orange"
        />
        <StatCard
          label="Open risks"
          value={stats.open}
          description="Awaiting action"
          icon={<Clock3 size={20} />}
          tone="purple"
        />
      </div>

      <div className="sr-summary-grid">
        <section className="dh-card sr-severity-card">
          <div className="sr-card-heading">
            <div>
              <h2>Risk severity overview</h2>
              <p>Unresolved risks grouped by severity</p>
            </div>
            <ShieldCheck size={20} />
          </div>

          <div className="sr-severity-list">
            {["Critical", "High", "Medium", "Low", "Needs Review"].map((severity) => {
              const count = risks.filter(
                (risk) =>
                  risk.severity === severity && risk.status !== "Resolved"
              ).length;

              const activeCount = Math.max(
                1,
                risks.filter((risk) => risk.status !== "Resolved").length
              );

              return (
                <button
                  type="button"
                  key={severity}
                  className={`sr-severity-row ${
                    severityFilter === severity ? "selected" : ""
                  }`}
                  onClick={() =>
                    setSeverityFilter((current) =>
                      current === severity ? ALL : severity
                    )
                  }
                  aria-pressed={severityFilter === severity}
                >
                  <span
                    className={`sr-severity-dot ${severityStyles[severity]}`}
                  />
                  <span className="sr-severity-label">{severity}</span>
                  <span className="sr-progress-track">
                    <span
                      className={`sr-progress-fill ${severityStyles[severity]}`}
                      style={{
                        width: `${(count / activeCount) * 100}%`,
                      }}
                    />
                  </span>
                  <strong>{count}</strong>
                </button>
              );
            })}
          </div>

          <div className="sr-summary-footer">
            <CheckCircle2 size={16} />
            <span>{stats.resolved} risk(s) marked resolved</span>
          </div>
        </section>

        <section className="dh-card sr-priority-card">
          <div className="sr-card-heading">
            <div>
              <h2>Needs attention</h2>
              <p>Highest-scoring unresolved risks</p>
            </div>
            <AlertTriangle size={20} />
          </div>

          {risks
            .filter(
              (risk) => risk.status !== "Resolved" && risk.score >= 12
            )
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map((risk) => (
              <button
                type="button"
                key={risk.id}
                className="sr-priority-item"
                onClick={() => setSelectedRisk(risk)}
              >
                <span
                  className={`sr-priority-icon ${severityStyles[risk.severity]}`}
                >
                  <AlertTriangle size={17} />
                </span>
                <span className="sr-priority-copy">
                  <strong>{risk.title}</strong>
                  <small>
                    {risk.project} · {risk.id}
                  </small>
                </span>
                <span className="sr-priority-score">{risk.score}/100</span>
              </button>
            ))}

          {risks.filter(
            (risk) => risk.status !== "Resolved" && risk.score >= 12
          ).length === 0 && (
            <div className="sr-empty-priority">
              <CheckCircle2 size={24} />
              <strong>No high-priority items</strong>
              <span>No unresolved risks have a score of 12 or above.</span>
            </div>
          )}

          <Link to="/dashboard/risk-workspace" className="sr-workspace-link">
            Open risk workspace <ChevronRight size={15} />
          </Link>
        </section>
      </div>

      <section className="dh-card sr-register-card">
        <div className="sr-register-heading">
          <div>
            <h2>Risk register</h2>
            <p>Search, filter, and review reported hazards.</p>
          </div>
          <span className="sr-count-pill">
            {filteredRisks.length} result(s)
          </span>
        </div>

        <div className="sr-filter-bar">
          <div className="sr-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search risks, projects, locations..."
              aria-label="Search site risks"
            />
          </div>

          <div className="sr-filter-select-wrap">
            <Filter size={15} />
            <select
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value)}
              aria-label="Filter by severity"
            >
              <option value={ALL}>All severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="Needs Review">Needs Review</option>
            </select>
          </div>

          <select
            className="sr-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value={ALL}>All statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            className="sr-select sr-project-select"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
          >
            <option value={ALL}>All projects</option>
            {projects.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
          </select>

          <select
            className="sr-select"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            aria-label="Sort risks"
          >
            <option value="score">Highest score</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Name A–Z</option>
          </select>

          <button
            type="button"
            className="sr-reset-button"
            onClick={clearFilters}
            title="Reset all filters"
            aria-label="Reset filters"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        <div className="sr-table-scroll">
          <table className="sr-table">
            <thead>
              <tr>
                <th>Risk details</th>
                <th>Project</th>
                <th>Severity</th>
                <th>Score</th>
                <th>Status</th>
                <th>Reported at</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRisks.map((risk) => (
                <tr key={risk.id}>
                  <td>
                    <div className="sr-risk-cell">
                      <strong>{risk.title}</strong>
                      <small>{risk.id}</small>
                    </div>
                  </td>
                  <td>
                    <div className="sr-project-cell">
                      <strong>{risk.project}</strong>

                      {risk.projectCode && (
                        <small>Code: {risk.projectCode}</small>
                      )}

                      {risk.projectAddress && (
                        <small>
                          <MapPin size={11} style={{ display: "inline" }} />
                          {" "}{risk.projectAddress}
                        </small>
                      )}
                    </div>
                  </td>

                  <td>
                    <span
                      className={`sr-badge ${severityStyles[risk.severity]}`}
                    >
                      {risk.severity}
                    </span>
                  </td>
                  <td>
                    <div className="sr-score-cell">
                      <strong>{risk.score}</strong>
                      <span>/100</span>
                      <small>Rule-based hazard score</small>
                    </div>
                  </td>
                  <td>
                    <span className={`sr-status ${statusStyles[risk.status]}`}>
                      {risk.status}
                    </span>
                  </td>
                  <td className="sr-date">
                    <strong>{formatReportedAt(risk.reportedAt)}</strong>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="sr-view-button"
                      onClick={() => setSelectedRisk(risk)}
                    >
                      View <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && !error && filteredRisks.length === 0 && (
            <div className="sr-empty-state">
              <Search size={27} />
              <strong>No matching risks</strong>
              <span>Try changing your search terms or filters.</span>
              <button
                type="button"
                className="dh-btn dh-btn-secondary"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
        
        <div className="sr-pagination">
          <span>
            Showing <strong>{firstRecord}-{lastRecord}</strong> of{" "}
            <strong>{filteredRisks.length}</strong> records
          </span>

          <div className="sr-pagination-controls">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
            >
              Previous
            </button>

            <span>
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <div className="sr-bottom-links">
        <Link to="/dashboard/safety-check" className="sr-bottom-link">
          <span className="sr-bottom-icon">
            <ShieldCheck size={19} />
          </span>

          <span>
            <strong>Run a safety inspection</strong>
            <small>Analyze a construction-site image</small>
          </span>

          <ChevronRight size={17} />
        </Link>

        <Link
          to="/dashboard/history"
          className="sr-bottom-link"
        >
          <span className="sr-bottom-icon">
            <Clock3 size={19} />
          </span>

          <span>
            <strong>Inspection History</strong>
            <small>View previous inspections and their reports</small>
          </span>

          <ChevronRight size={17} />
        </Link>
      </div>

      {selectedRisk && (
        <div
          className="sr-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedRisk(null);
          }}
        >
          <section
            className="sr-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sr-modal-title"
          >
            <div className="sr-modal-header">
              <div>
                <span className="dh-eyebrow">{selectedRisk.id}</span>
                <h2 id="sr-modal-title">{selectedRisk.title}</h2>
                <p>{selectedRisk.project}</p>
              </div>
              <button
                type="button"
                className="sr-close-button"
                aria-label="Close risk details"
                onClick={() => setSelectedRisk(null)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="sr-modal-badges">
              <span
                className={`sr-badge ${severityStyles[selectedRisk.severity]}`}
              >
                {selectedRisk.severity} severity
              </span>
              <span
                className={`sr-status ${statusStyles[selectedRisk.status]}`}
              >
                {selectedRisk.status}
              </span>
            </div>

            <div className="sr-original-image-section">
              <div className="sr-image-heading">
                <div>
                  <h3>Original inspection image</h3>
                  <p>Image uploaded by the user in Safety Check</p>
                </div>
                  <span>Original upload</span>
              </div>

              {imageLoading && (
                <div className="sr-image-placeholder">
                  <RefreshCw size={20} />
                  Loading original inspection image...
                </div>
              )}

              {imageError && (
                <div className="sr-image-placeholder sr-image-error">
                  <AlertTriangle size={20} />
                  {imageError}
                </div>
              )}

              {!imageLoading && !imageError && originalImageUrl && (
                <img
                  src={originalImageUrl}
                  alt={`Original uploaded inspection: ${selectedRisk.title}`}
                  className="sr-original-image"
                />
              )}
            </div>

            <div className="sr-detail-grid">
              <Detail
                label="Inspection name"
                value={selectedRisk.title}
              />
              <Detail
                label="Project name"
                value={selectedRisk.project}
              />
              <Detail
                label="Project code"
                value={selectedRisk.projectCode}
              />
              <Detail
                label="Project location"
                value={selectedRisk.projectAddress}
              />
              <Detail
                label="Reported at"
                value={formatReportedAt(selectedRisk.reportedAt)}
              />
              <Detail
                label="Total detected objects"
                value={selectedRisk.totalDetections}
              />
            </div>

            <div className="sr-detail-score">
              <div>
                <span>Overall risk score</span>
                <small>Calculated from identified hazard severities</small>
              </div>
              <strong>{selectedRisk.score}/100</strong>
            </div>

            <div className="sr-detail-section">
              <h3>
                <AlertTriangle size={16} />
                Risk description
              </h3>

              <div className="sr-description-summary">
                <span>Total detected objects</span>
                <strong>{selectedRisk.descriptionPoints.total}</strong>
              </div>

              <div className="sr-detection-group">
                <h4>Detected objects</h4>

                {selectedRisk.descriptionPoints.objects.length > 0 ? (
                  <div className="sr-detection-list">
                    {selectedRisk.descriptionPoints.objects.map((item) => (
                      <div className="sr-detection-item" key={item.className}>
                        <div>
                          <strong>{item.label}</strong>
                          <small>
                            {item.averageConfidence !== null
                              ? `Average confidence: ${item.averageConfidence.toFixed(1)}%`
                              : "Confidence unavailable"}
                          </small>
                        </div>

                        <span>× {item.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>No general objects were detected.</p>
                )}
              </div>

              <div className="sr-detection-group sr-missing-ppe">
                <h4>
                  <AlertTriangle size={14} />
                  Missing PPE
                </h4>

                {selectedRisk.descriptionPoints.missingPPE.length > 0 ? (
                  <div className="sr-detection-list">
                    {selectedRisk.descriptionPoints.missingPPE.map((item) => (
                      <div className="sr-detection-item" key={item.className}>
                        <div>
                          <strong>{item.label}</strong>
                          <small>
                            {item.averageConfidence !== null
                              ? `Average confidence: ${item.averageConfidence.toFixed(1)}%`
                              : "Confidence unavailable"}
                          </small>
                        </div>

                        <span>× {item.count}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>No missing PPE detections were recorded.</p>
                )}
              </div>
            </div>

            {selectedRisk.notes && (
              <div className="sr-detail-section">
                <h3>
                  <MapPin size={16} />
                  Inspection notes
                </h3>

                <p>{selectedRisk.notes}</p>
              </div>
            )}

            <div className="sr-detail-recommendation">
              <h3>
                <ShieldCheck size={16} />
                Suggested corrective action
              </h3>
              <p>{selectedRisk.recommendation}</p>
            </div>

            <label className="sr-status-field">
              <span>Update risk status</span>

              <select
                value={selectedRisk.status}
                disabled={updatingStatus}
                onChange={(event) =>
                  updateStatus(selectedRisk.id, event.target.value)
                }
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>

              {updatingStatus && <small>Saving status...</small>}
            </label>

            <div className="sr-modal-actions">
              <button
                type="button"
                className="dh-btn dh-btn-secondary"
                onClick={() => setSelectedRisk(null)}
              >
                Close
              </button>

              {selectedRisk.status !== "Resolved" && (
                <button
                  type="button"
                  className="dh-btn dh-btn-primary"
                  onClick={() => updateStatus(selectedRisk.id, "Resolved")}
                >
                  <CheckCircle2 size={16} />
                  Mark resolved
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, description, icon, tone }) {
  return (
    <div className="dh-card sr-stat-card">
      <span className={`sr-stat-icon ${tone}`}>{icon}</span>
      <div className="sr-stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
      <span className="sr-stat-trend">
        {tone === "red" || tone === "orange" ? (
          <ArrowUpRight size={16} />
        ) : (
          <ArrowDownRight size={16} />
        )}
      </span>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="sr-detail-item">
      <span>{label}</span>
      <strong>
        {value !== null && value !== undefined && value !== ""
          ? value
          : "Not recorded"}
      </strong>
    </div>
  );
}

function csvCell(value) {
  const safe = String(value ?? "");
  return `"${safe.replace(/"/g, '""')}"`;
}

function parseRiskDate(value) {
  if (!value) return null;

  let normalized = String(value).trim();

  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(normalized)) {
    normalized += "Z";
  }

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatReportedAt(value) {
  const date = parseRiskDate(value);

  if (!date) return "Not recorded";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}