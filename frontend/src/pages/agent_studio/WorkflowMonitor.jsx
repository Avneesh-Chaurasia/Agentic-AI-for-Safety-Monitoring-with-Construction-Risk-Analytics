import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock3,
  ShieldCheck,
  ClipboardCheck,
  Shield,
  FileText,
  AlertTriangle,
  Play,
  RefreshCw,
  Activity,
  Image as ImageIcon,
  MapPin,
  FolderKanban,
  XCircle,
  Loader2,
  Sparkles,
  ChevronRight,
  CalendarDays,
  FileImage,
} from "lucide-react";

const AGENT_DETAILS = {
  safety: {
    name: "Safety Agent",
    description: "Analyzes site safety conditions and identifies potential hazards.",
    icon: ShieldCheck,
    color: "blue",
  },
  compliance: {
    name: "Compliance Agent",
    description: "Checks safety observations against applicable requirements.",
    icon: ClipboardCheck,
    color: "purple",
  },
  insurance: {
    name: "Insurance Agent",
    description: "Reviews relevant insurance information and potential exposure.",
    icon: Shield,
    color: "orange",
  },
  reporting: {
    name: "Reporting Agent",
    description: "Compiles execution findings into a structured report.",
    icon: FileText,
    color: "green",
  },
};

const STATUS_STYLES = {
  pending: { label: "Pending", className: "pending" },
  running: { label: "Running", className: "running" },
  completed: { label: "Completed", className: "completed" },
  failed: { label: "Failed", className: "failed" },
};

export default function WorkflowMonitor() {
  const location = useLocation();
  const navigate = useNavigate();

  const inspection = location.state?.inspection;

  const selectedAgents = useMemo(
    () =>
      inspection?.requested_agent_ids ||
      inspection?.selectedAgents ||
      inspection?.configuration?.selectedAgents ||
      [],
    [inspection]
  );

  const [agentStatuses, setAgentStatuses] = useState({});
  const [executionStatus, setExecutionStatus] = useState("pending");
  const [currentAgentIndex, setCurrentAgentIndex] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [startedAt, setStartedAt] = useState(null);

  useEffect(() => {
    const initialStatuses = {};
    selectedAgents.forEach((agent) => {
      initialStatuses[agent] = "pending";
    });
    setAgentStatuses(initialStatuses);
  }, [selectedAgents]);

  const totalAgents = selectedAgents.length;

  const completedAgents = Object.values(agentStatuses).filter(
    (status) => status === "completed"
  ).length;

  const runningAgents = Object.values(agentStatuses).filter(
    (status) => status === "running"
  ).length;

  const pendingAgents = Object.values(agentStatuses).filter(
    (status) => status === "pending"
  ).length;

  const currentAgent =
    currentAgentIndex >= 0
      ? selectedAgents[currentAgentIndex]
      : null;

  const handleStartWorkflow = () => {
    if (!totalAgents || executionStatus === "running") return;

    const initialStatuses = {};
    selectedAgents.forEach((agent) => {
      initialStatuses[agent] = "pending";
    });

    setAgentStatuses(initialStatuses);
    setExecutionStatus("running");
    setStartedAt(new Date());
    setCurrentAgentIndex(0);
    setProgress(0);
  };

  // Frontend-only simulation. Replace with backend execution later.
  useEffect(() => {
    if (executionStatus !== "running" || currentAgentIndex < 0) {
      return;
    }

    const agent = selectedAgents[currentAgentIndex];

    if (!agent) {
      setExecutionStatus("completed");
      setProgress(100);
      setCurrentAgentIndex(-1);
      return;
    }

    setAgentStatuses((previous) => ({
      ...previous,
      [agent]: "running",
    }));
    return () => clearTimeout(timer);
  }, [executionStatus, currentAgentIndex, selectedAgents]);

  const handleReset = () => {
    const resetStatuses = {};
    selectedAgents.forEach((agent) => {
      resetStatuses[agent] = "pending";
    });

    setAgentStatuses(resetStatuses);
    setExecutionStatus("pending");
    setCurrentAgentIndex(-1);
    setProgress(0);
    setStartedAt(null);
  };

  if (!inspection) {
    return (
      <div className="wm-page">
        <style>{styles}</style>
        <div className="wm-empty-state">
          <div className="wm-empty-icon">
            <AlertTriangle size={30} />
          </div>
          <h2>No inspection selected</h2>
          <p>
            Start a new agent inspection before opening the workflow monitor.
          </p>
          <button
            className="wm-primary-btn"
            onClick={() => navigate("/agent-studio/new-inspection")}
          >
            Create New Inspection
          </button>
        </div>
      </div>
    );
  }

  const inspectionImages = inspection.images || [];

  return (
    <div className="wm-page">
      <style>{styles}</style>

      {/* Header */}
      <header className="wm-header">
        <div className="wm-header-content">
          <button
            className="wm-back-link"
            onClick={() => navigate("/agent-studio/new-inspection")}
          >
            <ArrowLeft size={16} />
            Back to New Inspection
          </button>

          <div className="wm-heading-row">
            <div>
              <div className="wm-eyebrow">
                <Activity size={14} />
                AGENT EXECUTION CENTER
              </div>
              <h1>Workflow Monitor</h1>
              <p>
                Track your selected AI agents as they process the inspection.
              </p>
            </div>

            <div className="wm-header-actions">
              {executionStatus === "pending" && (
                <button
                  className="wm-primary-btn"
                  onClick={handleStartWorkflow}
                  disabled={!totalAgents}
                >
                  <Play size={17} fill="currentColor" />
                  Start Workflow
                </button>
              )}

              {executionStatus === "running" && (
                <button className="wm-running-btn" disabled>
                  <Loader2 size={17} className="wm-spin" />
                  Workflow Running
                </button>
              )}

              {(executionStatus === "completed" ||
                executionStatus === "failed") && (
                <button className="wm-secondary-btn" onClick={handleReset}>
                  <RefreshCw size={16} />
                  Reset Execution
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="wm-content">

        {/* Inspection summary */}
        <section className="wm-summary-grid">
          <InfoCard
            icon={FolderKanban}
            label="Project"
            value={inspection.project}
          />
          <InfoCard
            icon={MapPin}
            label="Site Location"
            value={inspection.location || "Not specified"}
          />
          <InfoCard
            icon={Activity}
            label="Inspection Type"
            value={inspection.inspectionType || "General Inspection"}
          />
          <InfoCard
            icon={CalendarDays}
            label="Inspection Name"
            value={inspection.inspectionName || "New Inspection"}
          />
        </section>

        {/* Main execution panel */}
        <section className="wm-main-grid">

          {/* Progress */}
          <div className="wm-panel wm-progress-panel">
            <div className="wm-panel-heading">
              <div>
                <div className="wm-section-label">EXECUTION OVERVIEW</div>
                <h2>Execution Progress</h2>
                <p>
                  {executionStatus === "pending" &&
                    "Your workflow is configured and ready to start."}
                  {executionStatus === "running" &&
                    "Your selected agents are processing the inspection."}
                  {executionStatus === "completed" &&
                    "All selected agents have completed their execution."}
                  {executionStatus === "failed" &&
                    "The workflow execution encountered an error."}
                </p>
              </div>
              <StatusBadge status={executionStatus} />
            </div>

            <div className="wm-progress-display">
              <div>
                <span className="wm-muted-label">Overall completion</span>
                <div className="wm-progress-number">{progress}%</div>
              </div>
              <div className="wm-progress-circle">
                <svg viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    className="wm-circle-track"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    className="wm-circle-value"
                    style={{
                      strokeDasharray: `${(progress / 100) * 264} 264`,
                    }}
                  />
                </svg>
                <span>{progress}%</span>
              </div>
            </div>

            <div className="wm-progress-track">
              <div
                className="wm-progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="wm-stats-grid">
              <ProgressStat label="Total Agents" value={totalAgents} />
              <ProgressStat label="Completed" value={completedAgents} />
              <ProgressStat label="Running" value={runningAgents} />
              <ProgressStat label="Pending" value={pendingAgents} />
            </div>
          </div>

          {/* Current execution */}
          <div className="wm-panel wm-current-panel">
            <div className="wm-section-label">CURRENT ACTIVITY</div>

            {executionStatus === "running" && currentAgent ? (
              <>
                <div className="wm-current-icon active">
                  <Loader2 size={28} className="wm-spin" />
                </div>
                <h3>{AGENT_DETAILS[currentAgent]?.name || currentAgent}</h3>
                <p>
                  {AGENT_DETAILS[currentAgent]?.description ||
                    "Processing workflow component."}
                </p>
                <div className="wm-current-status">
                  <span className="wm-live-dot" />
                  Agent is currently processing
                </div>
              </>
            ) : executionStatus === "completed" ? (
              <>
                <div className="wm-current-icon success">
                  <CheckCircle2 size={28} />
                </div>
                <h3>Execution Completed</h3>
                <p>
                  Every selected agent has completed its workflow step.
                </p>
                <div className="wm-current-status success-text">
                  <CheckCircle2 size={15} />
                  All agents finished
                </div>
              </>
            ) : (
              <>
                <div className="wm-current-icon">
                  <Sparkles size={28} />
                </div>
                <h3>Ready to Execute</h3>
                <p>
                  Start the workflow to begin processing your inspection.
                </p>
                <div className="wm-current-status">
                  <Circle size={13} />
                  Waiting to start
                </div>
              </>
            )}
          </div>
        </section>

        {/* Agent timeline */}
        <section className="wm-panel">
          <div className="wm-section-header">
            <div>
              <div className="wm-section-label">WORKFLOW PIPELINE</div>
              <h2>Agent Execution Timeline</h2>
              <p>Follow each selected agent through the execution process.</p>
            </div>
            <span className="wm-count-pill">
              {totalAgents} Selected
            </span>
          </div>

          {totalAgents === 0 ? (
            <div className="wm-no-agents">
              No agents were selected for this inspection.
            </div>
          ) : (
            <div className="wm-timeline">
              {selectedAgents.map((agent, index) => {
                const details = AGENT_DETAILS[agent];
                const status = agentStatuses[agent] || "pending";
                const Icon = details?.icon || Activity;

                return (
                  <div className="wm-timeline-item" key={agent}>
                    <div className="wm-timeline-marker">
                      <div className={`wm-agent-icon ${status}`}>
                        {status === "completed" ? (
                          <CheckCircle2 size={21} />
                        ) : status === "running" ? (
                          <Loader2 size={21} className="wm-spin" />
                        ) : status === "failed" ? (
                          <XCircle size={21} />
                        ) : (
                          <Icon size={21} />
                        )}
                      </div>

                      {index !== selectedAgents.length - 1 && (
                        <div
                          className={`wm-timeline-line ${
                            status === "completed" ? "done" : ""
                          }`}
                        />
                      )}
                    </div>

                    <div className="wm-timeline-content">
                      <div className="wm-agent-row">
                        <div>
                          <h3>{details?.name || agent}</h3>
                          <p>
                            {details?.description ||
                              "Agent workflow component."}
                          </p>
                        </div>
                        <StatusBadge status={status} />
                      </div>

                      <div className={`wm-agent-message ${status}`}>
                        {status === "running" && (
                          <>
                            <Loader2 size={14} className="wm-spin" />
                            Processing inspection data...
                          </>
                        )}
                        {status === "completed" && (
                          <>
                            <CheckCircle2 size={14} />
                            Execution step completed.
                          </>
                        )}
                        {status === "pending" && (
                          <>
                            <Circle size={13} />
                            Waiting for execution.
                          </>
                        )}
                        {status === "failed" && (
                          <>
                            <XCircle size={14} />
                            Execution failed.
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Inspection images */}
        <section className="wm-panel">
          <div className="wm-section-header">
            <div>
              <div className="wm-section-label">SOURCE MATERIAL</div>
              <h2>Inspection Images</h2>
              <p>Images submitted for this inspection.</p>
            </div>
            <span className="wm-count-pill">
              <FileImage size={14} />
              {inspectionImages.length} Files
            </span>
          </div>

          {inspectionImages.length ? (
            <div className="wm-image-grid">
              {inspectionImages.map((image, index) => (
                <div
                  className="wm-image-card"
                  key={`${image.name || "image"}-${index}`}
                >
                  {image.preview ? (
                    <img src={image.preview} alt={image.name || "Inspection"} />
                  ) : (
                    <div className="wm-image-placeholder">
                      <ImageIcon size={28} />
                    </div>
                  )}
                  <div className="wm-image-info">
                    <p title={image.name}>
                      {image.name || `Inspection image ${index + 1}`}
                    </p>
                    <span>
                      {image.size
                        ? `${(image.size / (1024 * 1024)).toFixed(2)} MB`
                        : "Image file"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="wm-no-images">
              <ImageIcon size={30} />
              <p>No inspection images available.</p>
            </div>
          )}
        </section>

        {/* Description */}
        {inspection.description && (
          <section className="wm-panel">
            <div className="wm-section-label">INSPECTION NOTES</div>
            <h2>Inspection Description</h2>
            <p className="wm-description">
              {inspection.description}
            </p>
          </section>
        )}

        {/* Footer */}
        <footer className="wm-footer">
          <div className="wm-start-time">
            <Clock3 size={16} />
            {startedAt
              ? `Started at ${startedAt.toLocaleTimeString()}`
              : "Execution has not started"}
          </div>

          <button
            className="wm-back-studio"
            onClick={() => navigate("/agent-studio")}
          >
            Back to Agent Studio
            <ChevronRight size={16} />
          </button>
        </footer>

        {/* Simulation notice */}
        <div className="wm-notice">
          <AlertTriangle size={17} />
          <div>
            <strong>Frontend preview mode</strong>
            <p>
              Workflow progress is currently simulated. Backend agent
              execution and real-time results have not yet been connected.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function InfoCard({ icon: Icon, label, value }) {
  return (
    <div className="wm-info-card">
      <div className="wm-info-icon">
        <Icon size={19} />
      </div>
      <div className="wm-info-text">
        <span>{label}</span>
        <strong>{value || "Not specified"}</strong>
      </div>
    </div>
  );
}

function ProgressStat({ label, value }) {
  return (
    <div className="wm-stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.pending;

  return (
    <span className={`wm-status-badge ${config.className}`}>
      <span />
      {config.label}
    </span>
  );
}

const styles = `
.wm-page {
  min-height: 100%;
  padding: 0 0 36px;
  color: #e5eaf3;
  background: #0b1120;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}

.wm-page * {
  box-sizing: border-box;
}

.wm-header {
  padding: 28px 34px 26px;
  background: #101a2c;
  border-bottom: 1px solid #202d42;
}

.wm-header-content,
.wm-content {
  max-width: 1500px;
  margin: 0 auto;
}

.wm-back-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  margin-bottom: 23px;
  border: 0;
  background: none;
  color: #91a2bb;
  font-size: 13px;
  cursor: pointer;
  transition: color .2s;
}

.wm-back-link:hover {
  color: #60a5fa;
}

.wm-heading-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 24px;
}

.wm-eyebrow,
.wm-section-label {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #6fa9ff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.35px;
}

.wm-heading-row h1 {
  margin: 10px 0 7px;
  color: #f8fafc;
  font-size: clamp(25px, 3vw, 32px);
  font-weight: 750;
  letter-spacing: -.8px;
}

.wm-heading-row p,
.wm-panel-heading p,
.wm-section-header p {
  margin: 0;
  color: #8998ae;
  font-size: 13px;
  line-height: 1.6;
}

.wm-header-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.wm-primary-btn,
.wm-secondary-btn,
.wm-running-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 43px;
  padding: 0 19px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: .2s ease;
}

.wm-primary-btn {
  border: 1px solid #3986ed;
  background: #2876dc;
  color: white;
  box-shadow: 0 5px 18px rgba(37, 99, 235, .2);
}

.wm-primary-btn:hover:not(:disabled) {
  background: #3988ed;
  transform: translateY(-1px);
}

.wm-primary-btn:disabled {
  opacity: .45;
  cursor: not-allowed;
}

.wm-secondary-btn {
  border: 1px solid #34435a;
  background: #172338;
  color: #d7e1ef;
}

.wm-secondary-btn:hover {
  background: #22324b;
}

.wm-running-btn {
  border: 1px solid #245b9e;
  background: #142b49;
  color: #78b6ff;
  cursor: default;
}

.wm-content {
  padding: 26px 34px 0;
}

.wm-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.wm-info-card {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 17px;
  border: 1px solid #26364c;
  border-radius: 13px;
  background: #121e31;
}

.wm-info-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 41px;
  height: 41px;
  border: 1px solid #284d7a;
  border-radius: 11px;
  background: #172e4c;
  color: #73b2ff;
}

.wm-info-text {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.wm-info-text span {
  color: #8292aa;
  font-size: 11px;
}

.wm-info-text strong {
  overflow-wrap: anywhere;
  color: #e6edf7;
  font-size: 13px;
  font-weight: 650;
}

.wm-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, .8fr);
  gap: 16px;
  margin-bottom: 18px;
}

.wm-panel {
  padding: 23px;
  margin-bottom: 18px;
  border: 1px solid #26364c;
  border-radius: 15px;
  background: #121e31;
}

.wm-main-grid .wm-panel {
  margin-bottom: 0;
}

.wm-panel h2 {
  margin: 6px 0 6px;
  color: #f1f5fb;
  font-size: 17px;
  font-weight: 720;
  letter-spacing: -.25px;
}

.wm-panel-heading,
.wm-section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.wm-progress-display {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin: 24px 0 17px;
}

.wm-muted-label {
  color: #91a0b5;
  font-size: 12px;
}

.wm-progress-number {
  margin-top: 4px;
  color: #f8fafc;
  font-size: 34px;
  font-weight: 750;
  letter-spacing: -1.2px;
}

.wm-progress-circle {
  position: relative;
  width: 79px;
  height: 79px;
  flex-shrink: 0;
}

.wm-progress-circle svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.wm-progress-circle circle {
  fill: none;
  stroke-width: 8;
}

.wm-circle-track {
  stroke: #283a53;
}

.wm-circle-value {
  stroke: #4b9aff;
  stroke-linecap: round;
  transition: stroke-dasharray .4s ease;
}

.wm-progress-circle span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #dceaff;
  font-size: 13px;
  font-weight: 750;
}

.wm-progress-track {
  height: 8px;
  overflow: hidden;
  border-radius: 20px;
  background: #25354b;
}

.wm-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #2876dc, #60a5fa);
  transition: width .5s ease;
}

.wm-stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding-top: 21px;
  margin-top: 20px;
  border-top: 1px solid #26364c;
}

.wm-stat {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.wm-stat strong {
  color: #f1f5fb;
  font-size: 23px;
  font-weight: 750;
}

.wm-stat span {
  color: #8292aa;
  font-size: 11px;
}

.wm-current-panel {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  min-height: 260px;
}

.wm-current-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 57px;
  height: 57px;
  margin: 20px 0 14px;
  border: 1px solid #354966;
  border-radius: 15px;
  background: #1a2b43;
  color: #91bfff;
}

.wm-current-icon.active {
  border-color: #2766a9;
  background: #173354;
  color: #65aeff;
}

.wm-current-icon.success {
  border-color: #226b53;
  background: #14392f;
  color: #4bd4a0;
}

.wm-current-panel h3 {
  margin: 0 0 7px;
  color: #f1f5fb;
  font-size: 16px;
  font-weight: 720;
}

.wm-current-panel > p {
  margin: 0;
  color: #8998ae;
  font-size: 12px;
  line-height: 1.6;
}

.wm-current-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 17px;
  color: #91bfff;
  font-size: 11px;
  font-weight: 650;
}

.wm-current-status.success-text {
  color: #4bd4a0;
}

.wm-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #39a2ff;
  box-shadow: 0 0 0 4px rgba(57, 162, 255, .12);
}

.wm-section-header {
  margin-bottom: 24px;
}

.wm-section-header h2 {
  margin-top: 7px;
}

.wm-count-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding: 7px 11px;
  border: 1px solid #34465f;
  border-radius: 20px;
  background: #19283d;
  color: #b9c9df;
  font-size: 11px;
  font-weight: 650;
}

.wm-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 750;
}

.wm-status-badge > span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.wm-status-badge.pending {
  border-color: #3b4759;
  background: #202d40;
  color: #a7b3c4;
}

.wm-status-badge.running {
  border-color: #285d94;
  background: #173555;
  color: #78baff;
}

.wm-status-badge.completed {
  border-color: #24664f;
  background: #153b30;
  color: #54d6a5;
}

.wm-status-badge.failed {
  border-color: #773e4a;
  background: #40232c;
  color: #ff8995;
}

.wm-timeline {
  display: flex;
  flex-direction: column;
}

.wm-timeline-item {
  display: flex;
  gap: 16px;
  min-height: 100px;
}

.wm-timeline-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 43px;
  flex-shrink: 0;
}

.wm-agent-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 43px;
  height: 43px;
  flex-shrink: 0;
  border: 1px solid #35445a;
  border-radius: 12px;
  background: #1d2a3d;
  color: #9aaac0;
}

.wm-agent-icon.running {
  border-color: #2b70b7;
  background: #173858;
  color: #75baff;
}

.wm-agent-icon.completed {
  border-color: #267154;
  background: #153a30;
  color: #53d4a2;
}

.wm-agent-icon.failed {
  border-color: #80404c;
  background: #40232d;
  color: #ff8995;
}

.wm-timeline-line {
  width: 2px;
  min-height: 48px;
  flex: 1;
  margin: 5px 0;
  background: #344258;
}

.wm-timeline-line.done {
  background: #268b68;
}

.wm-timeline-content {
  min-width: 0;
  flex: 1;
  padding: 2px 0 20px;
}

.wm-agent-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
}

.wm-agent-row h3 {
  margin: 0 0 5px;
  color: #eaf0f8;
  font-size: 14px;
  font-weight: 700;
}

.wm-agent-row p {
  margin: 0;
  color: #8998ae;
  font-size: 12px;
  line-height: 1.5;
}

.wm-agent-message {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 11px;
  font-size: 11px;
}

.wm-agent-message.pending {
  color: #8190a5;
}

.wm-agent-message.running {
  color: #78baff;
}

.wm-agent-message.completed {
  color: #55d5a4;
}

.wm-agent-message.failed {
  color: #ff8995;
}

.wm-no-agents,
.wm-no-images {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 120px;
  color: #8292aa;
  font-size: 13px;
}

.wm-image-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.wm-image-card {
  overflow: hidden;
  min-width: 0;
  border: 1px solid #304158;
  border-radius: 12px;
  background: #17253a;
}

.wm-image-card img,
.wm-image-placeholder {
  display: block;
  width: 100%;
  height: 145px;
  object-fit: cover;
  background: #1b2a40;
}

.wm-image-placeholder {
  display: grid;
  place-items: center;
  color: #7890af;
}

.wm-image-info {
  padding: 11px 12px;
}

.wm-image-info p {
  overflow: hidden;
  margin: 0;
  color: #e0e8f3;
  font-size: 12px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wm-image-info span {
  display: block;
  margin-top: 5px;
  color: #8292aa;
  font-size: 10px;
}

.wm-no-images {
  min-height: 135px;
}

.wm-description {
  margin: 12px 0 0;
  color: #aab7c9;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
}

.wm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0 20px;
}

.wm-start-time {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #8998ae;
  font-size: 12px;
}

.wm-back-studio {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: #70adff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.wm-back-studio:hover {
  color: #a4ceff;
}

.wm-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #69532d;
  border-radius: 11px;
  background: #30291d;
  color: #e9bd70;
}

.wm-notice > svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.wm-notice strong {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
}

.wm-notice p {
  margin: 0;
  color: #c5a978;
  font-size: 11px;
  line-height: 1.6;
}

.wm-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 65vh;
  padding: 30px;
  text-align: center;
}

.wm-empty-icon {
  display: grid;
  place-items: center;
  width: 65px;
  height: 65px;
  margin-bottom: 18px;
  border: 1px solid #66502c;
  border-radius: 18px;
  background: #30291d;
  color: #e9bd70;
}

.wm-empty-state h2 {
  margin: 0 0 9px;
  color: #f1f5fb;
  font-size: 22px;
}

.wm-empty-state p {
  max-width: 400px;
  margin: 0;
  color: #8998ae;
  font-size: 13px;
  line-height: 1.7;
}

.wm-empty-state .wm-primary-btn {
  margin-top: 22px;
}

.wm-spin {
  animation: wm-spin 1s linear infinite;
}

@keyframes wm-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1100px) {
  .wm-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wm-image-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .wm-header {
    padding: 22px 19px;
  }

  .wm-content {
    padding: 20px 19px 0;
  }

  .wm-heading-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .wm-header-actions {
    width: 100%;
  }

  .wm-header-actions button {
    flex: 1;
  }

  .wm-main-grid {
    grid-template-columns: 1fr;
  }

  .wm-image-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wm-panel {
    padding: 18px;
  }
}

@media (max-width: 480px) {
  .wm-summary-grid {
    grid-template-columns: 1fr;
  }

  .wm-stats-grid {
    grid-template-columns: repeat(2, 1fr);
    row-gap: 18px;
  }

  .wm-section-header,
  .wm-panel-heading {
    flex-direction: column;
  }

  .wm-agent-row {
    flex-direction: column;
  }

  .wm-footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .wm-image-card img,
  .wm-image-placeholder {
    height: 115px;
  }
}
`;
