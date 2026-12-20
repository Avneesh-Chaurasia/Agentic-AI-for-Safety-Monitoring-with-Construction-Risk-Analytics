import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  History,
  CalendarDays,
  FolderKanban,
  ShieldCheck,
  ClipboardCheck,
  Shield,
  FileText,
  Eye,
  Clock3,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ArrowUpRight,
  Image as ImageIcon,
  MapPin,
  Activity,
  RotateCcw,
  FileSearch,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

const AGENT_DETAILS = {
  safety: { name: "Safety", icon: ShieldCheck },
  risk_assessment: { name: "Risk Assessment", icon: Activity },
  compliance: { name: "Compliance", icon: ClipboardCheck },
  insurance: { name: "Insurance", icon: Shield },
  reporting: { name: "Reporting", icon: FileText },
};

function getAgentName(agent) {
  const key = String(agent || "").toLowerCase();

  return (
    AGENT_DETAILS[key]?.name ||
    key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
  );
}

function formatExecutionDateTime(date) {
  if (!date) return "Date unavailable";
  let normalizedDate = date;

  if (
    typeof date === "string" &&
    !/(Z|[+-]\d{2}:\d{2})$/i.test(date)
  ) {
    normalizedDate = `${date}Z`;
  }

  const parsedDate = new Date(normalizedDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Date unavailable";
  }

  return parsedDate.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8001")
    .replace(/\/$/, "");

function getAuthToken() {
  return (
    localStorage.getItem("constructsafe_access_token") ||
    sessionStorage.getItem("constructsafe_access_token")
  );
}

function normalizeStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "completed") return "completed";
  if (value === "failed") return "failed";
  if (value === "running" || value === "processing") return "running";

  return value || "unknown";
}

function getExecutionDuration(execution) {
  if (!execution.started_at || !execution.completed_at) {
    return "—";
  }

  const seconds = Math.max(
    0,
    Math.floor(
      (new Date(execution.completed_at) -
        new Date(execution.started_at)) / 1000
    )
  );

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return minutes > 0
    ? `${minutes}m ${remainingSeconds}s`
    : `${remainingSeconds}s`;
}

function getExecutionRisk(execution) {
  const report = execution.inspection_report || {};
  const sections = report.sections || {};

  const risk =
    sections.risk_assessment ||
    report.risk_assessment ||
    execution.workflow_results?.risk_assessment ||
    {};

  return risk.risk_level || risk.overall_risk_level || "Not assessed";
}

function mapExecution(execution) {
  return {
    id: execution.id,
    displayId: `EXE-${String(execution.id).padStart(4, "0")}`,
    name: execution.execution_name || "Untitled Inspection",

    project: execution.project_id
      ? `Project #${execution.project_id}`
      : "No linked project",

    location: execution.location || "Location not specified",

    executionMode: execution.execution_mode,

    agents: Array.isArray(execution.selected_agents)
      ? execution.selected_agents
      : [],

    status: normalizeStatus(execution.status),
    date: execution.created_at,
    images: execution.image_count || 0,
    riskLevel: getExecutionRisk(execution),
    raw: execution,
  };
}

const STATUS_OPTIONS = ["all", "completed", "failed", "running"];

export default function AgentExecutionHistory() {
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");

  const [executions, setExecutions] = useState([]);
  const [totalExecutions, setTotalExecutions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [executionToDelete, setExecutionToDelete] = useState(null);
  
  const riskSummary = useMemo(() => {
    const counts = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
      Unknown: 0,
    };

    executions.forEach((execution) => {
      const risk = execution.riskLevel;
      const level = Object.keys(counts).find(
        (key) => key.toLowerCase() === String(risk).toLowerCase()
      );

      counts[level || "Unknown"]++;
    });

    return counts;
  }, [executions]);

  const loadExecutions = async () => {
    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Authentication token not found. Please log in again.");
      }

      const response = await fetch(
        `${API_BASE}/api/agent-studio/executions?skip=0&limit=100`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to load execution history."
        );
      }

      const records = Array.isArray(data.executions)
        ? data.executions
        : [];

      setExecutions(records.map(mapExecution));
      setTotalExecutions(data.total ?? records.length);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExecutions();
  }, []);

  const filteredExecutions = useMemo(() => {
    return executions.filter((execution) => {
      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        execution.name.toLowerCase().includes(search) ||
        String(execution.id).includes(search) ||
        execution.displayId.toLowerCase().includes(search) ||
        execution.project.toLowerCase().includes(search) ||
        execution.location.toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "all" ||
        execution.status === statusFilter;

      const executionDate = new Date(execution.date);
      const now = new Date();
      const age = now - executionDate;

      const matchesDate =
        dateFilter === "all" ||
        (dateFilter === "7days" &&
          age >= 0 &&
          age <= 7 * 24 * 60 * 60 * 1000) ||
        (dateFilter === "30days" &&
          age >= 0 &&
          age <= 30 * 24 * 60 * 60 * 1000);

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [executions, searchTerm, statusFilter, dateFilter]);

  const completedCount = executions.filter(
    (item) => item.status === "completed"
  ).length;

  const failedCount = executions.filter(
    (item) => item.status === "failed"
  ).length;

  const runningCount = executions.filter(
    (item) => item.status === "running"
  ).length;

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setDateFilter("all");
  };

  const handleViewExecution = (execution) => {
    const executionId =
      execution.id || execution.execution_id;

    if (!executionId) {
      setError("Unable to open this report: execution ID is missing.");
      return;
    }

    navigate(`/agent-studio/history/${executionId}`);
  };
  
  const handleDeleteExecution = async (execution) => {
    if (!execution?.id || deletingId !== null) return;

    try {
      setDeletingId(execution.id);
      setError("");

      const token = getAuthToken();

      if (!token) {
        throw new Error("Authentication token not found. Please log in again.");
      }

      const response = await fetch(
        `${API_BASE}/api/agent-studio/executions/${execution.id}`,
        {
          method: "DELETE",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || "Unable to delete execution.");
      }

      // Close confirmation and refresh database records.
      setExecutionToDelete(null);
      await loadExecutions();
    } catch (err) {
      setError(err.message || "Unable to delete execution.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="aeh-page">
      <style>{styles}</style>

      {/* Page Header */}
      <header className="aeh-header">
        <div>
          <div className="aeh-eyebrow">
            <History size={14} />
            AGENT STUDIO / EXECUTION RECORDS
          </div>

          <h1>Execution History</h1>

          <p>
            Review previous inspections, execution activity, and agent records.
          </p>
        </div>

        <button
          className="aeh-primary-btn"
          onClick={() => navigate("/agent-studio/new-inspection")}
        >
          <span>New Inspection</span>
          <ArrowUpRight size={17} />
        </button>
      </header>

      <main className="aeh-content">

        {/* Summary Cards */}
        <section className="aeh-summary-grid">
          <SummaryCard
            label="Total Executions"
            value={totalExecutions}
            icon={History}
            color="blue"
            detail="All recorded executions"
          />

          <SummaryCard
            label="Completed"
            value={completedCount}
            icon={CheckCircle2}
            color="green"
            detail="Successfully completed"
          />

          <SummaryCard
            label="Failed"
            value={failedCount}
            icon={XCircle}
            color="red"
            detail="Requires attention"
          />

          <SummaryCard
            label="Running"
            value={runningCount}
            icon={Activity}
            color="purple"
            detail="Currently processing"
          />
        </section>

        {/* Search and Filters */}
        <section className="aeh-panel aeh-filter-panel">
          <div className="aeh-section-heading">
            <div className="aeh-heading-icon">
              <SlidersHorizontal size={18} />
            </div>

            <div>
              <h2>Find Executions</h2>
              <p>Search and filter your inspection records.</p>
            </div>
          </div>

          <div className="aeh-filter-grid">
            <div className="aeh-search-box">
              <Search size={17} />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search name, ID, project or location..."
                aria-label="Search executions"
              />

              {searchTerm && (
                <button
                  className="aeh-clear-search"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                >
                  <XCircle size={16} />
                </button>
              )}
            </div>

            <div className="aeh-select-wrap">
              <Filter size={16} />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status === "all"
                      ? "All statuses"
                      : status.charAt(0).toUpperCase() + status.slice(1)}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>

            <div className="aeh-select-wrap">
              <CalendarDays size={16} />
              <select
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
                aria-label="Filter by date"
              >
                <option value="all">All time</option>
                <option value="7days">Last 7 days</option>
                <option value="30days">Last 30 days</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>

          {(searchTerm || statusFilter !== "all" || dateFilter !== "all") && (
            <div className="aeh-active-filters">
              <span>
                Showing filtered results
              </span>
              <button onClick={clearFilters}>
                <RotateCcw size={13} />
                Clear filters
              </button>
            </div>
          )}
        </section>

        {/* Execution Records */}
        <section className="aeh-panel aeh-records-panel">
          <div className="aeh-records-header">
            <div>
              <div className="aeh-section-label">INSPECTION ACTIVITY</div>
              <h2>Execution Records</h2>
              <p>
                {filteredExecutions.length}{" "}
                {filteredExecutions.length === 1 ? "record" : "records"} found
              </p>
            </div>

            <div className="aeh-records-meta">
              <span className="aeh-live-indicator" />
              Database Records
            </div>
          </div>

          {loading ? (
            <div className="aeh-empty-state">
              <Loader2 size={28} className="aeh-spin" />
              <h3>Loading execution history</h3>
              <p>Retrieving your saved inspections...</p>
            </div>
          ) : error ? (
            <div className="aeh-empty-state">
              <div className="aeh-empty-icon">
                <XCircle size={27} />
              </div>
              <h3>Unable to load execution history</h3>
              <p>{error}</p>
              <button className="aeh-reset-btn" onClick={loadExecutions}>
                <RotateCcw size={15} />
                Try again
              </button>
            </div>
          ) : filteredExecutions.length === 0 ? (
            <div className="aeh-empty-state">
              <div className="aeh-empty-icon">
                <FileSearch size={29} />
              </div>

              <h3>No executions found</h3>
              <p>
                We couldn't find any records matching your search or filters.
              </p>

              <button className="aeh-reset-btn" onClick={clearFilters}>
                <RotateCcw size={15} />
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="aeh-record-list">
              {filteredExecutions.map((execution) => (
                <ExecutionRow
                  key={execution.id}
                  execution={execution}
                  onView={() => handleViewExecution(execution)}
                  onDelete={() => setExecutionToDelete(execution)}
                  deleting={deletingId === execution.id}
                />
              ))}
            </div>
          )}
        </section>
      </main>
      
      {executionToDelete && (
        <div className="aeh-modal-overlay">
          <div className="aeh-delete-modal">
            <div className="aeh-delete-icon">
              <Trash2 size={24} />
            </div>

            <h3>Delete Execution History?</h3>

            <p>
              Are you sure you want to delete
              <strong> {executionToDelete.name}</strong>?
              This will permanently remove its saved report and execution history.
            </p>

            <div className="aeh-modal-actions">
              <button
                className="aeh-cancel-btn"
                onClick={() => setExecutionToDelete(null)}
                disabled={deletingId !== null}
              >
                Cancel
              </button>

              <button
                className="aeh-confirm-delete-btn"
                onClick={() => handleDeleteExecution(executionToDelete)}
                disabled={deletingId !== null}
              >
                {deletingId === executionToDelete.id
                  ? "Deleting..."
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon: Icon, color, detail }) {
  return (
    <div className="aeh-summary-card">
      <div className="aeh-summary-top">
        <span>{label}</span>
        <div className={`aeh-summary-icon ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <strong className="aeh-summary-value">{value}</strong>
      <span className="aeh-summary-detail">{detail}</span>
    </div>
  );
}

function ExecutionRow({
  execution,
  onView,
  onDelete,
  deleting,
}) {
  const agentSummary =
    execution.executionMode === "all"
      ? "Full Agent Inspection"
      : execution.agents.length > 0
      ? execution.agents.map(getAgentName).join(" · ")
      : "No agents recorded";

  return (
    <article className="aeh-execution-row">

      {/* Execution Information */}
      <div className="aeh-execution-main">
        <div className="aeh-execution-title-row">
          <span className="aeh-execution-id">
            {execution.displayId}
          </span>

          <StatusBadge status={execution.status} />
        </div>

        <h3>{execution.name}</h3>

        <div className="aeh-execution-meta">
          <span>
            <FolderKanban size={14} />
            {execution.project}
          </span>

          <span>
            <MapPin size={14} />
            {execution.location}
          </span>

          <span>
            <CalendarDays size={14} />
            {formatExecutionDateTime(execution.date)}
          </span>

          <span>
            <ImageIcon size={14} />
            {execution.images} images
          </span>
        </div>
      </div>

      {/* Selected Agents */}
      <div className="aeh-agent-column">
        <span className="aeh-column-label">
          SELECTED AGENTS
        </span>

        <div className="aeh-agent-names">
          {agentSummary}
        </div>

        <span className="aeh-agent-count">
          {execution.executionMode === "all"
            ? "All available agents"
            : `${execution.agents.length} agents selected`}
        </span>
      </div>

      {/* Risk Level */}
      <div className="aeh-risk-column">
        <span className="aeh-column-label">
          RISK LEVEL
        </span>

        <RiskBadge level={execution.riskLevel} />
      </div>

      {/* Actions */}
      <div className="aeh-action-column">
        <button
          className="aeh-view-btn"
          onClick={onView}
          disabled={deleting}
        >
          <Eye size={16} />
          View Report
        </button>

        <button
          className="aeh-delete-btn"
          onClick={onDelete}
          disabled={deleting}
          title="Delete execution"
        >
          {deleting ? (
            <Loader2 size={16} className="aeh-spin" />
          ) : (
            <Trash2 size={16} />
          )}

          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </article>
  );
}

function StatusBadge({ status }) {
  const config = {
    completed: {
      label: "Completed",
      className: "completed",
      icon: CheckCircle2,
    },
    failed: {
      label: "Failed",
      className: "failed",
      icon: XCircle,
    },
    running: {
      label: "Running",
      className: "running",
      icon: Loader2,
    },
    unknown: {
      label: "Unknown",
      className: "unknown",
      icon: Activity,
    },
  };

  const current = config[status] || config.unknown;
  const Icon = current.icon;

  return (
    <span className={`aeh-status-badge ${current.className}`}>
      <Icon
        size={13}
        className={status === "running" ? "aeh-spin" : ""}
      />
      {current.label}
    </span>
  );
}

function RiskBadge({ level }) {
  const normalized = level || "Not assessed";
  const className = {
    High: "high",
    Medium: "medium",
    Low: "low",
    "Not assessed": "not-assessed",
  }[normalized] || "not-assessed";

  return (
    <span className={`aeh-risk-badge ${className}`}>
      <span />
      {normalized}
    </span>
  );
}

const styles = `
.aeh-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(5px);
}

.aeh-delete-modal {
  width: 100%;
  max-width: 420px;
  padding: 26px;
  border: 1px solid #3a4658;
  border-radius: 16px;
  background: #151e2c;
  color: #f1f5f9;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
}

.aeh-delete-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 18px;
  border-radius: 12px;
  background: #482832;
  color: #ff8998;
}

.aeh-delete-modal h3 {
  margin: 0 0 10px;
  font-size: 18px;
}

.aeh-delete-modal p {
  color: #aab7c8;
  font-size: 13px;
  line-height: 1.7;
}

.aeh-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.aeh-cancel-btn,
.aeh-confirm-delete-btn {
  min-width: 100px;
  padding: 10px 16px;
  border-radius: 8px;
  font-weight: 650;
  cursor: pointer;
}

.aeh-cancel-btn {
  border: 1px solid #475569;
  background: transparent;
  color: #dce5f1;
}

.aeh-confirm-delete-btn {
  border: 1px solid #a63f50;
  background: #a63f50;
  color: white;
}

.aeh-modal-actions button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.aeh-agent-names {
  color: #dce8f8;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.aeh-delete-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  min-height: 37px;
  padding: 0 11px;
  border: 1px solid #70404b;
  border-radius: 9px;
  background: #38232d;
  color: #ff9aa5;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: .2s;
}

.aeh-delete-btn:hover:not(:disabled) {
  border-color: #bd5363;
  background: #512b37;
}

.aeh-delete-btn:disabled,
.aeh-view-btn:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.aeh-action-column {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.aeh-status-badge.unknown {
  border-color: #3b4759;
  background: #202d40;
  color: #a7b3c4;
}
.aeh-page {
  min-height: 100%;
  padding: 28px 34px 40px;
  color: #e5eaf3;
  background: #0b1120;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}

.aeh-page * {
  box-sizing: border-box;
}

.aeh-header,
.aeh-content {
  max-width: 1500px;
  margin-left: auto;
  margin-right: auto;
}

.aeh-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 24px;
  padding-bottom: 25px;
  border-bottom: 1px solid #202d42;
}

.aeh-eyebrow,
.aeh-section-label {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #6fa9ff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.25px;
}

.aeh-header h1 {
  margin: 10px 0 7px;
  color: #f8fafc;
  font-size: clamp(25px, 3vw, 32px);
  font-weight: 750;
  letter-spacing: -.8px;
}

.aeh-header p {
  margin: 0;
  color: #8998ae;
  font-size: 13px;
  line-height: 1.6;
}

.aeh-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 43px;
  padding: 0 18px;
  border: 1px solid #3986ed;
  border-radius: 10px;
  background: #2876dc;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: .2s ease;
}

.aeh-primary-btn:hover {
  background: #3988ed;
  transform: translateY(-1px);
}

.aeh-content {
  padding-top: 25px;
}

.aeh-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.aeh-summary-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid #26364c;
  border-radius: 14px;
  background: #121e31;
}

.aeh-summary-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.aeh-summary-top > span {
  color: #9aa9bd;
  font-size: 12px;
}

.aeh-summary-icon {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  border: 1px solid transparent;
  border-radius: 11px;
}

.aeh-summary-icon.blue {
  border-color: #28517d;
  background: #192f4a;
  color: #79b6ff;
}

.aeh-summary-icon.green {
  border-color: #27634f;
  background: #18382f;
  color: #53d4a2;
}

.aeh-summary-icon.red {
  border-color: #75404a;
  background: #3d2730;
  color: #ff8995;
}

.aeh-summary-icon.purple {
  border-color: #51417a;
  background: #30284b;
  color: #b8a2ff;
}

.aeh-summary-value {
  display: block;
  margin-top: 15px;
  color: #f6f8fc;
  font-size: 28px;
  font-weight: 750;
  letter-spacing: -.7px;
}

.aeh-summary-detail {
  display: block;
  margin-top: 4px;
  color: #7f90a8;
  font-size: 11px;
}

.aeh-panel {
  margin-bottom: 18px;
  overflow: hidden;
  border: 1px solid #26364c;
  border-radius: 15px;
  background: #121e31;
}

.aeh-filter-panel {
  padding: 21px;
}

.aeh-section-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 19px;
}

.aeh-heading-icon {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  flex-shrink: 0;
  border: 1px solid #31527a;
  border-radius: 11px;
  background: #1a304b;
  color: #80b8ff;
}

.aeh-section-heading h2,
.aeh-records-header h2 {
  margin: 0 0 4px;
  color: #f1f5fb;
  font-size: 15px;
  font-weight: 720;
}

.aeh-section-heading p,
.aeh-records-header p {
  margin: 0;
  color: #8998ae;
  font-size: 11px;
}

.aeh-filter-grid {
  display: grid;
  grid-template-columns: minmax(220px, 1.8fr) minmax(150px, .8fr) minmax(150px, .8fr);
  gap: 11px;
}

.aeh-search-box,
.aeh-select-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  height: 44px;
  padding: 0 13px;
  border: 1px solid #35465e;
  border-radius: 10px;
  background: #0e192a;
  color: #8395ae;
  transition: border-color .2s;
}

.aeh-search-box:focus-within,
.aeh-select-wrap:focus-within {
  border-color: #3986ed;
}

.aeh-search-box input,
.aeh-select-wrap select {
  width: 100%;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: #e3eaf4;
  font-family: inherit;
  font-size: 12px;
}

.aeh-search-box input::placeholder {
  color: #687b95;
}

.aeh-search-box input:focus,
.aeh-select-wrap select:focus {
  outline: none;
}

.aeh-select-wrap {
  position: relative;
}

.aeh-select-wrap select {
  appearance: none;
  cursor: pointer;
}

.aeh-select-wrap select option {
  background: #121e31;
  color: #e3eaf4;
}

.aeh-select-wrap > svg:last-child {
  flex-shrink: 0;
  pointer-events: none;
}

.aeh-clear-search {
  display: grid;
  place-items: center;
  padding: 3px;
  border: 0;
  background: none;
  color: #8191a7;
  cursor: pointer;
}

.aeh-clear-search:hover {
  color: #f08c98;
}

.aeh-active-filters {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  color: #8192aa;
  font-size: 11px;
}

.aeh-active-filters button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border: 0;
  background: transparent;
  color: #75b3ff;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.aeh-records-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  padding: 21px;
  border-bottom: 1px solid #26364c;
}

.aeh-records-header h2 {
  margin-top: 6px;
  font-size: 17px;
}

.aeh-records-header p {
  margin-top: 5px;
}

.aeh-records-meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: 1px solid #35465e;
  border-radius: 20px;
  background: #19283d;
  color: #a9b8cc;
  font-size: 10px;
  font-weight: 650;
}

.aeh-live-indicator {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #e4b45e;
}

.aeh-record-list {
  display: flex;
  flex-direction: column;
}

.aeh-execution-row {
  display: grid;
  grid-template-columns: minmax(250px, 1fr) 190px 105px 145px;
  align-items: center;
  gap: 22px;
  padding: 22px 21px;
  border-bottom: 1px solid #26364c;
  transition: background .2s;
}

.aeh-execution-row:last-child {
  border-bottom: 0;
}

.aeh-execution-row:hover {
  background: #17253a;
}

.aeh-execution-main {
  min-width: 0;
}

.aeh-execution-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-bottom: 9px;
}

.aeh-execution-id {
  color: #78b5ff;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: .3px;
}

.aeh-execution-main h3 {
  margin: 0;
  color: #eaf0f8;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
}

.aeh-execution-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 11px;
}

.aeh-execution-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #8998ae;
  font-size: 10px;
}

.aeh-execution-meta svg {
  flex-shrink: 0;
  color: #7187a5;
}

.aeh-inspection-type {
  display: inline-flex;
  margin-top: 12px;
  padding: 5px 8px;
  border: 1px solid #35465e;
  border-radius: 6px;
  background: #1b2a40;
  color: #aebed2;
  font-size: 10px;
}

.aeh-column-label {
  display: block;
  margin-bottom: 11px;
  color: #788ba5;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .9px;
}

.aeh-agent-icons {
  display: flex;
  align-items: center;
  gap: 6px;
}

.aeh-agent-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid #34475f;
  border-radius: 9px;
  background: #1c2b40;
  color: #a9c7ed;
}

.aeh-agent-count {
  display: block;
  margin-top: 7px;
  color: #8292aa;
  font-size: 10px;
}

.aeh-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  border: 1px solid transparent;
  border-radius: 20px;
  font-size: 9px;
  font-weight: 750;
}

.aeh-status-badge.completed {
  border-color: #24664f;
  background: #153b30;
  color: #54d6a5;
}

.aeh-status-badge.failed {
  border-color: #773e4a;
  background: #40232c;
  color: #ff8995;
}

.aeh-status-badge.running {
  border-color: #285d94;
  background: #173555;
  color: #78baff;
}

.aeh-risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid transparent;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}

.aeh-risk-badge > span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.aeh-risk-badge.high {
  border-color: #773e4a;
  background: #40232c;
  color: #ff8995;
}

.aeh-risk-badge.medium {
  border-color: #765d32;
  background: #3b301e;
  color: #e9bd70;
}

.aeh-risk-badge.low {
  border-color: #24664f;
  background: #153b30;
  color: #54d6a5;
}

.aeh-risk-badge.not-assessed {
  border-color: #3b4759;
  background: #202d40;
  color: #a7b3c4;
}

.aeh-view-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  min-height: 37px;
  padding: 0 11px;
  border: 1px solid #3b4d66;
  border-radius: 9px;
  background: #19283d;
  color: #c5d4e8;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: .2s;
}

.aeh-view-btn:hover {
  border-color: #3986ed;
  background: #1a3555;
  color: #8fc3ff;
}

.aeh-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 54px 20px;
  text-align: center;
}

.aeh-empty-icon {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  margin-bottom: 15px;
  border: 1px solid #354a65;
  border-radius: 16px;
  background: #1a2a40;
  color: #91baff;
}

.aeh-empty-state h3 {
  margin: 0 0 7px;
  color: #eaf0f8;
  font-size: 15px;
}

.aeh-empty-state p {
  max-width: 380px;
  margin: 0;
  color: #8998ae;
  font-size: 12px;
  line-height: 1.6;
}

.aeh-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 17px;
  padding: 9px 13px;
  border: 1px solid #365b84;
  border-radius: 8px;
  background: #1a304b;
  color: #8fc3ff;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.aeh-reset-btn:hover {
  background: #203d5e;
}

.aeh-spin {
  animation: aeh-spin 1s linear infinite;
}

@keyframes aeh-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1100px) {
  .aeh-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .aeh-execution-row {
    grid-template-columns: minmax(220px, 1fr) 160px 95px;
  }

  .aeh-action-column {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: row;
    justify-content: flex-end;
  }

  .aeh-view-btn,
  .aeh-delete-btn {
    width: auto;
    min-width: 120px;
    padding: 0 16px;
  }
}

@media (max-width: 760px) {
  .aeh-page {
    padding: 22px 18px 32px;
  }

  .aeh-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .aeh-primary-btn {
    width: 100%;
  }

  .aeh-filter-grid {
    grid-template-columns: 1fr;
  }

  .aeh-execution-row {
    grid-template-columns: 1fr 1fr;
    gap: 18px 12px;
  }

  .aeh-execution-main {
    grid-column: 1 / -1;
  }

  .aeh-agent-column,
  .aeh-risk-column {
    min-width: 0;
  }

  .aeh-action-column {
    grid-column: 1 / -1;
  }

  .aeh-view-btn {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .aeh-summary-grid {
    grid-template-columns: 1fr;
  }

  .aeh-records-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .aeh-active-filters {
    align-items: flex-start;
    flex-direction: column;
  }

  .aeh-execution-meta {
    flex-direction: column;
  }
}
`;
