import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getImageUrl, getInspectionImage, uploadInspection } from "../../services/aiApi.js";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  HardHat,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Play,
  Clock3,
  Zap,
  FileText,
  X,
  Printer,
} from "lucide-react";

const initialAgents = [
  {
    id: "safety",
    name: "Safety Agent",
    description: "Identifies construction-site hazards and PPE violations.",
    icon: ShieldAlert,
    category: "SAFETY ANALYSIS",
    color: "red",
    integrated: true,
    status: "Ready",
  },
  {
    id: "risk_assessment",
    name: "Risk Assessment Agent",
    description: "Evaluates detected hazards and calculates the overall risk level.",
    icon: AlertTriangle,
    category: "RISK ANALYSIS",
    color: "red",
    integrated: true,
    status: "Ready",
  },
  {
    id: "compliance",
    name: "Compliance Agent",
    description: "Reviews site findings against applicable safety requirements.",
    icon: CheckCircle2,
    category: "COMPLIANCE",
    color: "green",
    integrated: true,
    status: "Ready",
  },
  {
    id: "insurance",
    name: "Insurance Agent",
    description: "Highlights potential insurance exposure based on inspection findings.",
    icon: HardHat,
    category: "INSURANCE REVIEW",
    color: "blue",
    integrated: true,
    status: "Ready",
  },
  {
    id: "reporting",
    name: "Reporting Agent",
    description: "Consolidates the executed agents' findings into an inspection report.",
    icon: Activity,
    category: "REPORT GENERATION",
    color: "purple",
    integrated: true,
    status: "Runs last",
  },
];

export default function AIAgents() {
  const [agents, setAgents] = useState(initialAgents);
  const [runMode, setRunMode] = useState("all");
  const [selectedAgent, setSelectedAgent] = useState("safety");
  const [selectedAgents, setSelectedAgents] = useState(
    initialAgents.filter((agent) => agent.id !== "reporting").map((agent) => agent.id)
  );
  const [reportImages, setReportImages] = useState({
    original: "",
    annotated: "",
    ppe: "",
  });
  const [inspectionName, setInspectionName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inspectionResult, setInspectionResult] = useState(null);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const selectableAgents = initialAgents.filter((agent) => agent.id !== "reporting");

  const toggleAgent = (agentId) => {
    setSelectedAgents((current) =>
      current.includes(agentId)
        ? current.filter((id) => id !== agentId)
        : [...current, agentId]
    );
  };

  useEffect(() => {
    const inspectionId = inspectionResult?.inspection_id;
    if (!inspectionId) {
      setReportImages({
        original: "",
        annotated: "",
        ppe: "",
      });
      return;
    }
    let cancelled = false;
    const objectUrls = [];
    const loadImages = async () => {
      try {
        const imageTypes = ["original", "annotated", "ppe"];
        const results = await Promise.allSettled(
          imageTypes.map((type) =>
            getInspectionImage(inspectionId, type)
          )
        );

        if (cancelled) return;
        const images = {};
        imageTypes.forEach((type, index) => {
          const result = results[index];

          if (result.status === "fulfilled") {
            const url = URL.createObjectURL(result.value);

            objectUrls.push(url);
            images[type] = url;
          } else if (type !== "ppe") {
            console.error(
              `Unable to load ${type} inspection image:`,
              result.reason
            );
          }
        });

        setReportImages({
          original: images.original || "",
          annotated: images.annotated || "",
          ppe: images.ppe || "",
        });
      } catch (error) {
        console.error("Inspection image loading failed:", error);
      }
    };

    loadImages();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [inspectionResult?.inspection_id]);
  
  const handleInspectionSubmit = async (event) => {
    event.preventDefault();
    setFormMessage("");
    setInspectionResult(null);
    setIsReportOpen(false);

    if (!imageFile) {
      return setFormMessage("Please upload a construction-site image.");
    }

    if (!inspectionName.trim()) {
      return setFormMessage("Please enter an inspection name.");
    }

    let agentsToExecute = [];

    if (runMode === "all") {
      agentsToExecute = selectableAgents.map((agent) => agent.id);
    }

    if (runMode === "single") {
      agentsToExecute = [selectedAgent];
    }

    if (runMode === "custom") {
      if (selectedAgents.length === 0) {
        return setFormMessage("Please select at least one agent.");
      }

      agentsToExecute = [...selectedAgents];
    }

    try {
      setIsSubmitting(true);

      const result = await uploadInspection({
        file: imageFile,
        inspectionName: inspectionName.trim(),
        projectId,
        location: location.trim(),
        notes: notes.trim(),
        executionMode: runMode,
        selectedAgents: agentsToExecute,
      });
      console.log("INSPECTION API RESPONSE:", result);
      console.log("FULL INSPECTION RESPONSE:", result);
      console.log("ORIGINAL IMAGE:", result?.original_image_url);
      console.log("ANNOTATED IMAGE:", result?.annotated_image_url);
      console.log("ORIGINAL IMAGE URL:", getImageUrl(result?.original_image_url));
      console.log("ANNOTATED IMAGE URL:", getImageUrl(result?.annotated_image_url));

      console.log("FULL INSPECTION API RESPONSE:", result);

      console.log("ORIGINAL IMAGE URL:", result?.original_image_url);
      console.log("ANNOTATED IMAGE URL:", result?.annotated_image_url);

      console.log(
        "PROCESSED ORIGINAL URL:",
        getImageUrl(result?.original_image_url)
      );

      console.log(
        "PROCESSED ANNOTATED URL:",
        getImageUrl(result?.annotated_image_url)
      );

      setInspectionResult({
        ...result,
        requested_agent_ids: agentsToExecute,
        execution_mode: runMode,
      });

      setFormMessage(
        result?.message || "Inspection workflow completed successfully."
      );

      const executedAgents = result?.executed_agents || [];

      setAgents((current) =>
        current.map((agent) => ({
          ...agent,
          status: executedAgents.includes(
            agent.id === "risk_assessment" ? "risk_assessment_agent" :
            agent.id === "safety" ? "hazard_analysis_agent" :
            agent.id === "compliance" ? "compliance_agent" :
            agent.id === "insurance" ? "insurance_agent" :
            agent.id === "reporting" ? "reporting_agent" : ""
          )
            ? "Active"
            : "Ready",
        }))
      );

    } catch (error) {
      setFormMessage(
        error.message || "Inspection execution failed. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCount = agents.filter(
    (agent) => agent.status === "Active"
  ).length;

  const availableCount = agents.filter(
    (agent) => agent.integrated
  ).length;

  const refreshAgents = () => {
    setAgents((current) =>
      current.map((agent) => ({
        ...agent,
        status: agent.integrated ? "Ready" : "Not connected",
      }))
    );
  };

  return (
    <div className="agents-page">
      <style>{`
        .agents-page {
          --ag-border:#263449;
          --ag-text:#edf3fb;
          --ag-muted:#8fa2bc;
          --ag-orange:#f97316;
          width:100%;
          min-width:0;
          display:flex;
          flex-direction:column;
          gap:20px;
          color:var(--ag-text);
          font-family:"DM Sans",sans-serif;
        }
        .agents-page * {box-sizing:border-box}
        .agents-page button {font:inherit;cursor:pointer}
        .ag-spin {animation:ag-spin 1s linear infinite}
        @keyframes ag-spin {to {transform:rotate(360deg)}}
        .agents-page h1,.agents-page h2,.agents-page h3,.agents-page p {margin-top:0}
        .ag-header {
          display:flex;justify-content:space-between;align-items:flex-start;
          flex-wrap:wrap;gap:16px;
        }
        .ag-eyebrow {
          display:flex;gap:8px;align-items:center;margin-bottom:10px;
          color:#fb923c;font-size:10px;font-weight:800;letter-spacing:.8px;
        }
        .ag-title {
          margin:0;font-size:clamp(26px,3vw,34px);
          font-weight:800;letter-spacing:-1px;
        }
        .ag-subtitle {
          margin:9px 0 0;color:var(--ag-muted);font-size:12px;line-height:1.8;
        }
        .ag-button {
          display:inline-flex;justify-content:center;align-items:center;gap:8px;
          min-height:39px;padding:9px 13px;border:1px solid var(--ag-border);
          border-radius:9px;background:#172235;color:#dce6f4;
          font-size:11px;font-weight:750;text-decoration:none;
        }
        .ag-button-primary {
          background:var(--ag-orange);border-color:var(--ag-orange);color:white;
        }
        .ag-button:hover {border-color:#fb923c}
        .ag-button:disabled {opacity:.55;cursor:not-allowed}
        .ag-hero {
          display:flex;align-items:center;justify-content:space-between;gap:20px;
          padding:24px;border:1px solid #2b3b52;border-radius:14px;
          background:radial-gradient(ellipse at 85% 40%,rgba(249,115,22,.14),transparent 35%),linear-gradient(115deg,#142136,#101827);
        }
        .ag-hero h2 {margin:10px 0 8px;font-size:24px;font-weight:800}
        .ag-hero p {margin:0;color:#9aacc3;font-size:12px;line-height:1.8}
        .ag-hero-icon {
          display:grid;place-items:center;flex:0 0 65px;height:65px;
          border:1px solid rgba(249,115,22,.3);border-radius:18px;
          color:#fb923c;background:rgba(249,115,22,.12);
        }
        .ag-stats {
          display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;
        }
        .ag-stat {
          padding:17px;border:1px solid var(--ag-border);border-radius:12px;
          background:linear-gradient(145deg,#121d2d,#101827);
        }
        .ag-stat-label {color:var(--ag-muted);font-size:11px}
        .ag-stat-value {margin-top:12px;font-size:28px;font-weight:800}
        .ag-stat-foot {
          display:flex;align-items:center;gap:6px;margin-top:8px;
          color:var(--ag-muted);font-size:10px;
        }
        .ag-panel {
          min-width:0;padding:21px;border:1px solid var(--ag-border);
          border-radius:14px;background:linear-gradient(145deg,#111b2a,#0f1725);
        }
        .ag-panel-head {
          display:flex;align-items:flex-start;justify-content:space-between;
          flex-wrap:wrap;gap:12px;margin-bottom:18px;
        }
        .ag-panel-head h2 {margin:0;font-size:15px;font-weight:800}
        .ag-panel-head p {margin:6px 0 0;color:var(--ag-muted);font-size:11px;line-height:1.7}
        .ag-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
        .ag-card {
          display:flex;flex-direction:column;min-width:0;padding:18px;
          border:1px solid var(--ag-border);border-radius:12px;
          background:linear-gradient(145deg,#121d2d,#0d1522);
        }
        .ag-card-top {
          display:flex;justify-content:space-between;align-items:center;
          gap:10px;margin-bottom:15px;
        }
        .ag-agent-icon {
          display:grid;place-items:center;width:44px;height:44px;border-radius:11px;
        }
        .ag-agent-icon.red {color:#fb7185;background:rgba(244,63,94,.1)}
        .ag-agent-icon.blue {color:#60a5fa;background:rgba(59,130,246,.1)}
        .ag-agent-icon.purple {color:#a78bfa;background:rgba(139,92,246,.1)}
        .ag-agent-icon.green {color:#34d399;background:rgba(16,185,129,.1)}
        .ag-status {
          padding:6px 9px;border-radius:7px;font-size:10px;font-weight:750;
          color:#fbbf24;background:rgba(245,158,11,.08);
          border:1px solid rgba(245,158,11,.2);
        }
        .ag-status.active {
          color:#34d399;background:rgba(52,211,153,.08);
          border-color:rgba(52,211,153,.2);
        }
        .ag-status.unavailable {color:#8fa2bc}
        .ag-category {
          margin-bottom:7px;color:#fbad70;font-size:9px;
          font-weight:800;letter-spacing:.7px;
        }
        .ag-card h3 {margin:0 0 8px;font-size:15px}
        .ag-description {
          min-height:55px;margin:0 0 15px;color:#9aacc3;
          font-size:11px;line-height:1.8;
        }
        .ag-meta {
          display:flex;justify-content:space-between;gap:10px;padding:12px 0;
          border-top:1px solid rgba(143,162,188,.15);
          border-bottom:1px solid rgba(143,162,188,.15);font-size:10px;
        }
        .ag-meta span {color:var(--ag-muted)}
        .ag-meta strong {text-align:right}
        .ag-card-bottom {
          display:flex;justify-content:space-between;align-items:center;
          gap:10px;margin-top:14px;
        }
        .ag-findings {color:var(--ag-muted);font-size:10px}
        .ag-quick-grid {
          display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;
        }
        .ag-quick-card {
          display:flex;gap:12px;padding:16px;border:1px solid var(--ag-border);
          border-radius:11px;background:#111b2a;color:inherit;text-decoration:none;
        }
        .ag-quick-card h3 {margin:0 0 7px;font-size:12px}
        .ag-quick-card p {margin:0;color:var(--ag-muted);font-size:10px;line-height:1.7}
        .ag-quick-copy span {
          display:flex;align-items:center;gap:5px;margin-top:10px;
          color:#fbad70;font-size:10px;
        }
        .ag-form-grid {
          display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;
        }
        .ag-field {display:flex;flex-direction:column;gap:7px;min-width:0}
        .ag-field label,.ag-field-label {
          color:#cbd7e7;font-size:10px;font-weight:750;letter-spacing:.25px;
        }
        .ag-field input,.ag-field textarea,.ag-field select {
          width:100%;min-height:40px;padding:10px 12px;border:1px solid #304158;
          border-radius:8px;background:#0c1522;color:#edf3fb;font:inherit;
          font-size:11px;outline:none;
        }
        .ag-field textarea {min-height:82px;resize:vertical}
        .ag-field input:focus,.ag-field textarea:focus,.ag-field select:focus {
          border-color:#f97316;box-shadow:0 0 0 2px rgba(249,115,22,.12);
        }
        .ag-upload {
          display:flex;align-items:center;justify-content:center;gap:12px;
          min-height:104px;padding:16px;border:1px dashed #52647c;border-radius:10px;
          background:rgba(15,23,37,.65);color:#9aacc3;text-align:center;
        }
        .ag-upload strong {display:block;margin-bottom:5px;color:#e7edf6;font-size:11px}
        .ag-upload input {max-width:220px;font-size:10px}
        .ag-mode-row {display:flex;flex-wrap:wrap;gap:9px}
        .ag-mode-option {
          display:flex;align-items:center;gap:8px;padding:10px 13px;
          border:1px solid #304158;border-radius:8px;background:#0c1522;
          color:#cbd7e7;font-size:11px;font-weight:700;cursor:pointer;
        }
        .ag-mode-option.selected {
          border-color:#f97316;background:rgba(249,115,22,.1);color:#fdba74;
        }
        .ag-mode-option input {accent-color:#f97316}
        .ag-select-grid {
          display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;
        }
        .ag-select-card {
          display:flex;align-items:flex-start;gap:10px;padding:12px;
          border:1px solid #304158;border-radius:9px;background:#0c1522;
          cursor:pointer;min-width:0;
        }
        .ag-select-card.selected {
          border-color:rgba(249,115,22,.75);background:rgba(249,115,22,.07);
        }
        .ag-select-card input {margin-top:3px;accent-color:#f97316}
        .ag-select-card strong {display:block;color:#e7edf6;font-size:11px}
        .ag-select-card small {display:block;margin-top:4px;color:#8fa2bc;font-size:9px;line-height:1.6}
        .ag-form-footer {
          display:flex;align-items:center;justify-content:space-between;gap:14px;
          flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid rgba(143,162,188,.15);
        }
        .ag-form-note {color:#8fa2bc;font-size:10px;line-height:1.7}
        .ag-form-message {
          margin-top:14px;padding:11px 13px;border:1px solid rgba(249,115,22,.25);
          border-radius:8px;background:rgba(249,115,22,.07);color:#fdba74;
          font-size:10px;line-height:1.7;
        }
        .ag-report-note {
          display:flex;align-items:center;gap:9px;margin-top:13px;padding:11px 12px;
          border:1px solid rgba(52,211,153,.18);border-radius:8px;
          background:rgba(52,211,153,.05);color:#9fb9b1;font-size:10px;
        }
        .ag-result-ready {
          display:flex;align-items:center;justify-content:space-between;gap:18px;
          flex-wrap:wrap;padding:18px;border:1px solid rgba(52,211,153,.25);
          border-radius:12px;background:linear-gradient(120deg,rgba(16,185,129,.09),rgba(17,27,42,.96));
        }
        .ag-result-ready h3 {margin:0 0 6px;font-size:14px;color:#e7edf6}
        .ag-result-ready p {margin:0;color:#9aacc3;font-size:11px;line-height:1.7}
        .ag-result-metrics {display:flex;gap:18px;flex-wrap:wrap;margin-top:12px}
        .ag-result-metric strong {display:block;font-size:17px;color:#edf3fb}
        .ag-result-metric span {font-size:9px;color:#8fa2bc}
        .ag-report-overlay {
          position:fixed;inset:0;z-index:10000;display:flex;align-items:center;
          justify-content:center;padding:22px;background:rgba(2,6,12,.82);
          backdrop-filter:blur(7px);
        }
        .ag-report-modal {
          width:min(980px,100%);max-height:min(92vh,1000px);overflow:auto;
          border:1px solid #34465e;border-radius:16px;background:#101b2a;
          color:#edf3fb;box-shadow:0 28px 90px rgba(0,0,0,.55);
        }
        .ag-report-head {
          position:sticky;top:0;z-index:2;display:flex;align-items:center;
          justify-content:space-between;gap:14px;padding:17px 22px;
          border-bottom:1px solid #263449;background:rgba(16,27,42,.97);backdrop-filter:blur(8px);
        }
        .ag-report-head small {display:block;color:#fbad70;font-size:9px;font-weight:800;letter-spacing:.8px;margin-bottom:5px}
        .ag-report-head h2 {margin:0;font-size:17px}
        .ag-report-actions {display:flex;gap:8px;align-items:center}
        .ag-report-icon-btn {display:grid;place-items:center;width:34px;height:34px;border:1px solid #34465e;border-radius:8px;background:#172235;color:#dce6f4}
        .ag-report-body {padding:22px;display:flex;flex-direction:column;gap:18px}
        .ag-report-overview {padding:20px;border:1px solid #34465e;border-radius:12px;background:linear-gradient(120deg,#17263a,#101827)}
        .ag-report-title-row {display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap}
        .ag-report-title-row h1 {margin:0 0 7px;font-size:clamp(20px,3vw,27px);letter-spacing:-.5px}
        .ag-report-title-row p {margin:0;color:#9aacc3;font-size:11px;line-height:1.7}
        .ag-risk-pill {padding:8px 12px;border-radius:8px;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.3);color:#fca5a5;font-size:11px;font-weight:800;text-transform:uppercase}
        .ag-report-kpis {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:18px}
        .ag-report-kpi {padding:12px;border:1px solid rgba(143,162,188,.17);border-radius:9px;background:rgba(5,12,22,.28)}
        .ag-report-kpi strong {display:block;font-size:21px;margin-bottom:4px}
        .ag-report-kpi span {font-size:9px;color:#9aacc3}
        .ag-report-section {padding:17px;border:1px solid #263449;border-radius:11px;background:#111d2d}
        .ag-report-section h3 {margin:0 0 13px;font-size:13px}
        .ag-report-section p {color:#a9b8cb;font-size:11px;line-height:1.8;margin:0}
        .ag-report-image {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .ag-report-image figure {margin:0;min-width:0}
        .ag-report-image img {display:block;width:100%;max-height:300px;object-fit:contain;border-radius:8px;background:#080f19;border:1px solid #304158}
        .ag-report-image figcaption {margin-top:7px;color:#8fa2bc;font-size:9px}
        .ag-report-findings {display:flex;flex-direction:column;gap:10px}
        .ag-report-finding {padding:13px;border:1px solid #304158;border-radius:9px;background:#0c1522}
        .ag-report-finding-top {display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:7px}
        .ag-report-finding strong {font-size:11px}
        .ag-severity {font-size:9px;font-weight:800;padding:5px 8px;border-radius:6px;background:rgba(239,68,68,.12);color:#fca5a5}
        .ag-severity.medium {background:rgba(245,158,11,.12);color:#fcd34d}
        .ag-report-finding p {margin:0 0 6px;color:#a9b8cb;font-size:10px;line-height:1.7}
        .ag-report-finding small {color:#8fa2bc;font-size:9px}
        .ag-report-actions-list {display:flex;flex-direction:column;gap:9px;counter-reset:actions}
        .ag-report-action {display:flex;gap:11px;padding:11px;border-radius:8px;background:#0c1522;border:1px solid #304158}
        .ag-report-action b {display:grid;place-items:center;flex:0 0 24px;height:24px;border-radius:7px;background:rgba(249,115,22,.13);color:#fbad70;font-size:10px}
        .ag-report-action span {font-size:10px;color:#dce6f4;line-height:1.7}
        .ag-report-two-col {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .ag-report-note {padding:12px;border-radius:8px;background:rgba(245,158,11,.07);border:1px solid rgba(245,158,11,.2);color:#fcd9a5;font-size:10px;line-height:1.7}
        .ag-report-footer {padding:15px 22px;border-top:1px solid #263449;color:#8fa2bc;font-size:9px;line-height:1.7}
        @media print {
          body * {visibility:hidden !important}
          .ag-report-modal,.ag-report-modal * {visibility:visible !important}
          .ag-report-overlay {position:absolute;inset:0;padding:0;background:white}
          .ag-report-modal {width:100%;max-height:none;overflow:visible;border:0;box-shadow:none;background:white;color:#111}
          .ag-report-head {position:static;background:white;color:#111}
          .ag-report-icon-btn,.ag-report-actions {display:none !important}
          .ag-report-section,.ag-report-overview,.ag-report-finding,.ag-report-action {break-inside:avoid;background:white;color:#111;border-color:#ddd}
          .ag-report-section p,.ag-report-finding p,.ag-report-action span,.ag-report-footer {color:#333}
        }
        @media(max-width:700px) {
          .ag-report-overlay {padding:8px}
          .ag-report-body {padding:12px}
          .ag-report-kpis {grid-template-columns:repeat(2,minmax(0,1fr))}
          .ag-report-image,.ag-report-two-col {grid-template-columns:1fr}
        }
        @media(max-width:950px) {
          .ag-stats {grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media(max-width:700px) {
          .ag-grid,.ag-quick-grid,.ag-form-grid,.ag-select-grid {grid-template-columns:1fr}
          .ag-panel {padding:15px}
          .ag-card-bottom {align-items:flex-start;flex-direction:column}
          .ag-card-bottom button {width:100%}
        }
        @media(max-width:480px) {
          .ag-stats {gap:8px}
          .ag-stat {padding:12px}
          .ag-stat-value {font-size:23px}
          .ag-hero {padding:17px}
          .ag-hero-icon {display:none}
        }
      `}</style>

      {/* HEADER */}
      <header className="ag-header">
        <div>
          <div className="ag-eyebrow">
            <Bot size={14} /> CONSTRUCTSAFE INTELLIGENCE
          </div>
          <h1 className="ag-title">AI Safety Agents</h1>
          <p className="ag-subtitle">
            Execute construction safety analysis and monitor agent activity
            from one workspace.
          </p>
        </div>

        <Link
          to="/dashboard/risk-workspace"
          className="ag-button ag-button-primary"
        >
          <Sparkles size={15} />
          Risk Workspace
          <ArrowRight size={14} />
        </Link>
      </header>

      {/* HERO */}
      <section className="ag-hero">
        <div>
          <div className="ag-eyebrow">
            <Zap size={14} /> AGENT CONTROL CENTER
          </div>
          <h2>Intelligence for safer construction sites.</h2>
          <p>
            Run YOLO detection, LangGraph Safety Agent and site risk analysis
            from a dedicated execution workspace.
          </p>
        </div>
        <div className="ag-hero-icon">
          <Bot size={35} />
        </div>
      </section>

      {/* STATISTICS */}
      <section className="ag-stats">
        <article className="ag-stat">
          <span className="ag-stat-label">Configured agents</span>
          <div className="ag-stat-value">{agents.length}</div>
          <div className="ag-stat-foot">
            <Bot size={13} /> Registered agent modules
          </div>
        </article>

        <article className="ag-stat">
          <span className="ag-stat-label">Active agents</span>
          <div className="ag-stat-value">{activeCount}</div>
          <div className="ag-stat-foot">
            <CheckCircle2 size={13} /> Executed successfully
          </div>
        </article>

        <article className="ag-stat">
          <span className="ag-stat-label">Recorded findings</span>
          <div className="ag-stat-value">—</div>
          <div className="ag-stat-foot">
            <TrendingUp size={13} /> Open an inspection for latest findings
          </div>
        </article>

        <article className="ag-stat">
          <span className="ag-stat-label">Integrated agents</span>
          <div className="ag-stat-value">
            {availableCount}/{agents.length}
          </div>
          <div className="ag-stat-foot">
            <Activity size={13} /> Backend integration
          </div>
        </article>
      </section>

      {/* UNIFIED INSPECTION FORM */}
      <section className="ag-panel">
        <div className="ag-panel-head">
          <div>
            <h2>New Safety Inspection</h2>
            <p>
              Upload a site image, add inspection details and choose how the AI
              agents should process the inspection.
            </p>
          </div>
          <span className="ag-status active">Workflow ready</span>
        </div>

        <form onSubmit={handleInspectionSubmit}>
          <div className="ag-form-grid">
            <div className="ag-field">
              <label htmlFor="ag-inspection-name">Inspection name *</label>
              <input
                id="ag-inspection-name"
                type="text"
                placeholder="e.g. Tower A - Weekly Safety Inspection"
                value={inspectionName}
                onChange={(event) => setInspectionName(event.target.value)}
                required
              />
            </div>

            <div className="ag-field">
              <label htmlFor="ag-project-id">Project ID</label>
              <input
                id="ag-project-id"
                type="number"
                min="1"
                placeholder="Enter project ID"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
              />
            </div>

            <div className="ag-field">
              <label htmlFor="ag-location">Site location</label>
              <input
                id="ag-location"
                type="text"
                placeholder="Enter construction site location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
              />
            </div>

            <div className="ag-field">
              <label htmlFor="ag-image">Construction-site image *</label>
              <div className="ag-upload">
                <div>
                  <strong>{imageFile ? imageFile.name : "Upload inspection image"}</strong>
                  <span>JPG, JPEG, PNG or WEBP</span>
                </div>
                <input
                  id="ag-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => setImageFile(event.target.files?.[0] || null)}
                  required
                />
              </div>
            </div>

            <div className="ag-field" style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="ag-notes">Additional notes</label>
              <textarea
                id="ag-notes"
                placeholder="Add site conditions or inspection instructions (optional)"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            <div className="ag-panel-head" style={{ marginBottom: 12 }}>
              <div>
                <h2>Select Agent Execution Mode</h2>
                <p>Choose whether to run the complete workflow or specific agents.</p>
              </div>
            </div>

            <div className="ag-mode-row">
              <label className={`ag-mode-option ${runMode === "all" ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="agent-run-mode"
                  value="all"
                  checked={runMode === "all"}
                  onChange={() => setRunMode("all")}
                />
                Run All Agents
              </label>
              <label className={`ag-mode-option ${runMode === "single" ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="agent-run-mode"
                  value="single"
                  checked={runMode === "single"}
                  onChange={() => setRunMode("single")}
                />
                Single Agent
              </label>
              <label className={`ag-mode-option ${runMode === "custom" ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="agent-run-mode"
                  value="custom"
                  checked={runMode === "custom"}
                  onChange={() => setRunMode("custom")}
                />
                Custom Selection
              </label>
            </div>
          </div>

          {runMode === "single" && (
            <div className="ag-field" style={{ marginTop: 17, maxWidth: 420 }}>
              <label htmlFor="ag-single-agent">Choose one agent</label>
              <select
                id="ag-single-agent"
                value={selectedAgent}
                onChange={(event) => setSelectedAgent(event.target.value)}
              >
                {selectableAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>{agent.name}</option>
                ))}
              </select>
            </div>
          )}

          {runMode === "custom" && (
            <div style={{ marginTop: 17 }}>
              <div className="ag-field-label" style={{ marginBottom: 10 }}>
                Choose agents to execute
              </div>
              <div className="ag-select-grid">
                {selectableAgents.map((agent) => {
                  const Icon = agent.icon;
                  const checked = selectedAgents.includes(agent.id);
                  return (
                    <label
                      className={`ag-select-card ${checked ? "selected" : ""}`}
                      key={agent.id}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAgent(agent.id)}
                      />
                      <Icon size={18} color="#fb923c" />
                      <span>
                        <strong>{agent.name}</strong>
                        <small>{agent.description}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="ag-report-note">
            <CheckCircle2 size={15} />
            Reporting Agent is reserved for the final step and consolidates the
            results of the agents that run.
          </div>

          {formMessage && <div className="ag-form-message" role="status">{formMessage}</div>}

          <div className="ag-form-footer">
            <span className="ag-form-note">
              * Required fields. Your existing workspace navigation remains unchanged.
            </span>
            <button type="submit" className="ag-button ag-button-primary" disabled={isSubmitting}>
              {isSubmitting ? <RefreshCw size={14} className="ag-spin" /> : <Play size={14} />}
              {isSubmitting ? "Running Agents..." : runMode === "all" ? "Run All Agents" : runMode === "single" ? "Run Selected Agent" : "Run Selected Agents"}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </section>

      {inspectionResult && (
        <section className="ag-panel">
          <div className="ag-result-ready">
            <div>
              <div className="ag-eyebrow" style={{ marginBottom: 7 }}>
                <CheckCircle2 size={14} /> INSPECTION ANALYSIS COMPLETED
              </div>
              <h3>Your final inspection report is ready</h3>
              <p>
                The AI agents have completed the site analysis. Review the identified
                safety findings, overall risk, and recommended corrective actions.
              </p>
              <div className="ag-result-metrics">
                <div className="ag-result-metric">
                  <strong>{inspectionResult.hazard_analysis?.total_hazards ?? inspectionResult.inspection_report?.safety_summary?.total_hazards ?? 0}</strong>
                  <span>Potential findings</span>
                </div>
                <div className="ag-result-metric">
                  <strong>{inspectionResult.risk_assessment?.risk_level || inspectionResult.inspection_report?.risk_assessment?.risk_level || "Needs review"}</strong>
                  <span>Overall risk level</span>
                </div>
                <div className="ag-result-metric">
                  <strong>{inspectionResult.alert_generation_agent?.total_alerts ?? inspectionResult.inspection_report?.alert_summary?.total_alerts ?? 0}</strong>
                  <span>Alerts generated</span>
                </div>
              </div>
            </div>
            <button type="button" className="ag-button ag-button-primary" onClick={() => setIsReportOpen(true)}>
              <FileText size={15} /> View Final Inspection Report <ArrowRight size={14} />
            </button>
          </div>
        </section>
      )}

      {inspectionResult && isReportOpen && (() => {
        // Alerts are always included.
        const includeAlerts = true;
        const report = inspectionResult.inspection_report || {};
        const overview = report.inspection_overview || {};
        const sections = report.sections || {};

        const requestedAgents = new Set(
          inspectionResult.requested_agent_ids || []
        );

        const includeSafety = requestedAgents.has("safety");
        const includeRisk = requestedAgents.has("risk_assessment");
        const includeCompliance = requestedAgents.has("compliance");
        const includeInsurance = requestedAgents.has("insurance");

        const safety = includeSafety
          ? sections.safety_summary || {}
          : {};

        const risk = includeRisk
          ? sections.risk_assessment || {}
          : {};

        const compliance = includeCompliance
          ? sections.compliance_assessment || {}
          : {};

        const insurance = includeInsurance
          ? sections.insurance_assessment || {}
          : {};

        const alerts = sections.alert_summary || {
          total_alerts: 0,
          alerts: [],
        };
        const hazards = includeSafety
          ? safety.hazards || []
          : [];
        const recommendations = [
          ...(includeSafety ? safety.recommendations || [] : []),
          ...(includeRisk ? risk.recommendations || [] : []),
          ...(includeCompliance ? compliance.recommendations || [] : []),
          ...(includeInsurance ? insurance.recommendations || [] : []),
        ];
        const actions = [];
        const riskLevel = includeRisk
          ? risk.risk_level || "Needs Review"
          : "Not assessed";
        const annotatedUrl = getImageUrl(inspectionResult.annotated_image_url);
        const originalUrl = getImageUrl(inspectionResult.original_image_url);

        const summaryParts = [];
        if (includeSafety && safety.assessment_message) {
          summaryParts.push(safety.assessment_message);
        }
        if (includeRisk && risk.summary) {
          summaryParts.push(risk.summary);
        }
        if (includeCompliance && compliance.summary) {
          summaryParts.push(compliance.summary);
        }
        if (includeInsurance && insurance.summary) {
          summaryParts.push(insurance.summary);
        }
        // const executiveSummary = summaryParts.length
        //   ? summaryParts.join(" ")
        //   : "No additional summary was returned by the selected agents.";

        const severityClass = (value) => String(value || "").toLowerCase() === "medium" ? "medium" : "";
        return (
          <div className="ag-report-overlay" role="dialog" aria-modal="true" aria-label="Final inspection report" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsReportOpen(false); }}>
            <div className="ag-report-modal">
              <header className="ag-report-head">
                <div>
                  <small>CONSTRUCTSAFE AI · REPORTING AGENT</small>
                  <h2>Final Inspection Report</h2>
                </div>
                <div className="ag-report-actions">
                  <button type="button" className="ag-button" onClick={() => window.print()}><Printer size={14} /> Print / Save PDF</button>
                  <button type="button" className="ag-report-icon-btn" aria-label="Close report" onClick={() => setIsReportOpen(false)}><X size={17} /></button>
                </div>
              </header>

              <div className="ag-report-body">
                <section className="ag-report-overview">
                  <div className="ag-report-title-row">
                    <div>
                      <h1>Construction Safety Inspection Report</h1>
                      <p>{overview.inspection_name || inspectionResult.inspection_name || "Site Safety Inspection"} · {overview.project_name || inspectionResult.project_name || "Project not specified"}</p>
                      <p>{overview.location || inspectionResult.location || "Location not specified"} · Inspection #{inspectionResult.inspection_id}</p>
                    </div>
                    {includeRisk && (
                      <span className="ag-risk-pill">{riskLevel} Risk</span>
                    )}
                  </div>
                  <div className="ag-report-kpis">
                    {includeRisk && (
                      <div className="ag-report-kpi"><strong>{risk.risk_score ?? "—"}<small style={{fontSize:10,color:"#9aacc3"}}>/100</small></strong><span>Risk score</span></div>
                    )}
                    <div className="ag-report-kpi"><strong>{safety.total_hazards ?? hazards.length}</strong><span>Potential findings</span></div>
                    <div className="ag-report-kpi"><strong>{alerts.total_alerts ?? alerts.alerts?.length ?? 0}</strong><span>Alerts generated</span></div>
                    {/* <div className="ag-report-kpi"><strong>{detection.total_detections ?? 0}</strong><span>Image observations</span></div> */}
                  </div>
                </section>

                {/* <section className="ag-report-section">
                  <h3>Executive Summary</h3>
                  <p>{executiveSummary}</p>
                </section> */}

                {(reportImages.original ||
                  reportImages.annotated ||
                  reportImages.ppe) && (
                  <section className="ag-report-section">
                    <h3>Site Image Review</h3>

                    <div className="ag-report-image">
                      {reportImages.original && (
                        <figure>
                          <img
                            src={reportImages.original}
                            alt="Original construction site"
                          />
                          <figcaption>Original uploaded image</figcaption>
                        </figure>
                      )}

                      {reportImages.annotated && (
                        <figure>
                          <img
                            src={reportImages.annotated}
                            alt="AI annotated construction site"
                          />
                          <figcaption>YOLO detection annotation</figcaption>
                        </figure>
                      )}

                      {reportImages.ppe && (
                        <figure>
                          <img
                            src={reportImages.ppe}
                            alt="PPE annotated construction site"
                          />
                          <figcaption>PPE detection annotation</figcaption>
                        </figure>
                      )}
                    </div>
                  </section>
                )}

                {includeSafety && (
                  <section className="ag-report-section">
                    <h3>Identified Safety Findings</h3>
                    {hazards.length ? (
                      <div className="ag-report-findings">
                        {hazards.map((hazard, index) => (
                          <article className="ag-report-finding" key={`${hazard.hazard || hazard.detected_class || "finding"}-${index}`}>
                            <div className="ag-report-finding-top">
                              <strong>{hazard.hazard || hazard.title || "Safety observation"}</strong>
                              <span className={`ag-severity ${severityClass(hazard.severity)}`}>{hazard.severity || "Review"}</span>
                            </div>
                            <p>{hazard.description || hazard.exposure || "This observation requires site verification."}</p>
                            {/* <p><b>Recommended action:</b> {hazard.recommendation || "Review the observation and apply appropriate site controls."}</p> */}
                            <small>{hazard.category || "Site observation"}{hazard.confidence != null ? ` · Model confidence ${(Number(hazard.confidence) * 100).toFixed(1)}%` : ""} · Verification required</small>
                          </article>
                        ))}
                      </div>
                    ) : <p>No hazards were identified by the current assessment. This does not replace a physical site inspection.</p>}
                  </section>
                )}

                {includeRisk && (
                  <section className="ag-report-section">
                    <h3>Risk Assessment</h3>
                    <div className="ag-report-title-row" style={{alignItems:"center",marginBottom:10}}>
                      <p>Calculated risk score</p><strong style={{fontSize:18}}>{risk.risk_score ?? "—"} / 100</strong>
                    </div>
                    <div style={{height:9,background:"#263449",borderRadius:99,overflow:"hidden"}}>
                      <div style={{height:"100%",width:`${Math.max(0,Math.min(100,Number(risk.risk_score)||0))}%`,background:riskLevel.toLowerCase()==="critical"||riskLevel.toLowerCase()==="high"?"#ef4444":"#f59e0b",borderRadius:99}} />
                    </div>
                    <p style={{marginTop:10}}>Risk classification: <b>{riskLevel}</b>. Scoring method: {risk.scoring_method || "Rule-based assessment"}.</p>
                  </section>
                )}

                {/* <section className="ag-report-section">
                  <h3>05 · Corrective Action Plan</h3>
                  {actions.length ? <div className="ag-report-actions-list">{actions.map((item,index)=><div className="ag-report-action" key={item.action_id || index}><b>{index+1}</b><span><strong>{item.hazard || "Safety action"}</strong><br/>{item.action || item.description || "Review and address this finding."}<br/><small style={{color:"#8fa2bc"}}>Priority: {item.priority || "Review"} · Status: {item.status || "Pending Review"}</small></span></div>)}</div> : recommendations.length ? <div className="ag-report-actions-list">{recommendations.map((item,index)=><div className="ag-report-action" key={index}><b>{index+1}</b><span>{item}</span></div>)}</div> : <p>No corrective actions were returned. Manual review is recommended.</p>}
                </section> */}

                <div className="ag-report-two-col">
                  {includeCompliance && (
                    <section className="ag-report-section">
                      <h3>Compliance Review</h3>
                      <p>{compliance.total_requirements > 0 ? `${compliance.total_requirements} requirements reviewed; ${compliance.potential_issues || 0} potential issues and ${compliance.insufficient_evidence || 0} requiring more evidence.` : "Not assessed: no compliance checklist requirements were supplied for this inspection."}</p>
                      {(compliance.recommendations || []).map((item,index)=><p key={index} style={{marginTop:7}}>• {item}</p>)}
                    </section>
                  )}
                  {includeInsurance && (
                    <section className="ag-report-section">
                      <h3>Insurance Review</h3>
                      <p>{insurance.total_exposures ?? insurance.insurance_exposures?.length ?? 0} potential insurance exposure(s) identified. Policy coverage and claim eligibility have not been verified.</p>
                      {(insurance.recommendations || []).map((item,index)=><p key={index} style={{marginTop:7}}>• {item}</p>)}
                    </section>
                  )}
                </div>

                <section className="ag-report-section">
                  <h3>Recommendations</h3>
                  {/* <p>{alerts.total_alerts ?? alerts.alerts?.length ?? 0} alerts were generated for this inspection.</p> */}
                  {recommendations.map((item,index)=><p key={index} style={{marginTop:7}}>• {item}</p>)}
                </section>

                <div className="ag-report-note">
                  <strong>Human verification required.</strong> AI-generated findings are preliminary observations, not confirmed violations or legal certifications. A qualified site safety professional must verify the image findings, assess site conditions, and determine the appropriate controls. Insurance coverage and compliance certification are not established by this report.
                </div>
              </div>
              <footer className="ag-report-footer">
                Report ID: {report.report_id || `inspection-${inspectionResult.inspection_id}`} · Generated: {report.generated_at ? new Date(report.generated_at).toLocaleString() : "Just now"} · Generated by ConstructSafe AI Reporting Agent.
              </footer>
            </div>
          </div>
        );
      })()}

      {/* CONFIGURED AGENTS */}
      <section className="ag-panel">
        <div className="ag-panel-head">
          <div>
            <h2>Available AI Agents</h2>
            <p>These agents are available in the inspection workflow. Reporting runs at the end.</p>
          </div>
        </div>
        <div className="ag-grid">
          {agents.map((agent) => {
            const Icon = agent.icon;
            return (
              <article className="ag-card" key={agent.id}>
                <div className="ag-card-top">
                  <div className={`ag-agent-icon ${agent.color}`}>
                    <Icon size={23} />
                  </div>
                  <span className="ag-status active">{agent.status}</span>
                </div>
                <span className="ag-category">{agent.category}</span>
                <h3>{agent.name}</h3>
                <p className="ag-description">{agent.description}</p>
                <div className="ag-meta">
                  <span>Workflow role</span>
                  <strong>{agent.id === "reporting" ? "Final stage" : "Selectable"}</strong>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* QUICK LINKS */}
      <section className="ag-quick-grid">
        <Link to="/dashboard/site-risks" className="ag-quick-card">
          <ShieldAlert size={22} color="#fb923c" />
          <div className="ag-quick-copy">
            <h3>Site Risk Analysis</h3>
            <p>Review hazards and prioritize site safety issues.</p>
            <span>
              View site risks <ArrowRight size={13} />
            </span>
          </div>
        </Link>

        <Link
          to="/dashboard/inspection-history"
          className="ag-quick-card"
        >
          <Clock3 size={22} color="#fb923c" />
          <div className="ag-quick-copy">
            <h3>Inspection History</h3>
            <p>Review previously saved construction inspections.</p>
            <span>
              View history <ArrowRight size={13} />
            </span>
          </div>
        </Link>
      </section>
    </div>
  );
}
