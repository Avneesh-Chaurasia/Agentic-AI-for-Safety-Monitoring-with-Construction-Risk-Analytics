import { useEffect, useMemo, useRef, useState } from "react";
import { getInspectionDetails,getInspectionImage } from "../../services/aiApi.js";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  Filter,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";

const API_BASE_URL = (
  import.meta.env.VITE_AUTH_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const getToken = () =>
  sessionStorage.getItem("constructsafe_access_token") ||
  localStorage.getItem("constructsafe_access_token");

const getHeaders = () => ({
  Accept: "application/json",
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getHeaders(),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text };
  }

  if (!response.ok) {
    const detail = data.detail || data.message || "Request failed.";
    throw new Error(
      typeof detail === "string" ? detail : JSON.stringify(detail)
    );
  }

  return data;
}
async function fetchComplianceImage(inspectionId, imageType) {
  const response = await fetch(
    `${API_BASE_URL}/api/inspections/${inspectionId}/image/${imageType}`,
    {
      headers: getHeaders(),
    }
  );

  if (!response.ok) {
    throw new Error(`Unable to load ${imageType} inspection image.`);
  }

  return URL.createObjectURL(await response.blob());
}

const normalizeStatus = (status) => {
  if (status === "Pending" || !status) return "Needs Review";
  return status;
};

const getInspectionSite = (inspection) =>
  inspection.location ||
  inspection.project_address ||
  "Site not assigned";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString();
};

const formatDateTime = (value) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const statusClass = {
  Compliant: "compliant",
  "Needs Review": "needs-review",
  Resolved: "resolved",
};

const priorityClass = {
  Critical: "high",
  High: "high",
  Medium: "medium",
  Low: "low",
};


const BUILT_IN_RECOMMENDATIONS = {
  no_helmet:
    "Ensure every worker wears an approved safety helmet before entering the construction site. Supervisors should verify proper helmet use throughout the shift.",
  no_gloves:
    "Provide suitable protective gloves for the assigned work. Workers should wear them when handling materials, tools, or equipment.",
  no_vest:
    "Ensure workers wear high-visibility safety vests, particularly in areas with moving vehicles or heavy machinery.",
  no_boots:
    "Require workers to wear appropriate protective safety footwear to reduce the risk of foot injuries.",
  no_goggle:
    "Provide suitable eye protection and ensure workers wear safety goggles when exposed to dust, debris, sparks, or other eye hazards.",
  no_goggles:
    "Provide suitable eye protection and ensure workers wear safety goggles when exposed to dust, debris, sparks, or other eye hazards.",
  no_mask:
    "Provide appropriate respiratory protection where dust, fumes, or airborne particles are present.",
};

function getWorkflow(details) {
  return (
    details?.workflow_results ||
    details?.safety_assessment?.workflow_results ||
    {}
  );
}

function getPpeDetection(details) {
  const workflow = getWorkflow(details);

  return (
    workflow?.detection_agent?.ppe_detection ||
    workflow?.detection_agent?.ppe_detection_result ||
    details?.ppe_detection ||
    {}
  );
}

const PPE_LABELS = {
  person: "Person",
  helmet: "Helmet",
  no_helmet: "Missing Helmet",
  vest: "Safety Vest",
  no_vest: "Missing Safety Vest",
  gloves: "Gloves",
  no_gloves: "Missing Gloves",
  boots: "Safety Boots",
  no_boots: "Missing Safety Boots",
  safety_shoe: "Safety Shoes",
  goggles: "Safety Goggles",
  no_goggle: "Missing Safety Goggles",
  no_goggles: "Missing Safety Goggles",
  mask: "Safety Mask",
  no_mask: "Missing Safety Mask",
};

function getPpeCounts(details) {
  const ppe = getPpeDetection(details);

  if (!ppe) return [];

  // Read the actual detection records returned by the backend.
  const detections = Array.isArray(ppe.detections)
    ? ppe.detections
    : [];

  const counts = {};

  // Count each detected PPE class.
  detections.forEach((detection) => {
    const className = detection?.class_name
      ?.toLowerCase()
      .trim()
      .replace(/[\s-]+/g, "_");

    if (!className) return;

    counts[className] = (counts[className] || 0) + 1;
  });

  // Fallback: use the backend's saved analysis counts
  // if individual detection records are unavailable.
  if (Object.keys(counts).length === 0) {
    const compliantCounts =
      ppe.analysis?.compliant_counts || {};

    const violationCounts =
      ppe.analysis?.violation_counts || {};

    Object.entries({
      ...compliantCounts,
      ...violationCounts,
    }).forEach(([key, value]) => {
      const count = Number(value);

      if (Number.isFinite(count) && count > 0) {
        counts[key] = count;
      }
    });
  } 

  return Object.entries(counts)
    .filter(([key, count]) => {
      return PPE_LABELS[key] && count > 0;
    })
    .map(([key, count]) => ({
      key,
      label: PPE_LABELS[key],
      count,
    }));
}

function workflowCounts(details) {
  const workflow = getWorkflow(details);
  const detection = workflow?.detection_agent || {};

  return (
    detection?.class_counts ||
    detection?.detection_summary?.class_counts ||
    detection?.detection_summary?.counts ||
    {}
  );
}


function getPpeViolations(details) {
  const workflow = getWorkflow(details);
  const ppe = getPpeDetection(details);

  const hazardAnalysis = workflow?.hazard_analysis || {};
  const safetyAssessment = details?.safety_assessment || {};

  const violations = new Map();

  function addViolation(item, index = 0) {
    const rawName =
      item?.hazard ||
      item?.detected_class ||
      item?.class_name ||
      item?.title ||
      item?.name ||
      item?.key ||
      "";

    const key = String(rawName)
      .toLowerCase()
      .trim()
      .replace(/[\s-]+/g, "_");

    // Only missing-PPE classes represent PPE violations.
    if (!key.startsWith("no_") || !PPE_LABELS[key]) {
      return;
    }

    const existing = violations.get(key);

    violations.set(key, {
      id: existing?.id || item?.id || `ppe-violation-${index}`,
      key,
      title: item?.title || PPE_LABELS[key],

      description:
        item?.description ||
        item?.explanation ||
        existing?.description ||
        `The inspection detected ${PPE_LABELS[key].toLowerCase()}.`,

      severity:
        item?.severity ||
        item?.priority ||
        existing?.severity ||
        PPE_DEFAULT_SEVERITY[key] ||
        "Medium",

      confidence:
        item?.confidence ??
        existing?.confidence,

      recommendation:
        item?.recommendation ||
        item?.action ||
        existing?.recommendation ||
        BUILT_IN_RECOMMENDATIONS[key] ||
        "Review this PPE violation and ensure workers follow the required site safety procedures.",
    });
  }

  // 1. Read individual PPE detection records from the backend.
  const ppeDetections = Array.isArray(ppe?.detections)
    ? ppe.detections
    : [];

  ppeDetections.forEach((detection, index) => {
    addViolation(detection, index);
  });

  // 2. Read violation counts if the backend also saved them.
  const violationCounts =
    ppe?.analysis?.violation_counts || {};

  Object.entries(violationCounts).forEach(
    ([className, count], index) => {
      if (Number(count) > 0) {
        addViolation(
          { class_name: className },
          `analysis-${index}`
        );
      }
    }
  );

  // 3. Preserve any additional hazard-analysis findings.
  const hazardSources = [
    hazardAnalysis?.hazards,
    safetyAssessment?.hazards,
    details?.hazards,
    workflow?.risk_assessment?.hazards,
    ppe?.violations,
    ppe?.analysis?.violations,
  ];

  hazardSources.forEach((source) => {
    if (Array.isArray(source)) {
      source.forEach((item, index) => {
        addViolation(item, `hazard-${index}`);
      });
    }
  });

  return Array.from(violations.values());
}

function getReportStatus(violations) {
  if (!violations.length) return "Compliant";

  return violations.every(
    (item) => normalizeStatus(item.status) === "Resolved"
  )
    ? "Resolved"
    : "Needs Review";
}

function getInspectionPpeStatus(details, assessmentData) {
  const records = assessmentData?.assessments || [];

  // No saved assessment records: keep the inspection Pending.
  if (!records.length) return "Pending";

  const allResolved = records.every((item) => {
    const status = item.status || item.suggested_status;

    return status === "Resolved";
  });

  return allResolved ? "Resolved" : "Pending";
}
const PPE_CATEGORIES = {
  no_helmet: "Head Protection",
  no_vest: "Body Protection",
  no_gloves: "Hand Protection",
  no_boots: "Foot Protection",
  no_goggle: "Eye Protection",
  no_goggles: "Eye Protection",
  no_mask: "Respiratory Protection",
};
const PPE_DEFAULT_SEVERITY = {
  no_helmet: "High",
  no_vest: "High",
  no_boots: "High",
  no_gloves: "Medium",
  no_goggle: "Medium",
  no_goggles: "Medium",
  no_mask: "Low",
};

function getPpeCategory(key) {
  return PPE_CATEGORIES[key] || "PPE";
}

export default function Compliance() {
  const [projects, setProjects] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [allAssessments, setAllAssessments] = useState([]);

  const [ppeCounts, setPpeCounts] = useState([]);
  const [ppeViolations, setPpeViolations] = useState([]);
  const [inspectionUpdatedStatuses, setInspectionUpdatedStatuses] = useState({});

  const [selectedProject, setSelectedProject] = useState("All");
  const [selectedSite, setSelectedSite] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [visibleInspections, setVisibleInspections] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  const [selectedInspection, setSelectedInspection] = useState(null);
  const [requirements, setRequirements] = useState([]);
  const [reportDetails, setReportDetails] = useState(null);
  const [reportImages, setReportImages] = useState({
    original: null,
    ppe: null,
  });
  const [complianceRecommendations, setComplianceRecommendations] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reportImageUrlsRef = useRef([]);

  useEffect(() => {
    return () => {
      if (reportImages.original) {
        URL.revokeObjectURL(reportImages.original);
      }

      if (reportImages.ppe) {
        URL.revokeObjectURL(reportImages.ppe);
      }
    };
  }, [reportImages]);

  // Load projects and all saved inspections.
  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setLoading(true);
      setError("");

      try {
        const [projectData, inspectionData] = await Promise.all([
          apiRequest(`${API_BASE_URL}/api/projects/`),
          apiRequest(`${API_BASE_URL}/api/inspections/`),
        ]);

        if (!active) return;

        const projectList = Array.isArray(projectData)
          ? projectData
          : projectData.projects || projectData.items || projectData.results || [];

        const inspectionList = inspectionData.inspections || [];

        setProjects(projectList);
        setInspections(inspectionList);

        // Fetch compliance assessments for every registered inspection.
        // These records are used for global overview totals, independent
        // of the project/site/date filters selected below.
        const assessmentResults = await Promise.allSettled(
          inspectionList.map(async (inspection) => {
            const params = new URLSearchParams({
              inspection_id: String(inspection.id),
            });

            if (inspection.project_id != null) {
              params.set("project_id", String(inspection.project_id));
            }

            const data = await apiRequest(
              `${API_BASE_URL}/api/compliance/?${params.toString()}`
            );

            return (data.requirements || []).map((item) => ({
              ...item,
              status: normalizeStatus(item.status),
              inspection_id: inspection.id,
              inspection_name:
                inspection.inspection_name || `Inspection ${inspection.id}`,
              project_id: inspection.project_id,
              project_name: inspection.project_name,
              site: getInspectionSite(inspection),
              inspection_date: inspection.created_at,
            }));
          })
        );

        if (!active) return;

        const combined = assessmentResults.flatMap((result) =>
          result.status === "fulfilled" ? result.value : []
        );

        setAllAssessments(combined);

        // Calculate the overall PPE resolution status for every inspection.
        const statusResults = await Promise.allSettled(
          inspectionList.map(async (inspection) => {
            const [details, assessmentData] = await Promise.all([
              getInspectionDetails(inspection.id),
              apiRequest(
                `${API_BASE_URL}/api/compliance/inspections/${inspection.id}/assessments`
              ),
            ]);

            return {
              inspectionId: String(inspection.id),
              status: getInspectionPpeStatus(details, assessmentData),
            };
          })
        );

        const statusMap = {};

        statusResults.forEach((result) => {
          if (result.status === "fulfilled") {
            statusMap[result.value.inspectionId] = result.value.status;
          }
        });

        setInspectionUpdatedStatuses(statusMap);
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load compliance data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialData();

    return () => {
      active = false;
    };
  }, []);

  const activeProjectsCount = projects.filter((project) => {
    const status = String(
      project.status || project.project_status || ""
    ).toLowerCase().trim();
    return (
      project.is_active === true ||
      ["active", "in progress", "ongoing"].includes(status)
    );
  }).length;

  const registeredInspectionCount = inspections.length;
  const criticalRiskCount = inspections.filter(
    (inspection) =>
      String(inspection.risk_level || "").toLowerCase() === "critical"
  ).length;
  const compliantCount = allAssessments.filter(
    (item) => item.status === "Compliant"
  ).length;

  const totalRegistered = allAssessments.length;
  const complianceScore = totalRegistered
    ? Math.round((compliantCount / totalRegistered) * 100)
    : 0;

  const sites = useMemo(() => {
    const relevantInspections =
      selectedProject === "All"
        ? inspections
        : inspections.filter(
            (item) => String(item.project_id) === String(selectedProject)
          );

    return [
      "All",
      ...new Set(
        relevantInspections
          .map(getInspectionSite)
          .filter((site) => site !== "Site not assigned")
      ),
    ];
  }, [inspections, selectedProject]);

  useEffect(() => {
    if (!sites.includes(selectedSite)) {
      setSelectedSite("All");
    }
  }, [sites, selectedSite]);

  const filteredRequirements = useMemo(() => {
    const query = search.trim().toLowerCase();

    return requirements.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesCategory =
        categoryFilter === "All" || item.category === categoryFilter;

      const matchesSearch = [
        item.requirement,
        item.description,
        item.category,
        item.priority,
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [requirements, search, statusFilter, categoryFilter]);

  const categories = useMemo(
    () => [
      "All",
      ...new Set(requirements.map((item) => item.category).filter(Boolean)),
    ],
    [requirements]
  );

  function handleViewCompliance() {
    const results = inspections.filter((inspection) => {
      const matchesProject =
        selectedProject === "All" ||
        String(inspection.project_id) === String(selectedProject);

      const matchesSite =
        selectedSite === "All" ||
        getInspectionSite(inspection) === selectedSite;

      const inspectionDate = inspection.created_at
        ? new Date(inspection.created_at)
        : null;

      const matchesFromDate =
        !fromDate ||
        (inspectionDate &&
          inspectionDate >= new Date(`${fromDate}T00:00:00`));

      const matchesToDate =
        !toDate ||
        (inspectionDate &&
          inspectionDate <= new Date(`${toDate}T23:59:59.999`));

      return (
        matchesProject &&
        matchesSite &&
        matchesFromDate &&
        matchesToDate
      );
    });

    setVisibleInspections(results);
    setSelectedInspection(null);
    setRequirements([]);
    setHasSearched(true);
    setNotice(
      `${results.length} inspection record(s) found for the selected filters.`
    );
  }
  
  async function handleViewReport(inspection) {
    setSelectedInspection(inspection);
    setReportDetails(null);
    setRequirements([]);
    setPpeCounts([]);
    setPpeViolations([]);
    setComplianceRecommendations([]);
    setReportImages({ original: null, ppe: null });
    setReportLoading(true);
    setError("");

    try {
      const details = await getInspectionDetails(inspection.id);

      const mergedInspection = {
        ...inspection,
        ...details,
      };

      setSelectedInspection(mergedInspection);
      setReportDetails(details);

      // Read the already-saved workflow results.
      const counts = getPpeCounts(details);
      const violations = getPpeViolations(details);

      const violationsWithCounts = violations.map((violation) => {
        const matchingCount = counts.find(
          (item) => item.key === violation.key
        );

        return {
          ...violation,
          count: matchingCount?.count || 0,
        };
      });

      setPpeCounts(counts);
      setPpeViolations(violationsWithCounts);
      // setPpeCounts(counts);
      // setPpeViolations(violations);

      // Generate recommendations only for detected PPE violations.
      const recommendations = [
        ...new Map(
          violations.map((item) => [
            item.key,
            item.recommendation,
          ])
        ).values(),
      ];

      setComplianceRecommendations(recommendations);

      // Load inspection images.
      const [originalResult, ppeResult] = await Promise.allSettled([
        getInspectionImage(inspection.id, "original"),
        getInspectionImage(inspection.id, "ppe"),
      ]);

      setReportImages({
        original:
          originalResult.status === "fulfilled"
            ? URL.createObjectURL(originalResult.value)
            : null,
        ppe:
          ppeResult.status === "fulfilled"
            ? URL.createObjectURL(ppeResult.value)
            : null,
      });

      // Load assessment records belonging to this inspection only.
      const assessmentData = await apiRequest(
        `${API_BASE_URL}/api/compliance/inspections/${inspection.id}/assessments`
      );
      
      const records = (assessmentData.assessments || []).map((item) => ({
        ...item,
        status: normalizeStatus(
          item.status ||
          item.suggested_status ||
          item.assessment
        ),
      }));

      setRequirements(records);

      // Match saved compliance assessment status to each detected violation.
      setPpeViolations((current) =>
        current.map((violation) => {
          const matchingAssessment = records.find((record) => {
            const requirementText = String(
              record.requirement || ""
            ).toLowerCase();

            const violationText = violation.title.toLowerCase();

            return (
              requirementText.includes(violationText) ||
              requirementText.includes(violation.key.replace("no_", "")) ||
              violationText.includes(requirementText)
            );
          });

          return {
            ...violation,
            assessmentId: matchingAssessment?.requirement_id,
            status: matchingAssessment?.status || "Needs Review",
          };
        })
      );
    } catch (err) {
      console.error("Inspection report loading error:", err);
      setError(err.message || "Unable to load this inspection report.");
    } finally {
      setReportLoading(false);
    }
  }

  async function updateStatus(requirementId, status) {
    if (!selectedInspection || !requirementId) {
      setError("Unable to identify the compliance requirement.");
      return;
    }

    setUpdatingId(requirementId);
    setNotice("");
    setError("");

    try {
      const payload = {
        status,
        inspection_id: Number(selectedInspection.id),
      };

      if (selectedInspection.project_id != null) {
        payload.project_id = selectedInspection.project_id;
      }

      const data = await apiRequest(
        `${API_BASE_URL}/api/compliance/${requirementId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const updatedStatus = data.status || status;

      // Update the assessment rows displayed in Section 04.
      const updatedRequirements = requirements.map((item) =>
        String(item.requirement_id) === String(requirementId)
          ? { ...item, status: updatedStatus }
          : item
      );

      setRequirements(updatedRequirements);

      // Update the individual violation status where it is linked.
      setPpeViolations((current) =>
        current.map((violation) =>
          String(violation.assessmentId) === String(requirementId)
            ? { ...violation, status: updatedStatus }
            : violation
        )
      );

      // Recalculate the inspection-level status.
      const allResolved =
        updatedRequirements.length > 0 &&
        updatedRequirements.every(
          (item) => item.status === "Resolved"
        );

      setInspectionUpdatedStatuses((current) => ({
        ...current,
        [String(selectedInspection.id)]: allResolved
          ? "Resolved"
          : "Pending",
      }));

      // Update the overview's local assessment data too.
      setAllAssessments((current) =>
        current.map((item) =>
          String(item.requirement_id) === String(requirementId) &&
          String(item.inspection_id) === String(selectedInspection.id)
            ? { ...item, status: updatedStatus }
            : item
        )
      );

      setNotice(
        `Compliance status updated to ${updatedStatus}.`
      );
    } catch (err) {
      console.error("Compliance status update failed:", err);
      setError(err.message || "Unable to update compliance status.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function updateViolationStatus(violation, status) {
    if (!violation.assessmentId) {
      setError(
        "This violation has no linked compliance assessment record, so its status cannot be updated yet."
      );
      return;
    }

    setUpdatingId(violation.assessmentId);
    setError("");
    setNotice("");

    try {
      await apiRequest(
        `${API_BASE_URL}/api/compliance/${violation.assessmentId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            inspection_id: Number(selectedInspection.id),
            ...(selectedInspection.project_id != null
              ? { project_id: selectedInspection.project_id }
              : {}),
          }),
        }
      );

      const updatedStatus = normalizeStatus(status);
      const inspectionId = String(selectedInspection.id);
      const assessmentId = String(violation.assessmentId);

      // Update the violation displayed inside the report.
      setPpeViolations((current) =>
        current.map((item) =>
          item.key === violation.key
            ? { ...item, status: updatedStatus }
            : item
        )
      );

      // Update the report's compliance requirements.
      setRequirements((current) =>
        current.map((item) =>
          String(item.requirement_id) === assessmentId
            ? { ...item, status: updatedStatus }
            : item
        )
      );

      setAllAssessments((current) => {
        const updatedAssessments = current.map((item) =>
          String(item.requirement_id) === assessmentId &&
          String(item.inspection_id) === inspectionId
            ? { ...item, status: updatedStatus }
            : item
        );

        const inspectionAssessments = updatedAssessments.filter(
          (item) => String(item.inspection_id) === inspectionId
        );

        const inspectionStatus =
          inspectionAssessments.length > 0 &&
          inspectionAssessments.every(
            (item) => normalizeStatus(item.status) === "Resolved"
          )
            ? "Resolved"
            : "Pending";

        setInspectionUpdatedStatuses((statuses) => ({
          ...statuses,
          [inspectionId]: inspectionStatus,
        }));
        return updatedAssessments;
      });
      setNotice("PPE violation status updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update violation status.");
    } finally {
      setUpdatingId(null);
    }
  }

  function clearFilters() {
    setSelectedProject("All");
    setSelectedSite("All");
    setFromDate("");
    setToDate("");
    setVisibleInspections([]);
    setHasSearched(false);
    setSelectedInspection(null);
    setRequirements([]);
  }

  function clearReportFilters() {
    setSearch("");
    setStatusFilter("All");
    setCategoryFilter("All");
  }

  function exportCsv() {
    if (!requirements.length) {
      setNotice("Open an inspection report before exporting.");
      return;
    }

    const headers = [
      "Requirement",
      "Category",
      "Description",
      "Priority",
      "Status",
      "Inspection",
    ];

    const escapeCsv = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = filteredRequirements.map((item) => [
      item.requirement,
      item.category,
      item.description,
      item.priority,
      item.status,
      selectedInspection?.inspection_name ||
        `Inspection ${selectedInspection?.id}`,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "constructsafe-compliance-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="compliance-page">
      <style>{`
        .compliance-page {
          --bg:#0b111d;
          --card:#111b2a;
          --border:#263449;
          --text:#edf3fb;
          --muted:#8fa2bc;
          --orange:#f97316;
          width:100%;
          min-width:0;
          display:flex;
          flex-direction:column;
          gap:22px;
          color:var(--text);
          font-family:"DM Sans",sans-serif;
        }
        .compliance-page * { box-sizing:border-box; }
        .compliance-page button,
        .compliance-page input,
        .compliance-page select { font:inherit; }
        .compliance-page button { cursor:pointer; }
        .comp-header {
          display:flex;
          justify-content:space-between;
          align-items:flex-start;
          flex-wrap:wrap;
          gap:16px;
        }
        
        .comp-eyebrow {
          display:flex;
          align-items:center;
          gap:8px;
          margin-bottom:9px;
          color:#fb923c;
          font-size:11px;
          font-weight:800;
          letter-spacing:.7px;
        }
        .comp-title {
          margin:0;
          color:#f5f8fc;
          font-family:"Manrope",sans-serif;
          font-size:clamp(27px,3vw,35px);
          font-weight:800;
          letter-spacing:-1px;
        }
        .comp-subtitle {
          margin:9px 0 0;
          color:var(--muted);
          font-size:12px;
          line-height:1.8;
        }
        .comp-btn {
          display:inline-flex;
          align-items:center;
          justify-content:center;
          gap:8px;
          min-height:40px;
          padding:10px 14px;
          color:#dce6f4;
          background:#172235;
          border:1px solid var(--border);
          border-radius:9px;
          font-size:11px;
          font-weight:750;
        }
        .comp-btn:hover { border-color:rgba(249,115,22,.55); }
        .comp-btn-primary {
          color:white;
          background:var(--orange);
          border-color:var(--orange);
        }
        .comp-btn-primary:hover { background:#ea690d; }
        .comp-notice {
          display:flex;
          align-items:center;
          gap:10px;
          padding:12px 14px;
          color:#6ee7b7;
          background:rgba(16,185,129,.08);
          border:1px solid rgba(52,211,153,.22);
          border-radius:10px;
          font-size:12px;
        }
        .comp-error {
          color:#fca5a5;
          background:rgba(239,68,68,.08);
          border-color:rgba(239,68,68,.25);
        }
        .comp-notice span { flex:1; }
        .comp-notice button {
          color:inherit;
          background:transparent;
          border:0;
        }
        .comp-stats {
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:14px;
        }
        .comp-stat {
          min-width:0;
          padding:19px;
          border:1px solid var(--border);
          border-radius:13px;
          background:linear-gradient(145deg,#121d2d,#101827);
        }
        .comp-stat-top {
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
        }
        .comp-stat-label {
          color:var(--muted);
          font-size:11px;
        }
        .comp-stat-icon {
          display:grid;
          place-items:center;
          width:37px;
          height:37px;
          color:#fb923c;
          background:rgba(249,115,22,.1);
          border-radius:10px;
        }
        .comp-stat:nth-child(1) .comp-stat-icon {
          color: #60a5fa;
          background: rgba(59,130,246,.09);
        }
        .comp-stat:nth-child(2) .comp-stat-icon {
          color: #a78bfa;
          background: rgba(139,92,246,.09);
        }
        .comp-stat:nth-child(3) .comp-stat-icon {
          color: #fb7185;
          background: rgba(244,63,94,.09);
        }
        .comp-stat:nth-child(4) .comp-stat-icon {
          color: #34d399;
          background: rgba(52,211,153,.09);
        }

        .comp-stat-value {
          margin-top:13px;
          color:#f4f7fc;
          font-family:"Manrope",sans-serif;
          font-size:30px;
          font-weight:800;
        }
        .comp-stat-foot {
          display:flex;
          align-items:center;
          gap:6px;
          margin-top:8px;
          color:var(--muted);
          font-size:10px;
        }
        .comp-progress {
          height:5px;
          margin-top:13px;
          overflow:hidden;
          background:#263449;
          border-radius:99px;
        }
        .comp-progress span {
          display:block;
          height:100%;
          background:linear-gradient(90deg,#f97316,#fb923c);
          border-radius:99px;
        }
        .comp-panel {
          min-width:0;
          padding:22px;
          border:1px solid var(--border);
          border-radius:14px;
          background:linear-gradient(145deg,#111b2a,#0f1725);
        }
        .comp-panel-heading {
          display:flex;
          justify-content:space-between;
          align-items:flex-start;
          flex-wrap:wrap;
          gap:14px;
          margin-bottom:18px;
        }
        .comp-panel-heading h2 {
          margin:0;
          color:#edf3fb;
          font-family:"Manrope",sans-serif;
          font-size:15px;
          font-weight:800;
        }
        .comp-panel-heading p {
          margin:6px 0 0;
          color:var(--muted);
          font-size:11px;
          line-height:1.7;
        }
        .comp-count {
          display:inline-flex;
          align-items:center;
          gap:6px;
          padding:7px 10px;
          color:#fbad70;
          background:rgba(249,115,22,.09);
          border:1px solid rgba(249,115,22,.18);
          border-radius:8px;
          font-size:10px;
          font-weight:750;
        }
        .comp-filter-grid {
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:12px;
          align-items:end;
        }
        .comp-field {
          display:flex;
          flex-direction:column;
          gap:7px;
          min-width:0;
        }
        .comp-field label {
          color:#aebdd0;
          font-size:10px;
          font-weight:750;
        }
        .comp-select,
        .comp-input {
          width:100%;
          min-width:0;
          height:42px;
          padding:0 11px;
          color:#dce6f4;
          background:#0b1320;
          border:1px solid #29364a;
          border-radius:9px;
          outline:none;
          font-size:11px;
        }
        .comp-select:focus,
        .comp-input:focus {
          border-color:rgba(249,115,22,.7);
        }
        .comp-select option { background:#111a29; }
        .comp-filter-actions {
          display:flex;
          gap:9px;
          margin-top:16px;
        }
        .comp-table-wrap {
          width:100%;
          overflow-x:auto;
          border:1px solid var(--border);
          border-radius:10px;
        }
        .comp-table {
          width:100%;
          min-width:780px;
          border-collapse:collapse;
          text-align:left;
        }
        .comp-table thead { background:#111b2a; }
        .comp-table th {
          padding:13px 14px;
          color:#8fa2bc;
          border-bottom:1px solid var(--border);
          font-size:9px;
          font-weight:800;
          letter-spacing:.55px;
          text-transform:uppercase;
          white-space:nowrap;
        }
        .comp-table td {
          padding:14px;
          color:#dce5f2;
          border-bottom:1px solid rgba(143,162,188,.12);
          font-size:11px;
          vertical-align:middle;
        }
        .comp-table tbody tr { background:#0c1421; }
        .comp-table tbody tr:hover { background:#121e2e; }
        .comp-table tbody tr:last-child td { border-bottom:0; }
        .comp-primary-text {
          display:block;
          margin-bottom:5px;
          color:#eef4fc;
          font-size:11px;
          font-weight:800;
        }
        .comp-meta {
          display:block;
          color:var(--muted);
          font-size:10px;
          line-height:1.6;
        }
        .comp-badge {
          display:inline-flex;
          align-items:center;
          gap:6px;
          padding:6px 9px;
          border:1px solid transparent;
          border-radius:7px;
          font-size:10px;
          font-weight:750;
          white-space:nowrap;
        }
        .comp-badge::before {
          content:"";
          width:6px;
          height:6px;
          border-radius:50%;
          background:currentColor;
        }
        .comp-badge.compliant {
          color:#34d399;
          background:rgba(52,211,153,.08);
          border-color:rgba(52,211,153,.2);
        }
        .comp-badge.needs-review {
          color:#fbbf24;
          background:rgba(245,158,11,.09);
          border-color:rgba(245,158,11,.2);
        }
        .comp-badge.resolved {
          color:#60a5fa;
          background:rgba(59,130,246,.09);
          border-color:rgba(59,130,246,.25);
        }
        .comp-badge.high {
          color:#fb7185;
          background:rgba(244,63,94,.09);
          border-color:rgba(244,63,94,.2);
        }
        .comp-badge.medium {
          color:#fbbf24;
          background:rgba(245,158,11,.09);
          border-color:rgba(245,158,11,.2);
        }
        .comp-badge.low {
          color:#34d399;
          background:rgba(52,211,153,.08);
          border-color:rgba(52,211,153,.2);
        }
        .comp-empty {
          padding:35px 18px;
          color:var(--muted);
          text-align:center;
        }
        .comp-empty strong {
          display:block;
          margin:9px 0 6px;
          color:#edf3fb;
          font-size:13px;
        }
        .comp-empty p {
          margin:0;
          font-size:11px;
        }
        .comp-search {
          display:flex;
          align-items:center;
          gap:9px;
          min-width:0;
          padding:0 11px;
          color:#8191a7;
          background:#0b1320;
          border:1px solid #29364a;
          border-radius:9px;
        }
        .comp-search input {
          width:100%;
          min-width:0;
          height:40px;
          color:#e8eef7;
          background:transparent;
          border:0;
          outline:none;
          font-size:11px;
        }
        .comp-report-filters {
          display:grid;
          grid-template-columns:minmax(180px,1fr) 180px 180px 42px;
          gap:10px;
          margin-bottom:16px;
        }
        .comp-reset {
          display:grid;
          place-items:center;
          width:42px;
          height:42px;
          color:#dce6f4;
          background:#172235;
          border:1px solid var(--border);
          border-radius:9px;
        }
        .comp-status-select {
          max-width:150px;
          width:100%;
          min-width:125px;
          height:35px;
          padding:0 8px;
          color:#dce6f4;
          background:#0b1320;
          border:1px solid #29364a;
          border-radius:8px;
          outline:none;
          font-size:10px;
        }
        .comp-footer {
          display:flex;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:8px;
          margin-top:14px;
          color:var(--muted);
          font-size:10px;
        }
        .comp-modal-header {
          display:flex;
          justify-content:space-between;
          align-items:flex-start;
          gap:12px;
          margin-bottom:16px;
        }
        .comp-modal-header h2 {
          margin:0;
          color:#edf3fb;
          font-size:15px;
        }
        .comp-close {
          display:grid;
          place-items:center;
          width:32px;
          height:32px;
          color:#dce6f4;
          background:#172235;
          border:1px solid var(--border);
          border-radius:8px;
        }
        @media(max-width:1000px) {
          .comp-stats { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .comp-filter-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
        }
        @media(max-width:650px) {
          .comp-panel { padding:15px; }
          .comp-filter-grid,
          .comp-report-filters { grid-template-columns:1fr; }
          .comp-filter-actions { flex-wrap:wrap; }
          .comp-filter-actions button { flex:1; }
          .comp-stats { gap:9px; }
          .comp-stat { padding:13px; }
          .comp-stat-value { font-size:25px; }
          .comp-stat-label { font-size:10px; }
          .comp-panel-heading { flex-direction:column; }
          .comp-footer { flex-direction:column; }
        }
        @media(prefers-reduced-motion:reduce) {
          .compliance-page * { transition:none!important; }
        }
        .compliance-page input[type="date"] {
          color: #ffffff !important;
          background-color: #0b1320 !important;
          color-scheme: dark !important;
          appearance: auto;
          -webkit-appearance: auto;
        }
        .compliance-page input[type="date"]::-webkit-calendar-picker-indicator {
          background-color: transparent !important;
          filter: brightness(0) invert(1) !important;
          opacity: 1 !important;
          cursor: pointer !important;
          width: 20px;
          height: 20px;
          margin-left: 8px;
        }
        .compliance-page input[type="date"]::-webkit-inner-spin-button {
          display: none;
        }

                .comp-report-section {
          margin-top: 24px;
        }
        .comp-report-section h3 {
          margin: 0 0 13px;
          color: #edf3fb;
          font-family: "Manrope", sans-serif;
          font-size: 13px;
          font-weight: 800;
        }
        .comp-report-section > p {
          color: var(--muted);
          font-size: 11px;
          line-height: 1.7;
        }
        .comp-report-details {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .comp-report-detail {
          min-width: 0;
          padding: 13px;
          background: #0b1320;
          border: 1px solid var(--border);
          border-radius: 9px;
        }
        .comp-report-detail span {
          display: block;
          margin-bottom: 6px;
          color: var(--muted);
          font-size: 10px;
        }
        .comp-report-detail strong {
          display: block;
          overflow-wrap: anywhere;
          color: #edf3fb;
          font-size: 11px;
        }
        .comp-report-images {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .comp-report-image {
          min-width: 0;
          padding: 12px;
          background: #0b1320;
          border: 1px solid var(--border);
          border-radius: 10px;
        }
        .comp-report-image h4 {
          margin: 0 0 10px;
          color: #dce6f4;
          font-size: 11px;
        }
        .comp-report-image img {
          display: block;
          width: 100%;
          max-height: 340px;
          object-fit: contain;
          background: #080d16;
          border-radius: 7px;
        }
        .comp-report-recommendations {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .comp-report-recommendation {
          padding: 12px 14px;
          color: #dce6f4;
          background: #0b1320;
          border: 1px solid var(--border);
          border-radius: 9px;
          font-size: 11px;
          line-height: 1.7;
        }
        @media(max-width: 700px) {
          .comp-report-details,
          .comp-report-images {
            grid-template-columns: 1fr;
          }
        }
        .comp-report-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: rgba(3, 8, 18, 0.82);
          backdrop-filter: blur(6px);
        }
        .comp-report-modal {
          width: min(88vw, 1080px);
          max-height: 94vh;
          overflow-y: auto;
          padding: 28px;
          position: relative;
          color: var(--text);
          background: #111b2a;
          border: 1px solid #263449;
          border-radius: 14px;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
        }
        .comp-report-modal-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          padding-bottom: 20px;
          margin-bottom: 24px;
          border-bottom: 1px solid #263449;
        }
        .comp-report-modal-header h2 {
          margin: 0;
          color: #edf3fb;
          font-family: "Manrope", sans-serif;
          font-size: 20px;
          font-weight: 800;
        }
        .comp-report-modal-header p {
          margin: 7px 0 0;
          color: #8fa2bc;
          font-size: 12px;
        }
        .comp-report-modal-header button {
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          flex-shrink: 0;
          color: #dce6f4;
          background: #172235;
          border: 1px solid #263449;
          border-radius: 8px;
          cursor: pointer;
        }
        .comp-report-modal-header button:hover {
          color: #fb923c;
          border-color: #f97316;
        }
        .comp-report-modal::-webkit-scrollbar {
          width: 8px;
        }
        .comp-report-modal::-webkit-scrollbar-thumb {
          background: #34445b;
          border-radius: 10px;
        }
        @media(max-width: 650px) {
          .comp-report-overlay {
            padding: 8px;
          }
          .comp-report-modal {
            width: 100%;
            max-height: 94vh;
            padding: 16px;
          }
        }
        .comp-report-images {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin: 18px 0;
        }
        .comp-report-image-card {
          min-width: 0;
          padding: 16px;
          background: #0b1320;
          border: 1px solid #263449;
          border-radius: 12px;
          overflow: hidden;
        }
        .comp-report-image-card h3 {
          margin: 0 0 14px;
          color: #edf3fb;
          font-family: "Manrope", sans-serif;
          font-size: 13px;
          font-weight: 750;
        }
        .comp-report-image {
          display: block;
          width: 100%;
          max-height: 380px;
          object-fit: contain;
          background: #080d16;
          border: 1px solid #263449;
          border-radius: 8px;
        }
        .comp-report-image-card p {
          margin: 0;
          padding: 24px 10px;
          color: #8fa2bc;
          background: #111b2a;
          border-radius: 8px;
          font-size: 11px;
          text-align: center;
        }
        @media (max-width: 768px) {
          .comp-report-images {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <header className="comp-header">
        <div>
          <div className="comp-eyebrow">
            <ShieldCheck size={15} />
            CONSTRUCTION SAFETY COMPLIANCE
          </div>
          <h1 className="comp-title">Compliance Center</h1>
          <p className="comp-subtitle">
            Monitor compliance across all registered projects and review
            inspection-specific findings, evidence, and corrective actions.
          </p>
        </div>
        <button
          type="button"
          className="comp-btn"
          onClick={exportCsv}
          disabled={!requirements.length}
        >
          <Download size={16} />
          Export Report
        </button>
      </header>

      {loading && (
        <div className="comp-notice">
          <Clock3 size={17} />
          <span>Loading registered inspections and compliance records...</span>
        </div>
      )}

      {error && (
        <div className="comp-notice comp-error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className="comp-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Global overview: these totals are not affected by filters. */}
      <section className="comp-stats">
        {/* Active Projects */}
        <article className="comp-stat">
          <div className="comp-stat-top">
            <span className="comp-stat-label">Active Projects</span>
            <span className="comp-stat-icon">
              <ShieldCheck size={19} />
            </span>
          </div>
          <div className="comp-stat-value">
            {activeProjectsCount}
          </div>
          <div className="comp-stat-foot">
            <TrendingUp size={13} />
            Currently active construction projects
          </div>
        </article>
        {/* Registered Compliance Inspections */}
        <article className="comp-stat">
          <div className="comp-stat-top">
            <span className="comp-stat-label">
              Registered Compliance Inspections
            </span>
            <span className="comp-stat-icon">
              <FileCheck2 size={19} />
            </span>
          </div>
          <div className="comp-stat-value">
            {registeredInspectionCount}
          </div>
          <div className="comp-stat-foot">
            <CheckCircle2 size={13} />
            Total registered inspection records
          </div>
        </article>
        {/* Critical Risk */}
        <article className="comp-stat">
          <div className="comp-stat-top">
            <span className="comp-stat-label">Critical Risk</span>
            <span className="comp-stat-icon">
              <AlertTriangle size={19} />
            </span>
          </div>
          <div className="comp-stat-value">
            {criticalRiskCount}
          </div>
          <div className="comp-stat-foot">
            <AlertTriangle size={13} />
            Inspections classified as critical
          </div>
        </article>
        {/* Compliance Score */}
        <article className="comp-stat">
          <div className="comp-stat-top">
            <span className="comp-stat-label">Compliance Score</span>
            <span className="comp-stat-icon">
              <TrendingUp size={19} />
            </span>
          </div>
          <div className="comp-stat-value">
            {complianceScore}%
          </div>
          <div className="comp-stat-foot">
            <FileCheck2 size={13} />
            Across all registered compliance records
          </div>
          <div className="comp-progress">
            <span style={{ width: `${complianceScore}%` }} />
          </div>
        </article>
      </section>

      {/* Project, site, and date selection. */}
      <section className="comp-panel">
        <div className="comp-panel-heading">
          <div>
            <h2>Find Inspection Records</h2>
            <p>
              Select a project, site, and date range to retrieve matching
              inspection records.
            </p>
          </div>
          <span className="comp-count">
            <Filter size={14} />
            Inspection filters
          </span>
        </div>

        <div className="comp-filter-grid">
          <div className="comp-field">
            <label htmlFor="comp-project">Project</label>
            <select
              id="comp-project"
              className="comp-select"
              value={selectedProject}
              onChange={(event) => setSelectedProject(event.target.value)}
            >
              <option value="All">All Projects</option>
              {projects.map((project) => (
                <option
                  key={project.backendId ?? project.id ?? project.project_id}
                  value={String(
                    project.backendId ?? project.id ?? project.project_id
                  )}
                >
                  {project.name || project.project_name || "Unnamed Project"}
                </option>
              ))}
            </select>
          </div>

          <div className="comp-field">
            <label htmlFor="comp-site">Site</label>
            <select
              id="comp-site"
              className="comp-select"
              value={selectedSite}
              onChange={(event) => setSelectedSite(event.target.value)}
            >
              <option value="All">All Sites</option>
              {sites
                .filter((site) => site !== "All")
                .map((site) => (
                  <option key={site} value={site}>
                    {site}
                  </option>
                ))}
            </select>
          </div>

          <div className="comp-field">
            <label htmlFor="comp-from-date">From Date</label>
            <input
              id="comp-from-date"
              className="comp-input"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </div>

          <div className="comp-field">
            <label htmlFor="comp-to-date">To Date</label>
            <input
              id="comp-to-date"
              className="comp-input"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
            />
          </div>
        </div>

        <div className="comp-filter-actions">
          <button
            type="button"
            className="comp-btn comp-btn-primary"
            onClick={handleViewCompliance}
            disabled={loading}
          >
            <Search size={15} />
            View Compliance
          </button>
          <button
            type="button"
            className="comp-btn"
            onClick={clearFilters}
          >
            <RotateCcw size={15} />
            Reset Filters
          </button>
        </div>
      </section>

      {/* Matching inspection records. */}
      {hasSearched && (
        <section className="comp-panel">
          <div className="comp-panel-heading">
            <div>
              <h2>Inspection Records</h2>
              <p>
                Select View Report to open the compliance details for an
                individual inspection.
              </p>
            </div>
            <span className="comp-count">
              <FileCheck2 size={14} />
              {visibleInspections.length} record(s)
            </span>
          </div>

          <div className="comp-table-wrap">
            <table className="comp-table">
              <thead>
                <tr>
                  <th>Inspection</th>
                  <th>Project</th>
                  <th>Site</th>
                  <th>Inspection Date</th>
                  <th>Risk Level</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleInspections.map((inspection) => (
                  <tr key={inspection.id}>
                    <td>
                      <span className="comp-primary-text">
                        {inspection.inspection_name ||
                          `Inspection ${inspection.id}`}
                      </span>
                      <span className="comp-meta">
                        INS-{String(inspection.id).padStart(4, "0")}
                      </span>
                    </td>
                    <td>
                      {inspection.project_name ||
                        projects.find(
                          (project) =>
                            String(
                              project.backendId ??
                                project.id ??
                                project.project_id
                            ) === String(inspection.project_id)
                        )?.name ||
                        "Unassigned"}
                    </td>
                    <td>{getInspectionSite(inspection)}</td>
                    <td>
                      <span className="comp-date">
                        {/* <CalendarDays size={12} /> */}
                        {formatDateTime(inspection.created_at)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`comp-badge ${
                          priorityClass[inspection.risk_level] || "medium"
                        }`}
                      >
                        {inspection.risk_level || "Not assessed"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="comp-btn comp-btn-primary"
                        onClick={() => handleViewReport(inspection)}
                      >
                        <Eye size={14} />
                        View Report
                      </button>
                    </td>
                  </tr>
                ))}

                {visibleInspections.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="comp-empty">
                        <Search size={25} />
                        <strong>No inspection records found</strong>
                        <p>
                          Try changing the project, site, or date range.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Selected inspection compliance report. */}
      {selectedInspection && (
        <div
          className="comp-report-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedInspection(null);
            }
          }}
        >
          <section
            className="comp-report-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="comp-report-title"
          >
            <div className="comp-report-modal-header">
              <div>
                <h2 id="comp-report-title">PPE Compliance Report</h2>
                {/* <p>
                  {selectedInspection.inspection_name ||
                    `Inspection ${selectedInspection.id}`}
                </p> */}
              </div>

              <button
                type="button"
                onClick={() => setSelectedInspection(null)}
                aria-label="Close report"
              >
                <X size={18} />
              </button>
            </div>

            {reportLoading ? (
              <div className="comp-empty">
                <Clock3 size={25} />
                <strong>Loading inspection compliance report...</strong>
              </div>
            ) : (
              <>
                {/* 01 — Inspection Details */}
                <div className="comp-report-section">
                  <h3>01 — Inspection Details</h3>

                  <div className="comp-report-details">
                    <div className="comp-report-detail">
                      <span>Inspection ID</span>
                      <strong>INS-{String(selectedInspection.id).padStart(4, "0")}</strong>
                    </div>

                    <div className="comp-report-detail">
                      <span>Inspection Name</span>
                      <strong>{selectedInspection.inspection_name || "Unnamed Inspection"}</strong>
                    </div>

                    <div className="comp-report-detail">
                      <span>Project</span>
                      <strong>{selectedInspection.project_name || `Project ${selectedInspection.project_id || "—"}`}</strong>
                    </div>

                    <div className="comp-report-detail">
                      <span>Project ID</span>
                      <strong>{selectedInspection.project_id ?? "—"}</strong>
                    </div>

                    <div className="comp-report-detail">
                      <span>Site / Location</span>
                      <strong>{getInspectionSite(selectedInspection)}</strong>
                    </div>

                    <div className="comp-report-detail">
                      <span>Inspection Date & Time</span>
                      <strong>{formatDateTime(selectedInspection.created_at)}</strong>
                    </div>
                  </div>
                </div>

                {/* 02 — Inspection Images */}
                <div className="comp-report-section">
                  <h3>02 — Inspection Images</h3>

                  <div className="comp-report-images">
                    <div className="comp-report-image-card">
                      <h3>Original Inspection Image</h3>

                      {reportImages.original ? (
                        <img
                          src={reportImages.original}
                          alt="Original construction site inspection"
                          className="comp-report-image"
                        />
                      ) : (
                        <p>Original image unavailable.</p>
                      )}
                    </div>

                    <div className="comp-report-image-card">
                      <h3>PPE Annotated Image</h3>

                      {reportImages.ppe ? (
                        <img
                          src={reportImages.ppe}
                          alt="PPE annotated construction site inspection"
                          className="comp-report-image"
                        />
                      ) : (
                        <p>PPE annotated image unavailable.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 03 — PPE Detection Summary */}
                <div className="comp-report-section">
                  <h3>03 — PPE Detection Summary</h3>
                  <p>
                    Summary of people and PPE objects detected in the uploaded
                    construction-site image. Only object classes with at least
                    one detection are displayed. Counts represent detected
                    objects, not necessarily unique workers.
                  </p>

                  {ppeCounts.length > 0 ? (
                    <div className="comp-report-details">
                      {ppeCounts.map((item) => (
                        <div className="comp-report-detail" key={item.key}>
                          <span>{item.label} detected</span>
                          <strong>{item.count}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="comp-empty">
                      <ShieldCheck size={25} />
                      <strong>No PPE count summary available</strong>
                      <p>
                        The saved inspection does not contain a readable PPE
                        class-count summary.
                      </p>
                    </div>
                  )}
                </div>

                {/* 04 — PPE Compliance Violations */}
                <div className="comp-report-section">
                  <h3>04 — PPE Compliance Violations</h3>

                  <div className="comp-table-wrap">
                    <table className="comp-table">
                      <thead>
                        <tr>
                          <th>PPE Violation</th>
                          <th>Detected Count</th>
                          <th>Category</th>
                          <th>Priority</th>
                        </tr>
                      </thead>

                      <tbody>
                        {ppeViolations.map((item, index) => (
                          <tr key={`${item.key}-${index}`}>
                            <td>
                              <span className="comp-primary-text">
                                {item.title || PPE_LABELS[item.key] || item.key}
                              </span>
                              <span className="comp-meta">
                                {item.description || "PPE violation detected during inspection"}
                              </span>
                            </td>

                            <td>
                              <strong>{item.count}</strong>
                            </td>

                            <td>{getPpeCategory(item.key)}</td>

                            <td>
                              <span
                                className={`comp-badge ${
                                  priorityClass[item.priority || item.severity] || "medium"
                                }`}
                              >
                                {item.priority || item.severity || "Unspecified"}
                              </span>
                            </td>
                          </tr>
                        ))}

                        {!ppeViolations.length && (
                          <tr>
                            <td colSpan={6}>
                              <div className="comp-empty">
                                <FileCheck2 size={25} />
                                <strong>No PPE violations detected</strong>
                                <p>
                                  No missing-PPE violations were returned for this inspection.
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 05 — PPE Safety Recommendations */}
                <div className="comp-report-section">
                  <h3>05 — PPE Safety Recommendations</h3>

                  {complianceRecommendations.length > 0 ? (
                    <div className="comp-report-recommendations">
                      {complianceRecommendations.map((recommendation, index) => (
                        <div className="comp-report-recommendation" key={index}>
                          <strong>{index + 1}.</strong>{" "}
                          {typeof recommendation === "string"
                            ? recommendation
                            : recommendation.recommendation ||
                              recommendation.description ||
                              recommendation.action ||
                              JSON.stringify(recommendation)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="comp-empty">
                      <ShieldCheck size={25} />
                      <strong>No PPE recommendations required</strong>
                      <p>
                        No missing-PPE violations were identified in this inspection.
                      </p>
                    </div>
                  )}
                </div>
                <div className="comp-footer">
                  <span>
                    Showing {filteredRequirements.length} of {requirements.length} compliance assessment records
                  </span>
                  <button
                    type="button"
                    className="comp-btn"
                    onClick={() => {
                      setSelectedInspection(null);
                      setRequirements([]);
                    }}
                  >
                    <X size={14} />
                    Close Report
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {!hasSearched && (
        <div className="comp-notice">
          <ShieldCheck size={16} />
          <span>
            Select your project, site, and date range, then choose View
            Compliance to see matching inspection records. The overview
            numbers above always represent all registered compliance records.
          </span>
        </div>
      )}
    </div>
  );
}
