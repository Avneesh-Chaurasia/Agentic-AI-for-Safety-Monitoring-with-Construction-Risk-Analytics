import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  FileText,
  MapPin,
  ShieldCheck,
  RefreshCw,
  Printer,
  Image as ImageIcon,
  AlertTriangle,
} from "lucide-react";

import {
  getAgentExecutionReport,
  getAgentExecutionDetails,
} from "../../services/agentStudioApi";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8001"
).replace(/\/$/, "");

const AGENTS = [
  { id: "safety", label: "Safety Assessment" },
  { id: "risk_assessment", label: "Risk Assessment" },
  { id: "compliance", label: "Compliance Review" },
  { id: "insurance", label: "Insurance Review" },
];

function firstAvailable(...values) {
  return values.find((value) => {
    if (value === undefined || value === null || value === "") {
      return false;
    }

    if (Array.isArray(value)) {
      return value.length > 0;
    }

    if (typeof value === "object") {
      return Object.keys(value).length > 0;
    }

    return true;
  });
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function formatLabel(value) {
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function hasContent(value) {
  if (value === null || value === undefined || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function severityClass(value) {
  const level = String(value || "").toLowerCase();

  if (level === "critical" || level === "high") return "report-severity-high";
  if (level === "medium") return "report-severity-medium";
  if (level === "low") return "report-severity-low";

  return "report-severity-default";
}

function normalizeFindingKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function getFindingTitle(finding) {
  const name =
    finding.hazard ||
    finding.title ||
    finding.detected_class ||
    finding.class_name ||
    "Safety Finding";

  const labels = {
    no_helmet: "Missing Helmet",
    no_vest: "Missing Safety Vest",
    no_gloves: "Missing Safety Gloves",
    no_boots: "Missing Safety Boots",
    no_mask: "Missing Safety Mask",
    no_goggle: "Missing Safety Goggles",
    helmet: "Helmet",
    vest: "Safety Vest",
    gloves: "Safety Gloves",
    boots: "Safety Boots",
    mask: "Safety Mask",
    goggles: "Safety Goggles",
  };

  return labels[normalizeFindingKey(name)] || formatLabel(name);
}

function buildImageSafetyFindings(imageAssessments, hazards) {
  return imageAssessments.map((assessment, imageIndex) => {
    const imageFindings = asArray(assessment.image_findings);

    const findings = imageFindings.map((finding, findingIndex) => {
      const findingKey = normalizeFindingKey(
        finding.detected_class ||
        finding.class_name ||
        finding.hazard
      );

      const matchingHazard = hazards.find((hazard) => {
        const hazardKey = normalizeFindingKey(
          hazard.detected_class ||
          hazard.class_name ||
          hazard.hazard
        );

        return hazardKey === findingKey;
      });

      return {
        id: `${imageIndex}-${findingIndex}`,

        title: getFindingTitle(finding),

        severity:
          finding.severity ||
          matchingHazard?.severity ||
          "Review",

        description:
          finding.description ||
          matchingHazard?.description ||
          "Potential safety issue detected. Site verification is recommended.",

        detectionCount:
          finding.detection_count ??
          null,
      };
    });

    return {
      imageNumber: imageIndex + 1,
      filename: assessment.filename || `Image ${imageIndex + 1}`,
      findings,
    };
  });
}

function groupDuplicateAlerts(alerts) {
  const grouped = new Map();

  alerts.forEach((alert) => {
    const title =
      alert.title ||
      alert.message ||
      alert.alert_type ||
      "Untitled Alert";

    const description = alert.description || "";

    const severity = alert.severity || alert.priority || "Notice";

    const normalize = (value) =>
      String(value).trim().toLowerCase().replace(/\s+/g, " ");

    const key = [
      normalize(title),
      normalize(description),
      normalize(severity),
    ].join("|");

    if (!grouped.has(key)) {
      grouped.set(key, {
        ...alert,
        title,
        description,
        severity,
        occurrences: 0,
      });
    }

    grouped.get(key).occurrences += 1;
  });

  return Array.from(grouped.values());
}

const PPE_LABELS = {
  no_helmet: "Missing Helmet",
  no_vest: "Missing Safety Vest",
  no_mask: "Missing Safety Mask",
  no_goggle: "Missing Safety Goggles",
  no_gloves: "Missing Safety Gloves",
  no_boots: "Missing Safety Boots",
};

const SEVERITY_RANK = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  review: 0,
};

function normalizeViolation(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function getHighestSeverity(current, incoming) {
  const currentRank =
    SEVERITY_RANK[String(current || "").toLowerCase()] ?? -1;

  const incomingRank =
    SEVERITY_RANK[String(incoming || "").toLowerCase()] ?? -1;

  return incomingRank > currentRank ? incoming : current;
}

function buildUniqueComplianceViolations(requirements) {
  const grouped = new Map();

  requirements.forEach((requirement, requirementIndex) => {
    const evidenceItems = Array.isArray(requirement.evidence)
      ? requirement.evidence
      : requirement.evidence
        ? [requirement.evidence]
        : [];

    evidenceItems.forEach((evidence) => {
      const hazard =
        evidence.hazard ||
        evidence.title ||
        evidence.detected_class ||
        evidence.class_name ||
        "Unspecified Violation";

      const category =
        evidence.category ||
        requirement.category ||
        "General Safety";

      const key = [
        normalizeViolation(hazard),
        normalizeViolation(category),
      ].join("|");

      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          title: formatLabel(hazard),
          category: formatLabel(category),
          severity: evidence.severity || "Review",
          description: evidence.description || "",
          recommendation:
            evidence.recommendation ||
            requirement.recommendation ||
            "",
          confidence: Number(evidence.confidence) || 0,
          evidenceCount: 0,
          relatedRequirements: [],
        });
      }

      const violation = grouped.get(key);

      violation.evidenceCount += 1;

      violation.severity = getHighestSeverity(
        violation.severity,
        evidence.severity
      );

      violation.confidence = Math.max(
        violation.confidence,
        Number(evidence.confidence) || 0
      );

      if (!violation.description && evidence.description) {
        violation.description = evidence.description;
      }

      if (!violation.recommendation) {
        violation.recommendation =
          evidence.recommendation ||
          requirement.recommendation ||
          "";
      }

      const requirementReference = {
        id: requirement.requirement_id ?? requirement.id ?? requirementIndex + 1,
        name:
          requirement.requirement ||
          requirement.requirement_name ||
          requirement.title ||
          `Requirement ${requirementIndex + 1}`,
      };

      const alreadyLinked = violation.relatedRequirements.some(
        (item) => String(item.id) === String(requirementReference.id)
      );

      if (!alreadyLinked) {
        violation.relatedRequirements.push(requirementReference);
      }
    });
  });

  return Array.from(grouped.values());
}

function groupSafetyFindings(imageAssessments, hazards, crossImageIdentityAvailable) {
  const grouped = new Map();

  // Prefer grouped image findings from hazard_detection.py.
  const imageFindings = imageAssessments.flatMap((assessment, index) =>
    asArray(assessment.image_findings).map((finding) => ({
      ...finding,
      image_index: assessment.image_index ?? index,
    }))
  );

  const sourceFindings = imageFindings.length ? imageFindings : hazards;

  sourceFindings.forEach((finding) => {
    const className = String(
      finding.detected_class || finding.hazard || finding.title || ""
    ).toLowerCase().replace(/\s+/g, "_");

    const label =
      PPE_LABELS[className] ||
      finding.hazard ||
      finding.title ||
      formatLabel(className || "Other Finding");

    const key = className || label.toLowerCase();

    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        title: label,
        severity: finding.severity || "Review",
        description: finding.description || finding.exposure || "",
        recommendation: finding.recommendation || "",
        workerIdsByImage: new Map(),
        affectedWorkers: 0,
        unverifiedDetections: 0,
        detectionCount: 0,
        imageCount: 0,
      });
    }

    const group = grouped.get(key);

    group.detectionCount += Number(finding.detection_count || 1);
    group.unverifiedDetections += Number(
      finding.unverified_violation_detections || 0
    );

    const imageKey = String(finding.image_index ?? 0);

    if (!group.workerIdsByImage.has(imageKey)) {
      group.workerIdsByImage.set(imageKey, new Set());
    }

    const workerIds = asArray(finding.worker_ids);

    workerIds.forEach((workerId) => {
      group.workerIdsByImage.get(imageKey).add(String(workerId));
    });

    // Fallback for a verified, already-grouped finding.
    if (
      !workerIds.length &&
      finding.worker_count_verified === true &&
      Number(finding.affected_workers) > 0
    ) {
      group.workerIdsByImage
        .get(imageKey)
        .add(`verified-count-${group.key}-${imageKey}-${group.detectionCount}`);
    }

    if (finding.recommendation && !group.recommendation) {
      group.recommendation = finding.recommendation;
    }

    if (finding.description && !group.description) {
      group.description = finding.description;
    }

    if (finding.severity) {
      group.severity = finding.severity;
    }
  });

  return Array.from(grouped.values()).map((group) => {
    const imageWorkerCounts = Array.from(
      group.workerIdsByImage.values()
    ).map((ids) => ids.size);

    const totalVerifiedImageWorkers = imageWorkerCounts.reduce(
      (total, count) => total + count,
      0
    );

    const affectedWorkers =
      imageWorkerCounts.length <= 1 || crossImageIdentityAvailable
        ? totalVerifiedImageWorkers
        : null;

    return {
      ...group,
      affectedWorkers,
      imageWorkerInstances: totalVerifiedImageWorkers,
      imageCount: imageWorkerCounts.length,
      workerIdsByImage: undefined,
    };
  });
}
/* -------------------------------------------------------
   RECURSIVE REPORT VALUE
------------------------------------------------------- */
function ReportValue({ value }) {
  if (value === null || value === undefined || value === "") {
    return <span className="report-muted">Not available</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span className={value ? "report-positive" : "report-warning"}>
        {value ? "Yes" : "No"}
      </span>
    );
  }

  if (typeof value === "number" || typeof value === "string") {
    return <span className="report-break">{String(value)}</span>;
  }

  if (Array.isArray(value)) {
    if (!value.length) {
      return <span className="report-muted">No records available</span>;
    }

    return (
      <div className="report-value-list">
        {value.map((item, index) => (
          <div key={index} className="report-value-item">
            {typeof item === "object" && item !== null ? (
              <ReportValue value={item} />
            ) : (
              <span>{String(item)}</span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="report-value-grid">
      {Object.entries(value).map(([key, item]) => (
        <div key={key} className="report-value-card">
          <p className="report-value-label">{formatLabel(key)}</p>
          <div className="report-value-content">
            <ReportValue value={item} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------
   AUTHENTICATED IMAGE
------------------------------------------------------- */
function AuthenticatedImage({ executionId, index, type, filename }) {
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState(false);
  
  useEffect(() => {
    let objectUrl = null;
    let cancelled = false;

    const controller = new AbortController();

    const loadImage = async () => {
        try {
        const token =
            localStorage.getItem("constructsafe_access_token") ||
            sessionStorage.getItem("constructsafe_access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/agent-studio/executions/${encodeURIComponent(
            executionId
            )}/images/${index}/${type}`,
            {
            headers: token
                ? { Authorization: `Bearer ${token}` }
                : {},
            signal: controller.signal,
            }
        );

        if (!response.ok) {
            throw new Error(`Image request failed: ${response.status}`);
        }

        const blob = await response.blob();

        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
        } catch (err) {
        if (err.name !== "AbortError" && !cancelled) {
            setError(true);
        }
        }
    };

    setImageUrl("");
    setError(false);

    loadImage();

    return () => {
        cancelled = true;
        controller.abort();

        if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        }
    };
  }, [executionId, index, type]);

  if (error) {
    return (
      <div className="report-image-placeholder">
        <ImageIcon size={26} />
        <span>Image unavailable</span>
      </div>
    );
  }

  if (!imageUrl) {
    return (
      <div className="report-image-placeholder">
        <Loader2 className="animate-spin" size={25} />
        <span>Loading image...</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={`${type} inspection - ${filename || `Image ${index + 1}`}`}
      className="report-inspection-image"
    />
  );
}

/* -------------------------------------------------------
   REPORT SECTION
------------------------------------------------------- */

function ReportSection({ number, title, children }) {
  return (
    <section className="report-section">
      <div className="report-section-heading">
        <span className="report-section-number">{number}</span>
        <h2>{title}</h2>
      </div>

      <div className="report-section-content">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------
   METADATA CARD
------------------------------------------------------- */

function MetadataCard({ label, value }) {
  return (
    <div className="report-meta-card">
      <span className="report-meta-label">{label}</span>
      <strong className="report-meta-value">{String(value)}</strong>
    </div>
  );
}

/* -------------------------------------------------------
   MAIN REPORT PAGE
------------------------------------------------------- */

export default function AgentExecutionReport() {
  const { executionId } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [execution, setExecution] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* LOAD REPORT */

  const loadReport = useCallback(async () => {
    if (!executionId) {
      setError("Execution ID is missing.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [reportResult, executionResult] = await Promise.all([
        getAgentExecutionReport(executionId),
        getAgentExecutionDetails(executionId),
      ]);

      if (!reportResult?.inspection_report) {
        throw new Error("Inspection report is not available.");
      }

      console.log("AGENT REPORT RESPONSE:", reportResult);
      console.log("EXECUTION DETAILS:", executionResult);

      console.log(
        "SAFETY SUMMARY:",
        reportResult?.inspection_report?.sections?.safety_summary
      );
      console.log(
        "HAZARD RECORDS:",
        reportResult?.inspection_report?.sections?.safety_summary?.hazards
      );

      console.table(
        (reportResult?.inspection_report?.sections?.safety_summary?.hazards || []).map(
          (h, index) => ({
            index,
            ...h,
          })
        )
      );
      const safety =
        reportResult?.inspection_report?.sections?.safety_summary;

      console.log(
        "FULL HAZARD DATA:",
        JSON.stringify(safety?.hazards, null, 2)
      );
      setReport(reportResult);
      setExecution(executionResult);
    } catch (err) {
      setError(err.message || "Unable to load inspection report.");
    } finally {
      setLoading(false);
    }
  }, [executionId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  /* PREPARE REPORT DATA */

  const prepared = useMemo(() => {
    if (!report) return null;

    const inspection = asObject(report.inspection_report);
    const workflow = asObject(report.workflow_results);
    const sections = asObject(inspection.sections);

    const selectedAgents = asArray(
      firstAvailable(
        execution?.selected_agents,
        inspection.selected_agents,
        report.selected_agents
      )
    );

    const selectedAgentIds = new Set(
      selectedAgents
        .map((agent) =>
          typeof agent === "string" ? agent : agent?.id
        )
        .filter(Boolean)
    );

    const includeSafety = selectedAgentIds.has("safety");
    const includeRisk = selectedAgentIds.has("risk_assessment");
    const includeCompliance = selectedAgentIds.has("compliance");
    const includeInsurance = selectedAgentIds.has("insurance");

    const overview = asObject(inspection.inspection_overview);

    const detection = asObject(
      firstAvailable(
        sections.detection_summary,
        inspection.detection_summary,
        execution?.detection_summary,
        workflow.detection_agent
      )
    );

    const detections = asArray(
      firstAvailable(
        detection.detections,
        detection.general_detection?.detections,
        []
      )
    );

    const safety = asObject(
      firstAvailable(
        sections.safety_summary,
        workflow.hazard_analysis,
        workflow.safety_agent
      )
    );

    const safetySummary = asObject(
      firstAvailable(
        safety.overall_summary,
        safety
      )
    );

    const workerStats = {
      total: firstAvailable(
        safetySummary.total_worker_instances,
        safety.workers_detected,
        0
      ),
      withViolations: firstAvailable(
        safetySummary.workers_with_violations,
        safety.workers_with_violations,
        0
      ),
      withoutViolations: firstAvailable(
        safetySummary.workers_without_detected_violations,
        safety.workers_without_detected_violations
      ),
      unverified: firstAvailable(
        safetySummary.unverified_violation_detections,
        safety.unverified_violation_detections,
        0
      ),
      fullyVerified: firstAvailable(
        safetySummary.worker_count_fully_verified,
        safety.worker_count_fully_verified,
        false
      ),
    };

    const ppeViolationCounts = asObject(
      firstAvailable(
        safetySummary.ppe_violation_counts,
        safety.ppe_violation_counts,
        {}
      )
    );

    const imageAssessments = asArray(safety.image_assessments);
    const crossImageIdentityAvailable =
      safety.cross_image_identity_available === true;

    const groupedSafetyFindings = groupSafetyFindings(
      imageAssessments,
      asArray(safety.hazards),
      crossImageIdentityAvailable
    );

    const risk = asObject(
      firstAvailable(
        sections.risk_assessment,
        workflow.risk_assessment
      )
    );

    const compliance = asObject(
      firstAvailable(
        sections.compliance_assessment,
        workflow.compliance_agent
      )
    );
    const evaluatedRequirements = asArray(
      compliance.evaluated_requirements
    );
    const uniqueComplianceViolations =
      buildUniqueComplianceViolations(evaluatedRequirements);
    const cleanEvaluatedRequirements = evaluatedRequirements.map(
      ({ evidence, ...requirement }) => requirement
    );
    const insurance = asObject(
      firstAvailable(
        sections.insurance_assessment,
        workflow.insurance_agent
      )
    );

    const alerts = asObject(
      firstAvailable(
        sections.alert_summary,
        workflow.alert_generation_agent
      )
    );

    const siteRisk = asObject(
      firstAvailable(
        sections.site_risk_summary,
        workflow.site_risk_agent
      )
    );

    const recommendations = asArray(
      firstAvailable(
        inspection.consolidated_recommendations,
        sections.consolidated_recommendations,
        []
      )
    );

    const originalImages = asArray(report.original_images);
    const annotatedImages = asArray(report.annotated_images);
    const ppeImages = asArray(report.ppe_images);

    const imageCount = Math.max(
        Number(execution?.image_count) || 0,
        Number(report.image_count) || 0,
        originalImages.length,
        annotatedImages.length,
        ppeImages.length
    );

    const imageItems = Array.from(
      { length: Math.max(imageCount, originalImages.length) },
      (_, index) => ({
        index: originalImages[index]?.index ?? index,
        filename:
          originalImages[index]?.filename ||
          annotatedImages[index]?.filename ||
          ppeImages[index]?.filename ||
          `Inspection Image ${index + 1}`,
        original: Boolean(originalImages[index]),
        annotated: Boolean(annotatedImages[index]),
        ppe: Boolean(ppeImages[index]),
      })
    );

    const location = firstAvailable(
      execution?.location,
      report.location,
      overview.location,
      "Location not specified"
    );

    const executionName = firstAvailable(
      execution?.execution_name,
      report.execution_name,
      "Construction Site Inspection"
    );

    const executionMode = firstAvailable(
      execution?.execution_mode,
      report.execution_mode,
      "Custom"
    );

    const executionStatus = firstAvailable(
      execution?.status,
      report.status,
      "Completed"
    );

    const generatedAt = firstAvailable(
      inspection.generated_at,
      report.generated_at,
      execution?.completed_at,
      execution?.created_at
    );

    return {
      inspection,
      overview,
      evaluatedRequirements,
      cleanEvaluatedRequirements,
      uniqueComplianceViolations,
      selectedAgentIds,
      includeSafety,
      includeRisk,
      includeCompliance,
      includeInsurance,
      detection,
      detections,
      safety,
      workerStats,
      ppeViolationCounts,
      imageAssessments,
      risk,
      compliance,
      insurance,
      alerts,
      siteRisk,
      recommendations,
      imageItems,
      location,
      executionName,
      executionMode,
      executionStatus,
      generatedAt,
      imageCount,
      groupedSafetyFindings,
      projectName: firstAvailable(
        execution?.project_name,
        overview.project_name,
        overview.project,
        "Project not specified"
      ),
    };
  }, [report, execution]);

  /* LOADING STATE */
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="animate-spin mb-3" size={34} />
        <p>Loading inspection report...</p>
      </div>
    );
  }

  /* ERROR STATE */
  if (error || !prepared) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 bg-slate-950">
        <AlertCircle size={38} className="text-red-400 mb-3" />

        <h2 className="text-xl font-semibold text-white">
          Unable to open report
        </h2>

        <p className="text-slate-400 mt-2 max-w-lg">
          {error || "The report data could not be loaded."}
        </p>

        <button onClick={loadReport} className="mt-5 report-retry-btn">
          <RefreshCw size={16} />
          Try again
        </button>

        <button
          onClick={() => navigate("/agent-studio/history")}
          className="mt-3 text-blue-400"
        >
          Back to Execution History
        </button>
      </div>
    );
  }

  /* REPORT VALUES */
  const {
    inspection,
    evaluatedRequirements,
    cleanEvaluatedRequirements,
    uniqueComplianceViolations,
    selectedAgentIds,
    includeSafety,
    includeRisk,
    includeCompliance,
    includeInsurance,
    detection,
    detections,
    safety,
    // workerStats,
    // ppeViolationCounts,
    imageAssessments,
    // groupedSafetyFindings,
    risk,
    compliance,
    insurance,
    alerts,
    siteRisk,
    recommendations,
    imageItems,
    location,
    executionName,
    executionMode,
    executionStatus,
    generatedAt,
    imageCount,
    projectName,
  } = prepared;

  const hazards = asArray(
    firstAvailable(safety.hazards, siteRisk.prioritized_hazards, [])
  );

  const imageSafetyFindings = buildImageSafetyFindings(
    imageAssessments,
    hazards
  );

  const actions = asArray(
    firstAvailable(siteRisk.action_plan, safety.priority_actions, [])
  );

  const detectionCounts = detections.reduce((counts, item) => {
    const name = String(
      item.class_name || item.class || "Other"
    ).toLowerCase();

    counts[name] = (counts[name] || 0) + 1;
    return counts;
  }, {});

  const riskScore = includeRisk ? Number(risk.risk_score) : null;

  const riskLevel = includeRisk
    ? firstAvailable(risk.risk_level, "Needs Review")
    : null;

  const alertItems = asArray(alerts.alerts);
  const groupedAlertItems = groupDuplicateAlerts(alertItems);
  const metadata = [
    ["Project", projectName],
    ["Location", location],
    ["Status", executionStatus],
    ["Execution Mode", executionMode],
    ["Images Inspected", imageCount],
    ["Selected Agents", selectedAgentIds.size],
    [
      "Inspection Date",
      generatedAt ? new Date(generatedAt).toLocaleString() : "Not available",
    ],
  ];

  /* REPORT UI */

  return (
    <div className="report-shell">
      <div className="report-page">

        {/* TOP ACTIONS */}

        <div className="report-top-actions report-no-print">
          <button
            onClick={() => navigate("/agent-studio/history")}
            className="report-back-btn"
          >
            <ArrowLeft size={17} />
            Back to Execution History
          </button>

          <button
            onClick={() => window.print()}
            className="report-print-btn"
          >
            <Printer size={17} />
            Print / Save PDF
          </button>
        </div>

        {/* REPORT HEADER */}

        <header className="report-header">
          <div className="report-brand">
            <div className="report-brand-icon">
              <FileText size={24} />
            </div>

            <div>
              <span className="report-eyebrow">CONSTRUCTSAFE AI</span>
              <span className="report-brand-divider">/</span>
              <span className="report-eyebrow">REPORTING AGENT</span>
            </div>
          </div>

          <div className="report-heading-row">
            <div>
              <p className="report-document-label">SITE SAFETY DOCUMENT</p>

              <h1>Final Inspection Report</h1>

              <p className="report-execution-name">{executionName}</p>
            </div>

            <span className="report-status-badge">
              <span className="report-status-dot" />
              {executionStatus}
            </span>
          </div>

          <div className="report-header-meta">
            <span>
              <MapPin size={16} />
              {location}
            </span>

            <span>
              <ShieldCheck size={16} />
              Execution ID: EXE-{String(executionId).padStart(4, "0")}
            </span>
          </div>
        </header>

        <main className="report-content">

          {/* INSPECTION OVERVIEW */}

          <ReportSection number="01" title="Inspection Overview">
            <div className="report-overview-grid">
              {metadata.map(([label, value]) => (
                <MetadataCard
                  key={label}
                  label={label}
                  value={value}
                />
              ))}
            </div>

            <div className="report-selected-agents">
              <div className="report-subheading">
                <span className="report-subheading-line" />
                <h3>Selected Agents</h3>
              </div>

              <div className="report-agent-list">
                {AGENTS.filter((agent) =>
                  selectedAgentIds.has(agent.id)
                ).map((agent) => (
                  <span key={agent.id} className="report-agent-badge">
                    <ShieldCheck size={15} />
                    {agent.label}
                  </span>
                ))}

                {selectedAgentIds.size === 0 && (
                  <span className="report-muted">No agents recorded</span>
                )}
              </div>
            </div>
          </ReportSection>

          {/* SITE IMAGE REVIEW */}

          {imageItems.length > 0 && (
            <ReportSection number="02" title="Site Image Review">
              <div className="report-image-groups">
                {imageItems.map((item, index) => (
                  <div key={item.index} className="report-image-group">
                    <div className="report-image-group-heading">
                      <div>
                        <span className="report-image-index">
                          IMAGE {String(index + 1).padStart(2, "0")}
                        </span>

                        <h3>{item.filename}</h3>
                      </div>
                    </div>

                    <div className="report-image-grid">
                      {[
                        ["original", "Original Site Image", item.original],
                        ["annotated", "YOLO Detection", item.annotated],
                        ["ppe", "PPE Detection", item.ppe],
                      ].map(([type, title, available]) => (
                        <div key={type} className="report-image-card">
                          <div className="report-image-card-heading">
                            <span className="report-image-type-dot" />
                            <span>{title}</span>
                          </div>

                          {available ? (
                            <AuthenticatedImage
                              executionId={executionId}
                              index={item.index}
                              type={type}
                              filename={item.filename}
                            />
                          ) : (
                            <div className="report-image-placeholder">
                              <ImageIcon size={25} />
                              <span>Image not available</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ReportSection>
          )}

          {/* DETECTION SUMMARY */}

          <ReportSection number="03" title="Detection Summary">
            <p className="report-description">
              The visual detection workflow recorded{" "}
              <strong>
                {detection.total_detections ?? detections.length}
              </strong>{" "}
              object observations across the uploaded inspection images.
            </p>

            {Object.keys(detectionCounts).length > 0 ? (
              <div className="report-detection-grid">
                {Object.entries(detectionCounts).map(([name, count]) => (
                  <div key={name} className="report-detection-card">
                    <strong>{count}</strong>
                    <span>{formatLabel(name)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="report-muted">
                No individual detection records were returned.
              </p>
            )}
          </ReportSection>

          {/* SAFETY ASSESSMENT */}
          {includeSafety && (
            <ReportSection number="04" title="Safety Assessment">
              <p className="report-description">
                {safety.assessment_message ||
                  "The Safety Agent reviewed the uploaded site images for potential construction safety hazards and PPE violations."}
              </p>
              {imageSafetyFindings.length > 0 ? (
                <div className="report-image-safety-list">
                  {imageSafetyFindings.map((image) => (
                    <div
                      key={image.imageNumber}
                      className="report-image-safety-group"
                    >
                      {/* IMAGE HEADING */}
                      <div className="report-image-safety-heading">
                        <span className="report-subheading-line" />
                        <h3>Image {image.imageNumber}</h3>
                        <span>
                          {image.findings.length} Findings
                        </span>
                      </div>

                      {/* FINDINGS */}
                      {image.findings.length > 0 ? (
                        <div className="report-compact-findings">
                          {image.findings.map((finding) => (
                            <article
                              key={finding.id}
                              className="report-compact-finding"
                            >
                              <div className="report-compact-finding-header">
                                <strong>
                                  {finding.title}
                                </strong>
                                <span
                                  className={`report-severity ${severityClass(
                                    finding.severity
                                  )}`}
                                >
                                  {finding.severity}
                                </span>
                              </div>
                              <p>
                                {finding.description}
                              </p>
                              <div className="report-compact-finding-count">
                                Detections:{" "}
                                {finding.detectionCount !== null &&
                                finding.detectionCount !== undefined
                                  ? finding.detectionCount
                                  : "Not available"}
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="report-muted">
                          No structured safety findings were returned for this image.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="report-muted">
                  No image-level safety findings were returned by the Safety Agent.
                </p>
              )}
            </ReportSection>
          )}

          {/* RISK ASSESSMENT */}
          {includeRisk && (
            <ReportSection number="05" title="Risk Assessment">
              <div className="report-risk-grid">
                <div className="report-risk-card">
                  <span className="report-meta-label">Overall Risk Level</span>
                  <span
                    className={`report-severity ${severityClass(riskLevel)}`}
                  >
                    {riskLevel}
                  </span>
                </div>

                <div className="report-risk-card">
                  <span className="report-meta-label">Risk Score</span>
                  <strong className="report-risk-score">
                    {Number.isFinite(riskScore)
                      ? `${riskScore}/100`
                      : "Not available"}
                  </strong>
                </div>
              </div>

              {Number.isFinite(riskScore) && (
                <div className="report-risk-progress">
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, riskScore))}%`,
                    }}
                  />
                </div>
              )}

              {risk.summary && (
                <p className="report-description report-spaced">
                  {risk.summary}
                </p>
              )}

              {hasContent(risk.recommendations) && (
                <>
                  <div className="report-subheading">
                    <span className="report-subheading-line" />
                    <h3>Risk Reduction Recommendations</h3>
                  </div>

                  <ReportValue value={risk.recommendations} />
                </>
              )}
            </ReportSection>
          )}

          {/* COMPLIANCE REVIEW */}
          {includeCompliance && (
            <ReportSection number="06" title="Compliance Review">
              {/* COMPLIANCE STATISTICS */}
              <div className="report-stat-grid">
                {[
                  [
                    compliance.total_requirements ?? evaluatedRequirements.length,
                    "Requirements Reviewed",
                  ],
                  [
                    compliance.potential_issues ??
                    uniqueComplianceViolations.length,
                    "Unique Potential Issues",
                  ],
                  [
                    compliance.insufficient_evidence ?? 0,
                    "Insufficient Evidence",
                  ],
                ].map(([value, label]) => (
                  <div key={label} className="report-stat-card">
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              {/* COMPLIANCE SUMMARY */}
              {compliance.summary && (
                <p className="report-description report-spaced">
                  {compliance.summary}
                </p>
              )}
              {/* EVALUATED REQUIREMENTS */}
              {cleanEvaluatedRequirements.length > 0 && (
                <>
                  <div className="report-subheading">
                    <span className="report-subheading-line" />
                    <h3>Evaluated Requirements</h3>
                  </div>
                  <div className="report-findings-list">
                    {cleanEvaluatedRequirements.map((requirement, index) => (
                      <article
                        key={requirement.requirement_id ?? requirement.id ?? index}
                        className="report-finding-card"
                      >
                        <div className="report-finding-heading">
                          <strong>
                            {requirement.requirement ||
                              requirement.requirement_name ||
                              requirement.title ||
                              `Requirement ${index + 1}`}
                          </strong>
                          <span
                            className={`report-severity ${severityClass(
                              requirement.priority
                            )}`}
                          >
                            {requirement.priority || "Not specified"}
                          </span>
                        </div>
                        <div className="report-compact-finding-count">
                          Requirement ID:{" "}
                          {requirement.requirement_id ??
                            requirement.id ??
                            index + 1}
                        </div>
                        <div className="report-compact-finding-count">
                          Category: {formatLabel(requirement.category || "General")}
                        </div>
                        <p>
                          <strong>Assessment: </strong>
                          {formatLabel(requirement.assessment || "Not available")}
                        </p>
                        <p>
                          <strong>Suggested Status: </strong>
                          {formatLabel(
                            requirement.suggested_status || "Not available"
                          )}
                        </p>
                        {requirement.matched_categories?.length > 0 && (
                          <div className="report-compact-finding-count">
                            Matched Categories:{" "}
                            {requirement.matched_categories
                              .map(formatLabel)
                              .join(", ")}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </>
              )}
              {/* UNIQUE VIOLATIONS */}
              <div className="report-subheading report-spaced">
                <span className="report-subheading-line" />
                <h3>Unique Safety Violations</h3>
              </div>
              {uniqueComplianceViolations.length > 0 ? (
                <div className="report-findings-list">
                  {uniqueComplianceViolations.map((violation) => (
                    <article
                      key={violation.key}
                      className="report-finding-card"
                    >
                      <div className="report-finding-heading">
                        <strong>{violation.title}</strong>
                        <span
                          className={`report-severity ${severityClass(
                            violation.severity
                          )}`}
                        >
                          {violation.severity}
                        </span>
                      </div>
                      <p className="report-meta-label">
                        Category: {violation.category}
                      </p>
                      {violation.description && (
                        <p>{violation.description}</p>
                      )}
                      <div className="report-compact-finding-count">
                        Evidence records: {violation.evidenceCount}
                      </div>
                      {violation.confidence > 0 && (
                        <div className="report-compact-finding-count">
                          Confidence: {(violation.confidence * 100).toFixed(1)}%
                        </div>
                      )}
                      {violation.recommendation && (
                        <p className="report-spaced">
                          <strong>Recommended Action: </strong>
                          {violation.recommendation}
                        </p>
                      )}
                      {violation.relatedRequirements.length > 0 && (
                        <div className="report-spaced">
                          <strong>Related Requirements:</strong>
                          <ul>
                            {violation.relatedRequirements.map((requirement) => (
                              <li key={requirement.id}>
                                {requirement.id} – {requirement.name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  ))}

                </div>
              ) : (
                <p className="report-muted">
                  No safety violations were identified in the evaluated evidence.
                </p>
              )}
              {/* COMPLIANCE RECOMMENDATIONS */}
              {hasContent(compliance.recommendations) && (
                <>
                  <div className="report-subheading report-spaced">
                    <span className="report-subheading-line" />
                    <h3>Compliance Recommendations</h3>
                  </div>
                  <ReportValue value={compliance.recommendations} />
                </>
              )}
            </ReportSection>
          )}

          {/* INSURANCE REVIEW */}
          {includeInsurance && (
            <ReportSection number="07" title="Insurance Review">
              <div className="report-stat-grid">
                {[
                  [
                    insurance.total_exposures ??
                      asArray(insurance.insurance_exposures).length,
                    "Potential Exposures",
                  ],
                  [
                    insurance.review_priority || "Not specified",
                    "Review Priority",
                  ],
                  [
                    insurance.coverage_verified === true
                      ? "Verified"
                      : insurance.coverage_verified === false
                        ? "Not verified"
                        : "Unknown",
                    "Coverage Status",
                  ],
                ].map(([value, label]) => (
                  <div key={label} className="report-stat-card">
                    <strong className="report-stat-text">{value}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>

              {insurance.summary && (
                <p className="report-description report-spaced">
                  {insurance.summary}
                </p>
              )}

              {hasContent(insurance.insurance_exposures) && (
                <>
                  <div className="report-subheading">
                    <span className="report-subheading-line" />
                    <h3>Potential Insurance Exposures</h3>
                  </div>

                  <ReportValue value={insurance.insurance_exposures} />
                </>
              )}

              {hasContent(insurance.recommendations) && (
                <>
                  <div className="report-subheading">
                    <span className="report-subheading-line" />
                    <h3>Insurance Recommendations</h3>
                  </div>

                  <ReportValue value={insurance.recommendations} />
                </>
              )}

              <p className="report-footnote">
                This assessment does not confirm policy coverage or claim eligibility.
              </p>
            </ReportSection>
          )}

          {/* ALERTS */}
          <ReportSection number="08" title="Alerts & Notifications">
            <div className="report-alert-total">
              <div className="report-alert-icon">
                <AlertTriangle size={23} />
              </div>

              <div>
                <strong>{alerts.total_alerts ?? alertItems.length}</strong>
                <span>Alerts generated during this inspection</span>
              </div>
            </div>

            {groupedAlertItems.length > 0 ? (
              <div className="report-findings-list">
                {groupedAlertItems.map((alert, index) => (
                  <article
                    key={alert.alert_id || index}
                    className="report-finding-card"
                  >
                    <div className="report-finding-heading">
                      <strong>
                        {alert.title}
                      </strong>

                      <span
                        className={`report-severity ${severityClass(
                          alert.severity
                        )}`}
                      >
                        {alert.severity}
                      </span>
                    </div>

                    {alert.description && (
                      <p>{alert.description}</p>
                    )}

                    {alert.occurrences > 1 && (
                      <div className="report-compact-finding-count">
                        Occurrences: {alert.occurrences}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="report-muted">
                No alerts were returned for this execution.
              </p>
            )}
          </ReportSection>

          {/* CONSOLIDATED RECOMMENDATIONS */}

          {recommendations.length > 0 && (
            <ReportSection number="09" title="Consolidated Recommendations">
              <div className="report-recommendation-list">
                {recommendations.map((item, index) => (
                  <div key={index} className="report-recommendation-item">
                    <span className="report-recommendation-number">
                      {index + 1}
                    </span>

                    <div className="report-recommendation-content">
                      <ReportValue value={item} />
                    </div>
                  </div>
                ))}
              </div>
            </ReportSection>
          )}

          {/* HUMAN REVIEW NOTICE */}

          <div className="report-human-notice">
            <div className="report-human-notice-heading">
              <AlertTriangle size={19} />
              Human Verification Required
            </div>

            <p>
              AI-generated findings are preliminary observations. They are
              not confirmed safety violations, legal certifications, or proof
              of insurance coverage. A qualified site safety professional
              must verify the findings and determine the appropriate actions.
            </p>
          </div>
        </main>

        {/* FOOTER */}

        <footer className="report-footer">
          <span>
            Report ID: {inspection.report_id || executionId}
          </span>

          <span>
            Generated:{" "}
            {generatedAt
              ? new Date(generatedAt).toLocaleString()
              : "Not available"}
          </span>

          <span>Generated by ConstructSafe AI Reporting Agent</span>
        </footer>

        <div className="report-bottom-action report-no-print">
          <button
            onClick={() => navigate("/agent-studio/history")}
            className="report-back-btn"
          >
            <ArrowLeft size={17} />
            Return to Execution History
          </button>
        </div>
      </div>
      {/* REPORT CSS - KEEP AT THE BOTTOM */}
      <style>{`
        .report-shell {
          min-height: 100vh;
          width: 100%;
          padding: 30px 32px 48px;
          background: #080d1b;
          color: #e2e8f0;
        }

        .report-page {
          width: 100%;
          max-width: 1180px;
          margin: 0 auto;
          color: #e2e8f0;
          font-family: inherit;
          animation: reportFadeIn 0.35s ease-out;
        }

        .report-page *,
        .report-page *::before,
        .report-page *::after {
          box-sizing: border-box;
        }

        /* =========================================
           TOP ACTIONS
        ========================================= */

        .report-top-actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 30px;
        }

        .report-page .report-back-btn,
        .report-page .report-print-btn,
        .report-page .report-retry-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 42px;
          padding: 10px 16px;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .report-page .report-back-btn {
          background: #172238;
          color: #bfdbfe;
          border: 1px solid #2b3b56;
        }

        .report-page .report-back-btn:hover {
          background: #22314d;
          border-color: #4b6b9a;
        }

        .report-page .report-print-btn,
        .report-page .report-retry-btn {
          background: #2563eb;
          color: #ffffff;
          border: 1px solid #3b82f6;
          box-shadow: 0 4px 14px rgba(37, 99, 235, 0.2);
        }

        .report-page .report-print-btn:hover,
        .report-page .report-retry-btn:hover {
          background: #1d4ed8;
          transform: translateY(-1px);
        }

        .report-page button:focus-visible {
          outline: 2px solid #60a5fa;
          outline-offset: 3px;
        }

        /* =========================================
           REPORT HEADER
        ========================================= */

        .report-header {
          padding: 0 0 27px;
          margin-bottom: 27px;
          border-bottom: 1px solid #26344b;
        }

        .report-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 27px;
        }

        .report-brand-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          border: 1px solid rgba(96, 165, 250, 0.25);
          border-radius: 12px;
          color: #60a5fa;
          background: rgba(37, 99, 235, 0.12);
        }

        .report-brand > div:last-child {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
        }

        .report-eyebrow {
          color: #93c5fd;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 0.13em;
        }

        .report-brand-divider {
          color: #475569;
          font-size: 13px;
        }

        .report-heading-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
        }

        .report-document-label {
          margin: 0 0 9px;
          color: #64748b;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.16em;
        }

        .report-header h1 {
          margin: 0;
          color: #f8fafc;
          font-size: clamp(28px, 3vw, 39px);
          font-weight: 800;
          line-height: 1.15;
          letter-spacing: -0.045em;
        }

        .report-execution-name {
          margin: 10px 0 0;
          color: #94a3b8;
          font-size: 15px;
          line-height: 1.5;
        }

        .report-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          flex-shrink: 0;
          padding: 9px 14px;
          border: 1px solid rgba(52, 211, 153, 0.25);
          border-radius: 30px;
          background: rgba(16, 185, 129, 0.1);
          color: #6ee7b7;
          font-size: 12px;
          font-weight: 700;
        }

        .report-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #34d399;
          box-shadow: 0 0 9px rgba(52, 211, 153, 0.45);
        }

        .report-header-meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px 26px;
          margin-top: 22px;
        }

        .report-header-meta span {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #94a3b8;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .report-header-meta svg {
          flex-shrink: 0;
          color: #60a5fa;
        }

        /* =========================================
           REPORT CONTENT
        ========================================= */

        .report-content {
          display: flex;
          flex-direction: column;
          gap: 22px;
        }

        .report-section {
          width: 100%;
          min-width: 0;
          padding: 25px;
          border: 1px solid #26364f;
          border-radius: 16px;
          background: linear-gradient(145deg, #111d32 0%, #0e192c 100%);
          box-shadow: 0 9px 28px rgba(0, 0, 0, 0.12);
          transition: border-color 0.2s ease;
        }

        .report-section:hover {
          border-color: #3a5277;
        }

        .report-section-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 23px;
        }

        .report-section-number {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 38px;
          height: 38px;
          border: 1px solid rgba(96, 165, 250, 0.25);
          border-radius: 10px;
          background: rgba(59, 130, 246, 0.12);
          color: #93c5fd;
          font-size: 13px;
          font-weight: 800;
        }

        .report-section-heading h2 {
          margin: 0;
          color: #f1f5f9;
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -0.025em;
        }

        .report-section-content {
          min-width: 0;
        }

        /* =========================================
           INSPECTION OVERVIEW GRID
        ========================================= */

        .report-overview-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          width: 100%;
        }

        .report-meta-card {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          min-height: 88px;
          padding: 16px 17px;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #17243a;
        }

        .report-meta-label {
          display: block;
          margin-bottom: 9px;
          color: #8fa2bc;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .report-meta-value {
          color: #f1f5f9;
          font-size: 14px;
          font-weight: 650;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .report-selected-agents {
          margin-top: 18px !important;
          padding-top: 0 !important;
          position: relative;
        }

        .report-selected-agents .report-subheading {
          margin-top: 0 !important;
          margin-bottom: 12px !important;
        }

        .report-subheading {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 23px 0 14px;
        }

        .report-subheading-line {
          width: 3px;
          height: 17px;
          border-radius: 4px;
          background: #60a5fa;
        }

        .report-subheading h3 {
          margin: 0;
          color: #e2e8f0;
          font-size: 14px;
          font-weight: 700;
        }

        .report-agent-list {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .report-agent-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 13px;
          border: 1px solid rgba(96, 165, 250, 0.28);
          border-radius: 9px;
          background: rgba(37, 99, 235, 0.1);
          color: #bfdbfe;
          font-size: 12px;
          font-weight: 650;
        }

        .report-agent-badge svg {
          color: #60a5fa;
        }

        /* =========================================
           IMAGE REVIEW
        ========================================= */

        .report-image-groups {
          display: flex;
          flex-direction: column;
          gap: 22px;
        }

        .report-image-group {
          min-width: 0;
          padding: 17px;
          border: 1px solid #293a55;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.55);
        }

        .report-image-group-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 17px;
        }

        .report-image-index {
          color: #60a5fa;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.12em;
        }

        .report-image-group-heading h3 {
          margin: 5px 0 0;
          color: #f1f5f9;
          font-size: 14px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .report-image-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }

        .report-image-card {
          min-width: 0;
          overflow: hidden;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #101b2d;
        }

        .report-image-card-heading {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 42px;
          padding: 10px 12px;
          border-bottom: 1px solid #293a55;
          color: #cbd5e1;
          font-size: 11px;
          font-weight: 650;
        }

        .report-image-type-dot {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #60a5fa;
        }

        .report-inspection-image {
          display: block;
          width: 100%;
          height: 225px;
          padding: 7px;
          object-fit: contain;
          background: #080f1e;
        }

        .report-image-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          height: 225px;
          background: #0b1424;
          color: #64748b;
          font-size: 12px;
        }

        /* =========================================
           DETECTION SUMMARY
        ========================================= */

        .report-description {
          margin: 0;
          color: #b8c5d7;
          font-size: 13px;
          line-height: 1.85;
          overflow-wrap: anywhere;
        }

        .report-description strong {
          color: #f8fafc;
        }

        .report-detection-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 12px;
          margin-top: 20px;
        }

        .report-detection-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-width: 0;
          min-height: 100px;
          padding: 14px 9px;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #17243a;
          text-align: center;
        }

        .report-detection-card strong {
          color: #60a5fa;
          font-size: 26px;
          font-weight: 800;
        }

        .report-detection-card span {
          margin-top: 7px;
          color: #a8b7cb;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        /* =========================================
           FINDINGS AND AGENT REPORTS
        ========================================= */

        .report-agent-status-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 15px;
          padding: 13px 15px;
          border: 1px solid #293a55;
          border-radius: 10px;
          background: #17243a;
          font-size: 13px;
        }

        .report-agent-status-row > strong {
          color: #f1f5f9;
        }

        .report-positive {
          color: #34d399;
          font-size: 12px;
          font-weight: 650;
        }

        .report-warning {
          color: #fbbf24;
        }

        .report-findings-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .report-finding-card {
          min-width: 0;
          padding: 16px;
          border: 1px solid #2b3c56;
          border-radius: 11px;
          background: rgba(23, 35, 56, 0.65);
        }

        .report-finding-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }

        .report-finding-heading > strong {
          min-width: 0;
          color: #f1f5f9;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .report-finding-card > p {
          margin: 11px 0 0;
          color: #b8c5d7;
          font-size: 12px;
          line-height: 1.8;
        }

        .report-severity {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          padding: 6px 11px;
          border: 1px solid;
          border-radius: 30px;
          font-size: 10px;
          font-weight: 750;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .report-severity-high {
          color: #fca5a5;
          background: rgba(239, 68, 68, 0.12);
          border-color: rgba(239, 68, 68, 0.3);
        }

        .report-severity-medium {
          color: #fcd34d;
          background: rgba(245, 158, 11, 0.12);
          border-color: rgba(245, 158, 11, 0.3);
        }

        .report-severity-low {
          color: #6ee7b7;
          background: rgba(16, 185, 129, 0.12);
          border-color: rgba(16, 185, 129, 0.3);
        }

        .report-severity-default {
          color: #cbd5e1;
          background: rgba(100, 116, 139, 0.13);
          border-color: rgba(148, 163, 184, 0.25);
        }

        .report-recommendation-note {
          margin-top: 12px;
          padding: 11px 13px;
          border-left: 3px solid #60a5fa;
          border-radius: 0 7px 7px 0;
          background: rgba(37, 99, 235, 0.08);
          color: #bfdbfe;
          font-size: 12px;
          line-height: 1.7;
        }

        .report-confidence {
          display: block;
          margin-top: 12px;
          color: #8294ad;
          font-size: 11px;
        }

        /* WORKER AND PPE SUMMARY */
        .report-worker-grid,
        .report-ppe-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 15px;
        }

        .report-worker-card,
        .report-ppe-card {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          min-width: 0;
          min-height: 100px;
          padding: 14px 10px;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #17243a;
          text-align: center;
        }

        .report-worker-card strong,
        .report-ppe-card strong {
          color: #60a5fa;
          font-size: 25px;
          font-weight: 800;
        }

        .report-worker-card span,
        .report-ppe-card span {
          margin-top: 7px;
          color: #a8b7cb;
          font-size: 11px;
          line-height: 1.5;
        }

        .report-verification-warning {
          margin-top: 16px;
          padding: 13px 15px;
          border: 1px solid rgba(245, 158, 11, 0.3);
          border-radius: 9px;
          background: rgba(245, 158, 11, 0.07);
          color: #fcd34d;
          font-size: 12px;
          line-height: 1.7;
        }

        @media (max-width: 600px) {
          .report-worker-grid,
          .report-ppe-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        /* =========================================
           RISK ASSESSMENT
        ========================================= */
        .report-risk-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .report-risk-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          gap: 9px;
          min-height: 100px;
          padding: 17px;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #17243a;
        }

        .report-risk-score {
          color: #f8fafc;
          font-size: 25px;
          font-weight: 800;
        }

        .report-risk-progress {
          width: 100%;
          height: 9px;
          margin-top: 17px;
          overflow: hidden;
          border-radius: 30px;
          background: #27364c;
        }

        .report-risk-progress > div {
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #3b82f6, #60a5fa);
          transition: width 0.4s ease;
        }

        .report-spaced {
          margin-top: 18px;
        }

        .report-footnote {
          margin: 19px 0 0;
          color: #8495ad;
          font-size: 11px;
          line-height: 1.7;
        }

        /* =========================================
           COMPLIANCE AND INSURANCE STATS
        ========================================= */

        .report-stat-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .report-stat-card {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          min-height: 95px;
          padding: 15px;
          border: 1px solid #293a55;
          border-radius: 11px;
          background: #17243a;
        }

        .report-stat-card strong {
          color: #60a5fa;
          font-size: 25px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .report-stat-card .report-stat-text {
          font-size: 15px;
        }

        .report-stat-card span {
          margin-top: 7px;
          color: #94a3b8;
          font-size: 11px;
          line-height: 1.5;
        }

        /* =========================================
           ALERTS
        ========================================= */

        .report-alert-total {
          display: flex;
          align-items: center;
          gap: 15px;
          margin-bottom: 18px;
          padding: 17px;
          border: 1px solid rgba(245, 158, 11, 0.24);
          border-radius: 11px;
          background: rgba(245, 158, 11, 0.07);
        }

        .report-alert-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 44px;
          height: 44px;
          border-radius: 11px;
          background: rgba(245, 158, 11, 0.13);
          color: #fbbf24;
        }

        .report-alert-total > div:last-child {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .report-alert-total strong {
          color: #f8fafc;
          font-size: 24px;
          font-weight: 800;
        }

        .report-alert-total span {
          color: #a8b7cb;
          font-size: 11px;
        }

        /* =========================================
           CONSOLIDATED RECOMMENDATIONS
        ========================================= */

        .report-recommendation-list {
          display: flex;
          flex-direction: column;
          gap: 11px;
        }

        .report-recommendation-item {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          padding: 14px;
          border: 1px solid #293a55;
          border-radius: 10px;
          background: #17243a;
        }

        .report-recommendation-number {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: rgba(59, 130, 246, 0.15);
          color: #93c5fd;
          font-size: 12px;
          font-weight: 800;
        }

        .report-recommendation-content {
          min-width: 0;
          padding-top: 4px;
          color: #cbd5e1;
          font-size: 12px;
          line-height: 1.7;
        }

        /* =========================================
           RECURSIVE VALUES
        ========================================= */

        .report-value-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 11px;
        }

        .report-value-card {
          min-width: 0;
          padding: 13px;
          border: 1px solid #293a55;
          border-radius: 9px;
          background: rgba(23, 36, 58, 0.75);
        }

        .report-value-label {
          margin: 0 0 8px;
          color: #94a3b8;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: 0.07em;
          text-transform: uppercase;
        }

        .report-value-content {
          color: #dbe5f1;
          font-size: 12px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .report-value-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        .report-value-item {
          min-width: 0;
          padding: 12px;
          border: 1px solid #293a55;
          border-radius: 9px;
          background: rgba(23, 36, 58, 0.7);
          color: #cbd5e1;
          font-size: 12px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .report-break {
          overflow-wrap: anywhere;
        }

        .report-muted {
          color: #8495ad;
          font-size: 12px;
          line-height: 1.7;
        }

        /* =========================================
           HUMAN REVIEW NOTICE
        ========================================= */

        .report-human-notice {
          padding: 19px 21px;
          border: 1px solid rgba(245, 158, 11, 0.28);
          border-radius: 13px;
          background: rgba(245, 158, 11, 0.055);
        }

        .report-human-notice-heading {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 9px;
          color: #fbbf24;
          font-size: 13px;
          font-weight: 750;
        }

        .report-human-notice p {
          margin: 0;
          color: #b8c5d7;
          font-size: 12px;
          line-height: 1.8;
        }

        /* =========================================
           FOOTER
        ========================================= */

        .report-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px 20px;
          margin-top: 27px;
          padding: 20px 2px;
          border-top: 1px solid #26344b;
          color: #8495ad;
          font-size: 10px;
          line-height: 1.6;
        }

        .report-bottom-action {
          display: flex;
          justify-content: flex-end;
          margin-top: 10px;
        }

        /* =========================================
           RESPONSIVE
        ========================================= */

        @media (max-width: 900px) {
          .report-shell {
            padding: 24px 20px 40px;
          }

          .report-overview-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .report-image-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .report-image-card:last-child:nth-child(odd) {
            grid-column: 1 / -1;
          }

          .report-detection-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .report-shell {
            padding: 18px 12px 30px;
          }

          .report-top-actions {
            align-items: stretch;
          }

          .report-page .report-back-btn,
          .report-page .report-print-btn {
            min-height: 40px;
            font-size: 11px;
            padding: 9px 11px;
          }

          .report-heading-row {
            flex-direction: column;
            align-items: flex-start;
          }

          .report-header h1 {
            font-size: 29px;
          }

          .report-header-meta {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }

          .report-section {
            padding: 18px;
            border-radius: 13px;
          }

          .report-section-heading h2 {
            font-size: 17px;
          }

          .report-overview-grid,
          .report-risk-grid,
          .report-stat-grid,
          .report-value-grid {
            grid-template-columns: 1fr;
          }

          .report-image-grid {
            grid-template-columns: 1fr;
          }

          .report-image-card:last-child:nth-child(odd) {
            grid-column: auto;
          }

          .report-detection-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .report-image-group {
            padding: 12px;
          }

          .report-inspection-image,
          .report-image-placeholder {
            height: 205px;
          }

          .report-footer {
            flex-direction: column;
            align-items: flex-start;
          }
        }
        /* =========================================
           ANIMATION
        ========================================= */
        @keyframes reportFadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        /* FINAL PDF PRINT STYLING */
        @page {
          size: A4 portrait;
          margin: 7mm;
        }
        @media print {
          html,
          body,
          #root,
          .report-shell,
          .report-page,
          .report-content {
            background: #ffffff !important;
            color: #1f2937 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* USE THE AVAILABLE PAGE WIDTH */
          .report-shell,
          .report-page,
          .report-content {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* THREE IMAGES HORIZONTALLY */
          .report-image-grid {
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 8px !important;
            width: 100% !important;
            align-items: stretch !important;
          }

          .report-image-grid > .report-image-card {
            display: flex !important;
            flex-direction: column !important;
            width: 100% !important;
            min-width: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
            border: 1px solid #64748b !important;
            box-sizing: border-box !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .report-image-card-heading {
            color: #1f2937 !important;
            font-weight: 700 !important;
            font-size: 9px !important;
            background: #f3f4f6 !important;
          }

          .report-image-card img,
          .report-image-card .report-inspection-image {
            width: 100% !important;
            height: 38mm !important;
            max-width: 100% !important;
            object-fit: contain !important;
            background: #ffffff !important;
          }

          .report-image-placeholder {
            height: 38mm !important;
            background: #ffffff !important;
          }

          /* MAKE ALL NORMAL TEXT CLEAR AND DARK */
          .report-page,
          .report-page p,
          .report-page span,
          .report-page li,
          .report-page label,
          .report-page div {
            color: #374151 !important;
          }

          /* HEADINGS */
          .report-page h1,
          .report-page h2,
          .report-page h3,
          .report-page h4,
          .report-section-heading,
          .report-subheading {
            color: #111827 !important;
            font-weight: 700 !important;
          }

          /* SMALL LABELS */
          .report-meta-card label,
          .report-stat-card label,
          .report-image-card-heading,
          .report-section-heading {
            color: #1f2937 !important;
            font-weight: 700 !important;
          }

          /* CARD BACKGROUNDS */
          .report-section,
          .report-meta-card,
          .report-stat-card,
          .report-risk-card,
          .report-detection-card,
          .report-finding-card,
          .report-compact-finding,
          .report-recommendation-item,
          .report-value-card,
          .report-value-item,
          .report-alert-total,
          .report-human-notice {
            background: #ffffff !important;
            color: #1f2937 !important;
            border-color: #64748b !important;
          }

          /* KEEP SECTION BORDERS CLEAR */
          .report-section {
            border: 1px solid #64748b !important;
          }

          /* HIDE SCREEN-ONLY CONTROLS */
          .report-no-print,
          .report-top-actions,
          .report-bottom-action {
            display: none !important;
          }

          /* KEEP TEXT READABLE */
          .report-page p,
          .report-page li {
            font-size: inherit;
            orphans: 2;
            widows: 2;
          }

          .report-page,
          .report-page * {
            animation: none !important;
            transition: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
        /* IMAGE-WISE SAFETY FINDINGS */
        .report-image-safety-list {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .report-image-safety-group {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .report-image-safety-heading {
          display: grid !important;
          grid-template-columns: auto 1fr auto;
          align-items: center;
          width: 100% !important;
          box-sizing: border-box;
          column-gap: 10px;
        }

        .report-image-safety-heading .report-subheading-line {
          flex-shrink: 0;
        }

        .report-image-safety-heading h3 {
          margin: 0;
          font-size: 14px;
          font-weight: 700;
          white-space: nowrap;
        }

        .report-image-safety-heading .report-image-findings-count {
          justify-self: end;
          text-align: right;
          white-space: nowrap;
          font-size: 12px;
          color: #94a3b8;
          margin: 0;
        }

        .report-compact-findings {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        .report-compact-finding {
          padding: 12px 14px;
          border: 1px solid var(--border-color, #2c3b50);
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.02);
        }

        .report-compact-finding-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .report-compact-finding-header strong {
          font-size: 13px;
          font-weight: 650;
        }

        .report-compact-finding p {
          margin: 7px 0 5px;
          color: #aebbd0;
          font-size: 12px;
          line-height: 1.5;
        }

        .report-compact-finding-count {
          margin-top: 7px;
          color: #e5a66a;
          font-size: 12px;
          font-weight: 600;
        }
        @media print {
          /* Remove faded appearance */
          .report-page,
          .report-page * {
            opacity: 1 !important;
            filter: none !important;
            text-shadow: none !important;
            -webkit-text-fill-color: currentColor !important;
          }
          /* Main headings */
          .report-page h1,
          .report-page h2,
          .report-page h3,
          .report-page h4 {
            color: #111827 !important;
            font-weight: 750 !important;
          }
          /* All normal report text */
          .report-page p,
          .report-page li,
          .report-page span,
          .report-page label,
          .report-page td,
          .report-page th {
            color: #263445 !important;
            font-weight: 500 !important;
          }
          /* Labels and important information */
          .report-page .report-subheading,
          .report-page .report-section-heading,
          .report-page .report-image-card-heading,
          .report-page .report-meta-card,
          .report-page .report-stat-card,
          .report-page .report-risk-card {
            color: #172033 !important;
          }
          .report-page .report-image-card-heading,
          .report-page .report-section-heading,
          .report-page .report-subheading {
            font-weight: 700 !important;
          }
          /* Stronger borders for cards */
          .report-page .report-section,
          .report-page .report-meta-card,
          .report-page .report-stat-card,
          .report-page .report-risk-card,
          .report-page .report-finding-card,
          .report-page .report-image-card {
            border-color: #64748b !important;
          }
        }
        @media print {
          .report-image-grid {
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 8px !important;
            width: 100% !important;
          }
          .report-image-grid > .report-image-card {
            display: flex !important;
            flex-direction: column !important;
            width: 100% !important;
            min-width: 0 !important;
            max-width: none !important;
            grid-column: auto !important;
            margin: 0 !important;
          }
        }
        /* FINAL PDF PAGINATION FIX, Move only the card that cannot fit.*/
        @media print {
          /* Parent lists must flow naturally across pages */
          .report-findings-list,
          .report-compact-findings,
          .report-recommendation-list,
          .report-value-list,
          .report-image-safety-list {
            display: block !important;
            overflow: visible !important;
            break-inside: auto !important;
            page-break-inside: auto !important;
          }
          /* Add spacing between individual cards after changing
            the parent lists from flex to block */
          .report-findings-list > *,
          .report-compact-findings > *,
          .report-recommendation-list > *,
          .report-value-list > *,
          .report-image-safety-list > * {
            margin-bottom: 10px !important;
          }

          /* Keep each individual information box together */
          .report-finding-card,
          .report-compact-finding,
          .report-recommendation-item,
          .report-value-item,
          .report-value-card,
          .report-meta-card,
          .report-stat-card,
          .report-risk-card,
          .report-alert-total,
          .report-human-notice,
          .report-image-card {
            break-inside: avoid-page !important;
            page-break-inside: avoid !important;
          }

          /* Do not force the whole section or image grid
            onto the next page */
          .report-section,
          .report-content,
          .report-image-groups,
          .report-image-group,
          .report-image-grid {
            break-inside: auto !important;
            page-break-inside: auto !important;
          }

          /* Keep section headings with their following content */
          .report-section-heading,
          .report-subheading {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
        }
        /* FINAL FIX — MAKE ALL PDF TEXT CLEAR AND DARK */
        @media print {
          .report-page,
          .report-page * {
            color: #1f2937 !important;
            -webkit-text-fill-color: #1f2937 !important;
            text-shadow: none !important;
          }
        }
      `}</style>
    </div>
  );
}
