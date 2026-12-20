import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  ShieldCheck,
  ClipboardCheck,
  Shield,
  UploadCloud,
  Image as ImageIcon,
  X,
  Plus,
  Play,
  MapPin,
  Building2,
  AlertCircle,
  Settings2,
  RotateCcw,
  Sparkles,
  Check,
  Printer,
} from "lucide-react";
import { getProjects } from "../../services/projectsApi";
import { API_BASE_URL, apiRequest } from "../../services/aiApi";
import { executeAgentInspection } from "../../services/agentStudioApi";

/* AGENT CONFIGURATION */
const AVAILABLE_AGENTS = [
  {
    id: "safety",
    name: "Safety Agent",
    description:
      "Analyzes construction-site images, detects PPE violations and identifies potential safety hazards.",
    icon: ShieldCheck,
    color: "blue",
    category: "Safety Analysis",
    capabilities: ["PPE Detection", "Hazard Identification"],
  },
  {
    id: "risk_assessment",
    name: "Risk Assessment Agent",
    description:
      "Evaluates identified hazards, calculates risk scores and determines the severity of construction-site risks.",
    icon: AlertCircle,
    color: "violet",
    category: "Risk Management",
    capabilities: ["Risk Scoring", "Severity Assessment"],
  },
  {
    id: "compliance",
    name: "Compliance Agent",
    description:
      "Evaluates inspection findings against applicable construction safety regulations and compliance requirements.",
    icon: ClipboardCheck,
    color: "emerald",
    category: "Regulatory",
    capabilities: ["Regulation Checks", "Compliance Review"],
  },
  {
    id: "insurance",
    name: "Insurance Agent",
    description:
      "Evaluates identified site risks against recorded insurance policy information and highlights potential coverage concerns.",
    icon: Shield,
    color: "amber",
    category: "Risk Protection",
    capabilities: ["Policy Review", "Coverage Assessment"],
  },
];

const COLOR_CLASSES = {
  blue: "nai-blue",
  violet: "nai-violet",
  amber: "nai-amber",
  emerald: "nai-emerald",
};

function formatLabel(value) {
  return String(value)
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function ReportValue({ value }) {
  if (value === null || value === undefined || value === "") {
    return <span className="nai-report-empty">Not available</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span className={`nai-report-status ${value ? "success" : "warning"}`}>
        {value ? "Yes" : "No"}
      </span>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="nai-report-empty">No information available</span>;
    }

    const primitiveItems = value.every(
      (item) => item === null || ["string", "number", "boolean"].includes(typeof item)
    );

    if (primitiveItems) {
      return (
        <ul className="nai-report-list">
          {value.map((item, index) => (
            <li key={index}>
              <ReportValue value={item} />
            </li>
          ))}
        </ul>
      );
    }

    return (
      <div className="nai-report-nested-list">
        {value.map((item, index) => (
          <div className="nai-report-nested-card" key={index}>
            <ReportValue value={item} />
          </div>
        ))}
      </div>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value).filter(
      ([, item]) => item !== undefined && item !== null
    );

    if (!entries.length) {
      return <span className="nai-report-empty">No information available</span>;
    }

    return (
      <div className="nai-report-fields">
        {entries.map(([key, item]) => (
          <div className="nai-report-field" key={key}>
            <div className="nai-report-field-label">
              {formatLabel(key)}
            </div>

            <div className="nai-report-field-value">
              <ReportValue value={item} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return <span className="nai-report-text">{String(value)}</span>;
}

function AuthenticatedExecutionImage({ src, alt }) {
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!src) return;

    let active = true;
    let objectUrl = null;

    const loadImage = async () => {
      try {
        const imageEndpoint = src.startsWith("http")
          ? src
          : `${API_BASE_URL}${src.startsWith("/") ? "" : "/"}${src}`;

        const blob = await apiRequest(imageEndpoint, {
          responseType: "blob",
        });

        const temporaryUrl = URL.createObjectURL(blob);
        objectUrl = temporaryUrl;

        if (active) {
          setImageUrl(temporaryUrl);
        } else {
          URL.revokeObjectURL(temporaryUrl);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load image.");
        }
      }
    };

    loadImage();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (error) {
    return <div className="text-sm text-red-500">{error}</div>;
  }

  if (!imageUrl) {
    return <div className="text-sm text-gray-500">Loading image...</div>;
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      className="w-full h-full object-contain"
    />
  );
}

export default function NewAgentInspection() {
  const navigate = useNavigate();
  const locationState = useLocation();
  const fileInputRef = useRef(null);

  const initialAgent = locationState.state?.selectedAgent;

  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState("");
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectError, setProjectError] = useState("");
  const [inspectionName, setInspectionName] = useState("");
  const [siteLocation, setSiteLocation] = useState("");
  const [description, setDescription] = useState("");
  const [inspectionType, setInspectionType] = useState("Routine Inspection");

  const [selectedAgents, setSelectedAgents] = useState(() => {
    const validAgentIds = AVAILABLE_AGENTS.map((agent) => agent.id);

    if (initialAgent && validAgentIds.includes(initialAgent)) {
      return [initialAgent];
    }

    return validAgentIds;
  });

  const [images, setImages] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const totalAgents = AVAILABLE_AGENTS.length;
  const allSelected = selectedAgents.length === totalAgents;
  const selectedProjectForDisplay = projects?.find(
    (item) => String(item.id) === String(project)
  );

  const selectedAgentNames = AVAILABLE_AGENTS
    .filter((agent) => selectedAgents.includes(agent.id))
    .map((agent) => agent.name);
  
  useEffect(() => {
    let active = true;

    const loadProjects = async () => {
      try {
        setIsLoadingProjects(true);
        setProjectError("");

        const response = await getProjects();

        const records = Array.isArray(response)
          ? response
          : response?.items ||
            response?.projects ||
            response?.results ||
            [];

        const normalized = records
          .map((item) => ({
            id: item.backendId ?? item.id ?? item.project_id ?? item.projectId,
            name: item.name ?? item.project_name ?? item.projectName,
            location:
              item.location ??
              item.site_address ??
              item.address ??
              "",
          }))
          .filter((item) => item.id != null && item.name);

        if (active) {
          setProjects(normalized);
        }
      } catch (err) {
        if (active) {
          setProjectError(err.message || "Unable to load projects.");
        }
      } finally {
        if (active) {
          setIsLoadingProjects(false);
        }
      }
    };

    loadProjects();

    return () => {
      active = false;
    };
  }, []);

  /* CLEAN UP IMAGE PREVIEWS */
  const imagesRef = useRef([]);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => {
        URL.revokeObjectURL(image.preview);
      });
    };
  }, []);

  /* IMAGE UPLOAD */
  const addImages = (files) => {
    const selectedFiles = Array.from(files || []);

    if (!selectedFiles.length) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    const remaining = Math.max(0, 10 - images.length);
    const acceptedFiles = [];
    const rejectedFiles = [];

    for (const file of selectedFiles) {
      if (!allowedTypes.includes(file.type)) {
        rejectedFiles.push(`${file.name}: unsupported format`);
        continue;
      }

      if (file.size > 10 * 1024 * 1024) {
        rejectedFiles.push(`${file.name}: exceeds 10 MB`);
        continue;
      }

      if (acceptedFiles.length < remaining) {
        acceptedFiles.push(file);
      } else {
        rejectedFiles.push(`${file.name}: maximum 10 images`);
      }
    }

    const newImages = acceptedFiles.map((file) => ({
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      preview: URL.createObjectURL(file),
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2),
    }));

    setImages((previous) => [...previous, ...newImages]);

    if (rejectedFiles.length) {
      setError(
        `${rejectedFiles.length} file(s) skipped. Use JPG, PNG or WEBP, maximum 10 MB each and 10 images total.`
      );
    } else {
      setError("");
    }
  };

  const removeImage = (id) => {
    setImages((previous) => {
      const removed = previous.find((image) => image.id === id);

      if (removed) {
        URL.revokeObjectURL(removed.preview);
      }

      return previous.filter((image) => image.id !== id);
    });
  };

  /* AGENT SELECTION */

  const toggleAgent = (agentId) => {
    setSelectedAgents((previous) =>
      previous.includes(agentId)
        ? previous.filter((id) => id !== agentId)
        : [...previous, agentId]
    );

    setError("");
  };

  const selectAllAgents = () => {
    setSelectedAgents(AVAILABLE_AGENTS.map((agent) => agent.id));
    setError("");
  };

  const clearAgents = () => {
    setSelectedAgents([]);
  };

  /* RESET */
  const resetForm = () => {
    images.forEach((image) => {
      URL.revokeObjectURL(image.preview);
    });
    setExecutionResult(null);
    setProject("");
    setInspectionName("");
    setSiteLocation("");
    setDescription("");
    setInspectionType("Routine Inspection");
    setSelectedAgents(AVAILABLE_AGENTS.map((agent) => agent.id));
    setImages([]);
    setError("");
  };

  /* RUN INSPECTION */
  const handleRunAgents = async () => {
    setError("");

    if (!project) {
      setError("Please select a construction project.");
      return;
    }

    if (images.length === 0) {
      setError("Please upload at least one construction-site image.");
      return;
    }

    if (selectedAgents.length === 0) {
      setError("Please select at least one AI agent.");
      return;
    }

    const selectedProject = projects.find(
      (item) => String(item.id) === String(project)
    );

    if (!selectedProject) {
      setError("Selected project could not be found. Please select it again.");
      return;
    }

    const executionMode =
      selectedAgents.length === AVAILABLE_AGENTS.length
        ? "all"
        : selectedAgents.length === 1
          ? "single"
          : "custom";

    const configuration = {
      projectId: Number(selectedProject.id),
      project: selectedProject.name,
      inspectionName:
        inspectionName.trim() ||
        `Inspection - ${new Date().toLocaleDateString()}`,
      location: siteLocation.trim(),
      description: description.trim(),
      inspectionType,
      selectedAgents,
      executionMode,
      imageCount: images.length,
      createdAt: new Date().toISOString(),
    };

    try {
      setIsSubmitting(true);

      const result = await executeAgentInspection({
        files: images.map((image) => image.file),
        executionName: configuration.inspectionName,
        projectId: configuration.projectId,
        location: configuration.location,
        notes: [
          `Inspection Type: ${inspectionType}`,
          description.trim() ? `Description: ${description.trim()}` : "",
        ].filter(Boolean).join("\n\n"),
        executionMode,
        selectedAgents,
      });

      setExecutionResult({
        ...result,
        configuration,
      });

    } catch (err) {
      console.error("Inspection execution failed:", err);
      setError(
        err.message ||
          "Unable to execute the inspection. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const goBack = () => {
    navigate("/agent-studio");
  };

  return (
    <div className="new-agent-inspection">

      <style>{`
        .new-agent-inspection {
          --nai-bg: #0b1423;
          --nai-card: #111e30;
          --nai-card-alt: #0e1929;
          --nai-border: #25364c;
          --nai-text: #f3f6fc;
          --nai-muted: #91a0b5;
          --nai-blue: #438bfa;

          width: 100%;
          max-width: 1500px;
          margin: 0 auto;
          padding: 3px 0 35px;
          color: var(--nai-text);
          font-family: inherit;
          box-sizing: border-box;
        }

        .new-agent-inspection *,
        .new-agent-inspection *::before,
        .new-agent-inspection *::after {
          box-sizing: border-box;
        }

        .new-agent-inspection button,
        .new-agent-inspection input,
        .new-agent-inspection select,
        .new-agent-inspection textarea {
          font-family: inherit;
        }

        .nai-back {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 0;
          margin-bottom: 23px;
          border: none;
          color: #91a4bd;
          background: transparent;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-back:hover {
          color: #75adff;
          transform: translateX(-3px);
        }

        .nai-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 27px;
        }

        .nai-heading-label {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 9px;
          color: #75aaff;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.8px;
          text-transform: uppercase;
        }

        .nai-header h1 {
          margin: 0;
          color: #f7f9ff;
          font-size: clamp(25px, 3vw, 31px);
          font-weight: 800;
          letter-spacing: -.8px;
        }

        .nai-header-description {
          margin: 9px 0 0;
          max-width: 670px;
          color: #92a1b6;
          font-size: 12px;
          line-height: 1.8;
        }

        .nai-reset-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 11px 15px;
          border: 1px solid #33465e;
          border-radius: 9px;
          color: #c4d0df;
          background: #152338;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
          white-space: nowrap;
        }

        .nai-reset-btn:hover {
          border-color: #647b98;
          background: #20334b;
        }

        /* PROGRESS */

        .nai-progress {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 25px;
        }

        .nai-progress-step {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          padding: 15px;
          border: 1px solid var(--nai-border);
          border-radius: 12px;
          background: var(--nai-card);
        }

        .nai-step-number {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          width: 39px;
          height: 39px;
          border-radius: 10px;
          color: #80b5ff;
          background: rgba(59,130,246,.13);
          font-size: 12px;
          font-weight: 800;
        }

        .nai-step-info {
          min-width: 0;
        }

        .nai-step-info span {
          display: block;
          margin-bottom: 4px;
          color: #71839a;
          font-size: 9px;
          font-weight: 600;
        }

        .nai-step-info strong {
          display: block;
          color: #dce5f1;
          font-size: 11px;
          font-weight: 700;
        }

        /* COMMON PANEL */

        .nai-panel {
          margin-bottom: 20px;
          padding: 23px;
          border: 1px solid var(--nai-border);
          border-radius: 15px;
          background: var(--nai-card);
          box-shadow: 0 8px 24px rgba(0,0,0,.08);
        }

        .nai-panel-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 23px;
        }

        .nai-panel-title-group {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .nai-panel-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          border-radius: 11px;
          color: #78aaff;
          background: rgba(59,130,246,.12);
        }

        .nai-panel-icon.violet {
          color: #b69aff;
          background: rgba(139,92,246,.13);
        }

        .nai-panel-icon.emerald {
          color: #4adea7;
          background: rgba(16,185,129,.12);
        }

        .nai-panel-heading h2 {
          margin: 0;
          color: #f0f4fb;
          font-size: 15px;
          font-weight: 750;
        }

        .nai-panel-heading p {
          margin: 5px 0 0;
          color: #8495aa;
          font-size: 10px;
          line-height: 1.6;
        }

        /* FORM */

        .nai-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
        }

        .nai-field {
          min-width: 0;
        }

        .nai-field.full {
          grid-column: 1 / -1;
        }

        .nai-label {
          display: block;
          margin-bottom: 9px;
          color: #c8d3e1;
          font-size: 11px;
          font-weight: 700;
        }

        .nai-required {
          color: #fb8585;
        }

        .nai-input,
        .nai-select,
        .nai-textarea {
          display: block;
          width: 100%;
          border: 1px solid #33445a;
          border-radius: 9px;
          outline: none;
          color: #e5edf8;
          background: #0d1929;
          font-size: 12px;
          transition: border-color .2s ease, box-shadow .2s ease;
        }

        .nai-input,
        .nai-select {
          height: 44px;
          padding: 0 13px;
        }

        .nai-textarea {
          min-height: 100px;
          padding: 12px 13px;
          resize: vertical;
          line-height: 1.7;
        }

        .nai-input::placeholder,
        .nai-textarea::placeholder {
          color: #687a91;
        }

        .nai-select {
          color-scheme: dark;
          cursor: pointer;
        }

        .nai-input:focus,
        .nai-select:focus,
        .nai-textarea:focus {
          border-color: #438bfa;
          box-shadow: 0 0 0 3px rgba(59,130,246,.12);
        }

        /* UPLOAD */

        .nai-upload-zone {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 215px;
          padding: 28px 20px;
          border: 2px dashed #354a65;
          border-radius: 13px;
          background:
            radial-gradient(ellipse at center, rgba(59,130,246,.07), transparent 65%),
            #0e1929;
          text-align: center;
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-upload-zone:hover,
        .nai-upload-zone.dragging {
          border-color: #438bfa;
          background-color: rgba(59,130,246,.07);
        }

        .nai-upload-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 58px;
          height: 58px;
          margin-bottom: 16px;
          border: 1px solid rgba(59,130,246,.2);
          border-radius: 17px;
          color: #76adff;
          background: rgba(59,130,246,.13);
        }

        .nai-upload-zone h3 {
          margin: 0;
          color: #e7edf7;
          font-size: 13px;
          font-weight: 750;
        }

        .nai-upload-zone p {
          margin: 8px 0 0;
          color: #899ab0;
          font-size: 11px;
          line-height: 1.6;
        }

        .nai-upload-formats {
          margin-top: 15px;
          padding: 6px 10px;
          border: 1px solid #293d56;
          border-radius: 6px;
          color: #8fa1b9;
          background: #142238;
          font-size: 9px;
          font-weight: 600;
        }

        .nai-upload-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 15px;
        }

        .nai-image-count {
          padding: 6px 10px;
          border: 1px solid #34465e;
          border-radius: 7px;
          color: #a8bad0;
          background: #142338;
          font-size: 10px;
          font-weight: 700;
        }

        .nai-uploaded-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 20px 0 12px;
        }

        .nai-uploaded-heading h3 {
          margin: 0;
          color: #dce6f3;
          font-size: 12px;
          font-weight: 750;
        }

        .nai-add-more {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border: 0;
          color: #76adff;
          background: transparent;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }

        .nai-add-more:disabled {
          opacity: .35;
          cursor: not-allowed;
        }

        .nai-image-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 12px;
        }

        .nai-image-card {
          min-width: 0;
          overflow: hidden;
          border: 1px solid #2d4058;
          border-radius: 10px;
          background: #0d1929;
        }

        .nai-image-preview {
          position: relative;
          height: 125px;
          overflow: hidden;
        }

        .nai-image-preview img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .nai-image-remove {
          position: absolute;
          top: 8px;
          right: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 27px;
          height: 27px;
          border: 0;
          border-radius: 7px;
          color: white;
          background: rgba(12,20,33,.85);
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-image-remove:hover {
          background: #dc4040;
        }

        .nai-image-info {
          padding: 9px;
        }

        .nai-image-info p {
          overflow: hidden;
          margin: 0;
          color: #d5deeb;
          font-size: 10px;
          font-weight: 600;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .nai-image-info span {
          display: block;
          margin-top: 5px;
          color: #8091a8;
          font-size: 9px;
        }

        /* AGENT SELECTION */

        .nai-agent-controls {
          display: flex;
          gap: 8px;
        }

        .nai-small-btn {
          padding: 8px 11px;
          border: 1px solid #354b66;
          border-radius: 7px;
          color: #b9c8db;
          background: #142338;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-small-btn:hover {
          border-color: #6482a7;
          background: #1c304a;
        }

        .nai-small-btn.primary {
          border-color: rgba(59,130,246,.4);
          color: #81b5ff;
          background: rgba(59,130,246,.09);
        }

        .nai-selection-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 14px;
          margin-bottom: 16px;
          border: 1px solid #293c55;
          border-radius: 9px;
          background: #0d1929;
        }

        .nai-selection-bar span {
          color: #93a4ba;
          font-size: 11px;
        }

        .nai-selection-bar strong {
          color: #76adff;
          font-size: 12px;
        }

        .nai-agent-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .nai-agent-option {
          display: block;
          width: 100%;
          min-width: 0;
          padding: 17px;
          border: 1px solid #2d4058;
          border-radius: 12px;
          color: inherit;
          background: #0e1929;
          text-align: left;
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-agent-option:hover {
          border-color: #4a6687;
          background: #13233a;
        }

        .nai-agent-option.selected {
          border-color: #438bfa;
          background: linear-gradient(130deg, rgba(59,130,246,.11), rgba(59,130,246,.025));
          box-shadow: inset 0 0 0 1px rgba(59,130,246,.15);
        }

        .nai-agent-option-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .nai-agent-identity {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }

        .nai-agent-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          border: 1px solid var(--agent-border);
          border-radius: 11px;
          color: var(--agent-color);
          background: var(--agent-bg);
        }

        .nai-agent-identity h3 {
          margin: 0;
          color: #eaf0f9;
          font-size: 12px;
          font-weight: 750;
        }

        .nai-agent-identity p {
          margin: 5px 0 0;
          color: #778aa2;
          font-size: 9px;
          letter-spacing: .7px;
        }

        .nai-checkbox {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 21px;
          height: 21px;
          flex-shrink: 0;
          border: 1px solid #53647b;
          border-radius: 6px;
          color: white;
          background: transparent;
          transition: .2s ease;
        }

        .nai-agent-option.selected .nai-checkbox {
          border-color: #347be9;
          background: #2869d8;
        }

        .nai-agent-description {
          min-height: 43px;
          margin: 14px 0;
          color: #92a1b6;
          font-size: 10px;
          line-height: 1.8;
        }

        .nai-agent-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 11px;
          border-top: 1px solid #27394f;
        }

        .nai-agent-category {
          color: #71859e;
          font-size: 9px;
        }

        .nai-agent-state {
          color: #8193aa;
          font-size: 9px;
          font-weight: 700;
        }

        .nai-agent-option.selected .nai-agent-state {
          color: #70aaff;
        }

        .nai-agent-capabilities {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          margin-bottom: 12px;
        }

        .nai-capability {
          padding: 4px 7px;
          border: 1px solid var(--agent-border);
          border-radius: 5px;
          color: var(--agent-color);
          background: var(--agent-bg);
          font-size: 9px;
          font-weight: 600;
        }

        .nai-blue { --agent-color: #70aaff; --agent-bg: rgba(59,130,246,.12); --agent-border: rgba(59,130,246,.25); }
        .nai-violet { --agent-color: #b69aff; --agent-bg: rgba(139,92,246,.12); --agent-border: rgba(139,92,246,.25); }
        .nai-amber { --agent-color: #fbbf24; --agent-bg: rgba(245,158,11,.12); --agent-border: rgba(245,158,11,.25); }
        .nai-emerald { --agent-color: #4adea7; --agent-bg: rgba(16,185,129,.12); --agent-border: rgba(16,185,129,.25); }

        /* ERROR */

        .nai-error {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 14px 16px;
          margin-bottom: 20px;
          border: 1px solid rgba(239,68,68,.25);
          border-radius: 10px;
          color: #ff9696;
          background: rgba(239,68,68,.07);
          font-size: 11px;
          line-height: 1.6;
        }

        .nai-error svg {
          flex-shrink: 0;
        }

        /* SUMMARY */

        .nai-summary {
          padding: 21px 23px;
          margin-bottom: 22px;
          border: 1px solid rgba(59,130,246,.25);
          border-radius: 13px;
          background:
            linear-gradient(115deg, rgba(35,89,164,.14), rgba(59,130,246,.025)),
            #101d30;
        }

        .nai-summary-heading {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 20px;
          color: #85b5ff;
        }

        .nai-summary-heading h2 {
          margin: 0;
          color: #e7effb;
          font-size: 13px;
          font-weight: 750;
        }

        .nai-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 18px;
        }

        .nai-summary-item {
          min-width: 0;
        }

        .nai-summary-item span {
          display: block;
          margin-bottom: 7px;
          color: #8496ae;
          font-size: 10px;
        }

        .nai-summary-item strong {
          display: block;
          overflow: hidden;
          color: #e7edf7;
          font-size: 12px;
          font-weight: 700;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* ACTIONS */

        .nai-footer-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding-top: 20px;
          border-top: 1px solid #29394e;
        }

        .nai-cancel-btn,
        .nai-run-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 12px 19px;
          border-radius: 9px;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          transition: .2s ease;
        }

        .nai-cancel-btn {
          border: 1px solid #36475e;
          color: #bdc9d8;
          background: #152338;
        }

        .nai-cancel-btn:hover {
          background: #23354d;
          border-color: #607792;
        }

        .nai-run-btn {
          border: 1px solid #3479e8;
          color: white;
          background: #2869d8;
          box-shadow: 0 6px 20px rgba(37,99,235,.2);
        }

        .nai-run-btn:hover {
          transform: translateY(-1px);
          background: #4385ed;
          box-shadow: 0 8px 22px rgba(37,99,235,.3);
        }

        .nai-run-btn:disabled {
          opacity: .6;
          cursor: wait;
        }

        /* RESPONSIVE */

        @media (max-width: 1100px) {
          .nai-image-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }

        @media (max-width: 800px) {
          .nai-header {
            align-items: flex-start;
          }

          .nai-progress-step {
            padding: 11px;
          }

          .nai-step-info strong {
            font-size: 10px;
          }

          .nai-image-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }

          .nai-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .nai-header {
            flex-direction: column;
          }

          .nai-reset-btn {
            width: 100%;
          }

          .nai-progress {
            gap: 7px;
          }

          .nai-progress-step {
            flex-direction: column;
            align-items: flex-start;
            gap: 7px;
            padding: 10px;
          }

          .nai-step-number {
            width: 32px;
            height: 32px;
          }

          .nai-step-info strong {
            font-size: 9px;
            line-height: 1.4;
          }

          .nai-step-info span {
            font-size: 8px;
          }

          .nai-panel {
            padding: 16px;
            border-radius: 12px;
          }

          .nai-panel-heading {
            align-items: flex-start;
          }

          .nai-form-grid {
            grid-template-columns: 1fr;
            gap: 16px;
          }

          .nai-field.full {
            grid-column: auto;
          }

          .nai-upload-zone {
            min-height: 190px;
            padding: 23px 12px;
          }

          .nai-image-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .nai-agent-grid {
            grid-template-columns: 1fr;
          }

          .nai-agent-controls {
            width: 100%;
          }

          .nai-agent-controls button {
            flex: 1;
          }

          .nai-agent-option {
            padding: 14px;
          }

          .nai-agent-description {
            min-height: auto;
          }

          .nai-summary {
            padding: 17px;
          }

          .nai-summary-grid {
            gap: 16px;
          }

          .nai-footer-actions {
            flex-direction: column-reverse;
            align-items: stretch;
          }

          .nai-footer-actions button {
            width: 100%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .new-agent-inspection *,
          .new-agent-inspection *::before,
          .new-agent-inspection *::after {
            transition-duration: .01ms !important;
          }
        }
        .nai-report-success {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 17px 20px;
          margin-bottom: 20px;
          border: 1px solid rgba(16,185,129,.3);
          border-radius: 12px;
          background: rgba(16,185,129,.07);
        }

        .nai-report-success-info {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .nai-report-success-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          border-radius: 10px;
          color: #4adea7;
          background: rgba(16,185,129,.14);
        }

        .nai-report-success h3 {
          margin: 0;
          color: #e5f8ef;
          font-size: 12px;
          font-weight: 750;
        }

        .nai-report-success p {
          margin: 5px 0 0;
          color: #91a99f;
          font-size: 10px;
          line-height: 1.5;
        }

        .nai-report-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 11px 16px;
          border: 1px solid #168b65;
          border-radius: 8px;
          color: white;
          background: #087c59;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          white-space: nowrap;
        }

        .nai-report-button:hover {
          background: #09966b;
        }

        /* REPORT MODAL */

        .nai-report-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(2, 7, 15, .82);
          backdrop-filter: blur(7px);
        }

        .nai-report-modal {
          display: flex;
          flex-direction: column;
          width: min(900px, 100%);
          max-height: 88vh;
          overflow: hidden;
          border: 1px solid #33465e;
          border-radius: 15px;
          background: #101b2c;
          box-shadow: 0 25px 90px rgba(0,0,0,.5);
        }

        .nai-report-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 18px 22px;
          border-bottom: 1px solid #2c3e55;
        }

        .nai-report-modal-header h2 {
          margin: 0;
          color: #f2f6fc;
          font-size: 16px;
          font-weight: 800;
        }

        .nai-report-modal-header p {
          margin: 5px 0 0;
          color: #91a1b7;
          font-size: 10px;
        }

        .nai-report-close {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 35px;
          height: 35px;
          flex-shrink: 0;
          border: 1px solid #344860;
          border-radius: 8px;
          color: #b9c7d8;
          background: #17263a;
          cursor: pointer;
        }

        .nai-report-close:hover {
          color: white;
          background: #293d56;
        }

        .nai-report-modal-body {
          overflow-y: auto;
          padding: 22px;
        }

        .nai-report-section {
          padding: 17px;
          margin-bottom: 15px;
          border: 1px solid #2c3e55;
          border-radius: 11px;
          background: #0d1929;
        }

        .nai-report-section h3 {
          margin: 0 0 13px;
          color: #e8eff9;
          font-size: 13px;
          font-weight: 750;
        }

        .nai-report-section pre {
          overflow-x: auto;
          margin: 0;
          color: #b7c7da;
          font-family: inherit;
          font-size: 11px;
          line-height: 1.8;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .nai-report-image-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .nai-report-image-card {
          min-width: 0;
          padding: 10px;
          border: 1px solid #2c3e55;
          border-radius: 10px;
          background: #0d1929;
        }

        .nai-report-image-card h4 {
          margin: 0 0 10px;
          color: #cbd8e8;
          font-size: 11px;
        }

        .nai-report-image-card img {
          display: block;
          width: 100%;
          max-height: 260px;
          object-fit: contain;
          border-radius: 7px;
          background: #08111e;
        }

        @media (max-width: 600px) {
          .nai-report-success {
            align-items: stretch;
            flex-direction: column;
          }

          .nai-report-button {
            width: 100%;
          }

          .nai-report-overlay {
            padding: 8px;
          }

          .nai-report-modal {
            max-height: 94vh;
          }

          .nai-report-modal-body {
            padding: 13px;
          }

          .nai-report-image-grid {
            grid-template-columns: 1fr;
          }
        }
        .nai-report-fields {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .nai-report-field {
          min-width: 0;
          padding: 13px;
          border: 1px solid #293d55;
          border-radius: 9px;
          background: #111f32;
        }

        .nai-report-field-label {
          margin-bottom: 7px;
          color: #8fa3bd;
          font-size: 10px;
          font-weight: 700;
        }

        .nai-report-field-value {
          color: #e5edf8;
          font-size: 12px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .nai-report-text {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .nai-report-empty {
          color: #8092aa;
          font-size: 11px;
        }

        .nai-report-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
          padding-left: 19px;
          margin: 0;
          color: #d5e0ee;
          font-size: 11px;
          line-height: 1.7;
          list-style: disc;
        }

        .nai-report-nested-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .nai-report-nested-card {
          padding: 12px;
          border: 1px solid #293d55;
          border-radius: 8px;
          background: #111f32;
        }

        .nai-report-status {
          font-size: 11px;
          font-weight: 700;
        }

        .nai-report-status.success {
          color: #4adea7;
        }

        .nai-report-status.warning {
          color: #fbbf24;
        }

        @media (max-width: 600px) {
          .nai-report-fields {
            grid-template-columns: 1fr;
          }
        }
        .nai-professional-report {
          width: min(1000px, 100%);
          max-height: 94vh;
        }
        .nai-report-eyebrow {
          display: block;
          margin-bottom: 6px;
          color: #60a5fa;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .nai-report-header-actions {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .nai-report-print {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 12px;
          border: 1px solid #3b82f6;
          border-radius: 8px;
          background: #2563eb;
          color: white;
          font-size: 10px;
          font-weight: 750;
          cursor: pointer;
        }

        .nai-report-modal-body {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .nai-report-overview {
          padding: 20px;
          border: 1px solid #344a65;
          border-radius: 12px;
          background: linear-gradient(125deg, #172b43, #101b2c);
        }

        .nai-report-overview-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }

        .nai-report-overview-top h1 {
          margin: 7px 0;
          color: #f1f5fb;
          font-size: 23px;
          font-weight: 800;
        }

        .nai-report-overview-top p {
          margin: 0;
          color: #9aacc3;
          font-size: 11px;
        }

        .nai-report-completed {
          padding: 7px 11px;
          border: 1px solid rgba(52, 211, 153, .3);
          border-radius: 7px;
          background: rgba(52, 211, 153, .09);
          color: #6ee7b7;
          font-size: 10px;
          font-weight: 800;
        }

        .nai-report-details-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .nai-report-details-grid > div {
          padding: 11px;
          border: 1px solid rgba(143, 162, 188, .16);
          border-radius: 8px;
          background: rgba(5, 12, 22, .25);
          min-width: 0;
        }

        .nai-report-details-grid span,
        .nai-report-kpi span {
          display: block;
          color: #91a4bd;
          font-size: 9px;
        }

        .nai-report-details-grid strong {
          display: block;
          margin-top: 6px;
          color: #e8eff9;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .nai-report-section-heading {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 15px;
        }

        .nai-report-section-heading > span {
          display: grid;
          place-items: center;
          width: 27px;
          height: 27px;
          flex-shrink: 0;
          border-radius: 7px;
          background: rgba(59, 130, 246, .13);
          color: #75adff;
          font-size: 10px;
          font-weight: 800;
        }

        .nai-report-section-heading h3 {
          margin: 0;
          color: #e8eff9;
          font-size: 13px;
          font-weight: 800;
        }

        .nai-report-paragraph {
          margin: 0 0 14px;
          color: #a9b8cb;
          font-size: 11px;
          line-height: 1.8;
        }

        .nai-report-kpis {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin-top: 15px;
        }

        .nai-report-kpis-three {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        .nai-report-kpi {
          padding: 13px;
          border: 1px solid #304158;
          border-radius: 9px;
          background: #0c1522;
        }

        .nai-report-kpi strong {
          display: block;
          margin-bottom: 5px;
          color: #f1f5fb;
          font-size: 21px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .nai-report-image-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .nai-report-image-card {
          min-width: 0;
          padding: 12px;
          border: 1px solid #304158;
          border-radius: 9px;
          background: #0c1522;
        }

        .nai-report-image-card h4 {
          margin: 0 0 10px;
          color: #dce6f4;
          font-size: 10px;
        }

        .nai-report-image-card img {
          display: block;
          width: 100%;
          max-height: 270px;
          object-fit: contain;
          border-radius: 7px;
          background: #080f19;
        }

        .nai-report-image-card p {
          margin: 8px 0 0;
          color: #8fa2bc;
          font-size: 9px;
          overflow-wrap: anywhere;
        }

        .nai-detection-count-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 9px;
        }

        .nai-detection-count {
          padding: 12px;
          border: 1px solid #304158;
          border-radius: 8px;
          background: #0c1522;
        }

        .nai-detection-count strong {
          display: block;
          color: #f1f5fb;
          font-size: 19px;
        }

        .nai-detection-count span {
          display: block;
          margin-top: 5px;
          color: #91a4bd;
          font-size: 9px;
          overflow-wrap: anywhere;
        }

        .nai-report-agent-intro {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-bottom: 13px;
          color: #dce6f4;
          font-size: 10px;
        }

        .nai-report-agent-intro span {
          color: #6ee7b7;
          font-size: 9px;
        }

        .nai-report-subheading {
          margin: 18px 0 10px;
          color: #cbd8e8;
          font-size: 11px;
        }

        .nai-report-findings,
        .nai-report-action-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
        }

        .nai-report-finding,
        .nai-report-action {
          padding: 12px;
          border: 1px solid #304158;
          border-radius: 8px;
          background: #0c1522;
        }

        .nai-report-finding-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 7px;
        }

        .nai-report-finding-top strong {
          color: #e8eff9;
          font-size: 11px;
        }

        .nai-report-finding p,
        .nai-report-action p {
          margin: 5px 0;
          color: #a9b8cb;
          font-size: 10px;
          line-height: 1.7;
        }

        .nai-report-finding small,
        .nai-report-action small,
        .nai-report-footnote {
          color: #8fa2bc;
          font-size: 9px;
        }

        .nai-report-severity {
          padding: 5px 8px;
          border-radius: 6px;
          background: rgba(239, 68, 68, .12);
          color: #fca5a5;
          font-size: 9px;
          font-weight: 800;
          white-space: nowrap;
        }

        .nai-report-severity.medium {
          background: rgba(245, 158, 11, .12);
          color: #fcd34d;
        }

        .nai-report-severity.low {
          background: rgba(52, 211, 153, .12);
          color: #6ee7b7;
        }

        .nai-report-action {
          display: flex;
          align-items: flex-start;
          gap: 11px;
        }

        .nai-report-action > b {
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          flex-shrink: 0;
          border-radius: 7px;
          background: rgba(59, 130, 246, .13);
          color: #75adff;
          font-size: 10px;
        }

        .nai-risk-summary {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
        }

        .nai-risk-summary > div span {
          display: block;
          margin-bottom: 5px;
          color: #91a4bd;
          font-size: 9px;
        }

        .nai-risk-summary > div strong {
          color: #f1f5fb;
          font-size: 17px;
        }

        .nai-risk-summary > div strong.high {
          color: #fb7185;
        }

        .nai-risk-summary > div strong.medium {
          color: #fbbf24;
        }

        .nai-risk-summary > div strong.low {
          color: #6ee7b7;
        }

        .nai-risk-progress {
          height: 9px;
          margin: 13px 0;
          overflow: hidden;
          border-radius: 99px;
          background: #263449;
        }

        .nai-risk-progress > div {
          height: 100%;
          border-radius: inherit;
          background: #f59e0b;
        }

        .nai-report-detail-block {
          margin-top: 15px;
        }

        .nai-report-detail-block h4 {
          margin: 0 0 9px;
          color: #cbd8e8;
          font-size: 10px;
        }

        .nai-report-alert-total {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
          padding: 13px;
          border: 1px solid rgba(245, 158, 11, .2);
          border-radius: 9px;
          background: rgba(245, 158, 11, .06);
        }

        .nai-report-alert-total strong {
          color: #fbbf24;
          font-size: 24px;
        }

        .nai-report-alert-total span {
          color: #a9b8cb;
          font-size: 10px;
        }

        .nai-report-empty {
          color: #91a4bd;
          font-size: 10px;
          line-height: 1.7;
        }

        .nai-report-review-notice {
          padding: 14px;
          border: 1px solid rgba(245, 158, 11, .25);
          border-radius: 9px;
          background: rgba(245, 158, 11, .06);
        }

        .nai-report-review-notice strong {
          color: #fbbf24;
          font-size: 11px;
        }

        .nai-report-review-notice p {
          margin: 7px 0 0;
          color: #a9b8cb;
          font-size: 10px;
          line-height: 1.7;
        }

        .nai-report-footer {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 9px;
          padding: 13px 20px;
          border-top: 1px solid #263449;
          color: #8294ad;
          font-size: 9px;
        }

        @media (max-width: 650px) {
          .nai-report-details-grid,
          .nai-report-kpis,
          .nai-report-kpis-three,
          .nai-detection-count-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .nai-report-image-grid {
            grid-template-columns: 1fr;
          }

          .nai-report-header-actions {
            flex-wrap: wrap;
            justify-content: flex-end;
          }
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .nai-report-modal,
          .nai-report-modal * {
            visibility: visible !important;
          }

          .nai-report-overlay {
            position: absolute;
            inset: 0;
            display: block;
            padding: 0;
            background: white;
            backdrop-filter: none;
          }

          .nai-report-modal {
            position: absolute;
            inset: 0;
            width: 100%;
            max-height: none;
            overflow: visible;
            border: none;
            border-radius: 0;
            background: white;
            color: #111827;
            box-shadow: none;
          }

          .nai-report-modal-header {
            position: static;
            background: white;
          }

          .nai-report-modal-header h2,
          .nai-report-section-heading h3,
          .nai-report-overview-top h1,
          .nai-report-finding-top strong,
          .nai-report-details-grid strong,
          .nai-report-kpi strong {
            color: #111827;
          }

          .nai-report-close,
          .nai-report-print {
            display: none !important;
          }

          .nai-report-modal-body {
            overflow: visible;
          }

          .nai-report-section,
          .nai-report-overview,
          .nai-report-finding,
          .nai-report-action,
          .nai-report-image-card {
            break-inside: avoid;
            background: white;
            border-color: #d1d5db;
          }
          .nai-report-section p,
          .nai-report-finding p,
          .nai-report-action p,
          .nai-report-review-notice p {
            color: #374151;
          }
          .nai-report-footer {
            color: #4b5563;
          }
        }
      `}</style>

      {/* HEADER */}
      <header className="nai-header">
        <div>
          <div className="nai-heading-label">
            <Sparkles size={14} />
            Agent Studio / New Inspection
          </div>

          <h1>New Agent Inspection</h1>

          <p className="nai-header-description">
            Configure your construction-site inspection, upload site images
            and choose which AI agents should participate in the workflow.
          </p>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className="nai-reset-btn"
        >
          <RotateCcw size={15} />
          Reset Form
        </button>
      </header>

      {/* PROGRESS */}

      <div className="nai-progress">
        {[
          { number: "01", label: "Inspection Details" },
          { number: "02", label: "Upload Images" },
          { number: "03", label: "Select Agents" },
        ].map((step, index) => (
          <div className="nai-progress-step" key={step.number}>
            <div className="nai-step-number">{step.number}</div>

            <div className="nai-step-info">
              <span>STEP {index + 1}</span>
              <strong>{step.label}</strong>
            </div>
          </div>
        ))}
      </div>

      {/* INSPECTION DETAILS */}
      <section className="nai-panel">
        <div className="nai-panel-heading">
          <div className="nai-panel-title-group">
            <div className="nai-panel-icon">
              <Building2 size={21} />
            </div>

            <div>
              <h2>Inspection Details</h2>
              <p>Provide the basic information about this inspection.</p>
            </div>
          </div>
        </div>

        <div className="nai-form-grid">
          <div className="nai-field">
            <label className="nai-label">
              Construction Project <span className="nai-required">*</span>
            </label>

            <select
              value={project}
              onChange={(e) => {
                const selectedProject = projects.find(
                  (item) => String(item.id) === e.target.value
                );

                setProject(e.target.value);

                if (selectedProject?.location) {
                  setSiteLocation(selectedProject.location);
                }

                setError("");
              }}
              className="nai-select"
              disabled={isLoadingProjects}
            >
              <option value="">
                {isLoadingProjects ? "Loading projects..." : "Select a project"}
              </option>

              {projects.map((item) => (
                <option key={item.id} value={String(item.id)}>
                  {item.name}
                </option>
              ))}
            </select>

            {projectError && (
              <p style={{ color: "#ff9696", fontSize: 10, marginTop: 7 }}>
                {projectError}
              </p>
            )}
          </div>

          <div className="nai-field">
            <label className="nai-label">Inspection Name</label>

            <input
              value={inspectionName}
              onChange={(e) => setInspectionName(e.target.value)}
              placeholder="e.g. Weekly Site Safety Inspection"
              className="nai-input"
            />
          </div>

          <div className="nai-field">
            <label className="nai-label">Inspection Type</label>

            <select
              value={inspectionType}
              onChange={(e) => setInspectionType(e.target.value)}
              className="nai-select"
            >
              <option>Routine Inspection</option>
              <option>Safety Inspection</option>
              <option>Compliance Inspection</option>
              <option>Incident Investigation</option>
              <option>Special Inspection</option>
            </select>
          </div>

          <div className="nai-field">
            <label className="nai-label">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <MapPin size={13} />
                Site Location
              </span>
            </label>

            <input
              value={siteLocation}
              onChange={(e) => setSiteLocation(e.target.value)}
              placeholder="Enter site location"
              className="nai-input"
            />
          </div>

          <div className="nai-field full">
            <label className="nai-label">Inspection Description</label>

            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the inspection objectives or any specific areas of concern..."
              className="nai-textarea"
            />
          </div>
        </div>
      </section>

      {/* IMAGE UPLOAD */}

      <section className="nai-panel">
        <div className="nai-upload-top">
          <div className="nai-panel-title-group">
            <div className="nai-panel-icon violet">
              <ImageIcon size={21} />
            </div>

            <div>
              <h2 style={{ margin: 0, fontSize: 15 }}>
                Construction Site Images
              </h2>
              <p style={{ margin: "5px 0 0", color: "#8495aa", fontSize: 10 }}>
                Upload images for AI-powered inspection.
              </p>
            </div>
          </div>

          <span className="nai-image-count">
            {images.length} / 10 Images
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addImages(e.dataTransfer.files);
          }}
          onClick={() => {
            if (images.length < 10) fileInputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (images.length < 10) fileInputRef.current?.click();
            }
          }}
          role="button"
          tabIndex={0}
          className={`nai-upload-zone ${dragging ? "dragging" : ""}`}
        >
          <div className="nai-upload-icon">
            <UploadCloud size={30} />
          </div>

          <h3>Drag and drop your images here</h3>

          <p>Or click to browse files from your device.</p>

          <span className="nai-upload-formats">
            PNG · JPG · JPEG · WEBP · Maximum 10 images
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(e) => {
              addImages(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {images.length > 0 && (
          <>
            <div className="nai-uploaded-heading">
              <h3>Uploaded Images ({images.length})</h3>

              <button
                type="button"
                disabled={images.length >= 10}
                onClick={() => fileInputRef.current?.click()}
                className="nai-add-more"
              >
                <Plus size={14} />
                Add More
              </button>
            </div>

            <div className="nai-image-grid">
              {images.map((image) => (
                <div className="nai-image-card" key={image.id}>
                  <div className="nai-image-preview">
                    <img src={image.preview} alt={image.name} />

                    <button
                      type="button"
                      onClick={() => removeImage(image.id)}
                      className="nai-image-remove"
                      aria-label={`Remove ${image.name}`}
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="nai-image-info">
                    <p title={image.name}>{image.name}</p>
                    <span>{image.size} MB</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* SELECT AGENTS */}

      <section className="nai-panel">
        <div className="nai-panel-heading">
          <div className="nai-panel-title-group">
            <div className="nai-panel-icon emerald">
              <Bot size={21} />
            </div>

            <div>
              <h2>Select AI Agents</h2>
              <p>Choose which agents should participate in this inspection.</p>
            </div>
          </div>

          <div className="nai-agent-controls">
            <button
              type="button"
              onClick={selectAllAgents}
              className="nai-small-btn primary"
            >
              Select All
            </button>

            <button
              type="button"
              onClick={clearAgents}
              className="nai-small-btn"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="nai-selection-bar">
          <span>Selected Agents</span>
          <strong>{selectedAgents.length} / {totalAgents}</strong>
        </div>

        <div className="nai-agent-grid">
          {AVAILABLE_AGENTS.map((agent) => {
            const Icon = agent.icon;
            const selected = selectedAgents.includes(agent.id);

            return (
              <button
                key={agent.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleAgent(agent.id)}
                className={`nai-agent-option ${COLOR_CLASSES[agent.color]} ${
                  selected ? "selected" : ""
                }`}
              >
                <div className="nai-agent-option-top">
                  <div className="nai-agent-identity">
                    <div className="nai-agent-icon">
                      <Icon size={21} />
                    </div>

                    <div>
                      <h3>{agent.name}</h3>
                      <p>{agent.category.toUpperCase()}</p>
                    </div>
                  </div>

                  <div className="nai-checkbox">
                    {selected && <Check size={14} />}
                  </div>
                </div>

                <p className="nai-agent-description">
                  {agent.description}
                </p>

                <div className="nai-agent-capabilities">
                  {agent.capabilities.map((capability) => (
                    <span className="nai-capability" key={capability}>
                      {capability}
                    </span>
                  ))}
                </div>

                <div className="nai-agent-bottom">
                  <span className="nai-agent-category">
                    {agent.name}
                  </span>

                  <span className="nai-agent-state">
                    {selected ? "✓ Selected" : "Not Selected"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="nai-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* CONFIGURATION SUMMARY */}

      <section className="nai-summary">
        <div className="nai-summary-heading">
          <Settings2 size={19} />
          <h2>Inspection Configuration Summary</h2>
        </div>

        <div className="nai-summary-grid">
          <div className="nai-summary-item">
            <span>Project</span>
            <strong title={selectedProjectForDisplay?.name || ""}> {selectedProjectForDisplay?.name || "Not selected"} </strong>
          </div>

          <div className="nai-summary-item">
            <span>Images</span>
            <strong>{images.length} Uploaded</strong>
          </div>

          <div className="nai-summary-item">
            <span>Selected Agents</span>
            <strong>{selectedAgents.length} Agents</strong>
          </div>

          <div className="nai-summary-item">
            <span>Execution Mode</span>
            <strong>
              {selectedAgents.length === AVAILABLE_AGENTS.length
                ? "Run All"
                : selectedAgents.length === 1
                  ? "Single Agent"
                  : selectedAgents.length > 1
                    ? "Custom"
                    : "Not Configured"}
            </strong>
          </div>
        </div>
      </section>
      
      {/* GENERATED REPORT ACTION */}
      {executionResult && (
        <div className="nai-report-success">
          <div className="nai-report-success-info">
            <div className="nai-report-success-icon">
              <Check size={19} />
            </div>

            <div>
              <h3>Inspection Completed Successfully</h3>
              <p>
                Your AI agent execution and inspection report have been saved.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="nai-report-button"
            onClick={() => {
              const executionId =
                executionResult?.execution_id || executionResult?.id;

              if (!executionId) {
                setError("Unable to open the report: execution ID is missing.");
                return;
              }
              navigate(`/agent-studio/history/${executionId}`);
            }}
          >
            <ClipboardCheck size={17} />
            Report Generated
          </button>
        </div>
      )}

      {/* FOOTER ACTIONS */}
      <div className="nai-footer-actions">
        <button
          type="button"
          onClick={goBack}
          className="nai-cancel-btn"
        >
          <ArrowLeft size={16} />
          Cancel
        </button>

        <button
          type="button"
          onClick={handleRunAgents}
          disabled={isSubmitting || isLoadingProjects}
          className="nai-run-btn"
        >
          {isSubmitting ? (
            <>
              <span>Running Inspection...</span>
            </>
          ) : (
            <>
              <Play size={16} />
              Run Selected Agents
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
