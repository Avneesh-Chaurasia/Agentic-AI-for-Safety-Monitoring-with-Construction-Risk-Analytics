import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
// import "../../styles/dashboard.css";

const initialRisks = [
  {
    id: "RSK-001",
    title: "Workers without safety helmets",
    project: "Panvel Commercial Complex",
    location: "Floor 3 - Construction Zone A",
    category: "PPE Violation",
    severity: "Critical",
    probability: 5,
    impact: 5,
    score: 25,
    status: "Open",
    owner: "Site Safety Team",
    date: "2026-10-24",
    mitigation:
      "Stop work in the affected zone until helmets are worn and compliance is verified.",
  },
  {
    id: "RSK-002",
    title: "Unprotected elevated work area",
    project: "Navi Mumbai Metro Site",
    location: "Elevated Platform B",
    category: "Fall Hazard",
    severity: "Critical",
    probability: 4,
    impact: 5,
    score: 20,
    status: "In Progress",
    owner: "Site Supervisor",
    date: "2026-10-23",
    mitigation:
      "Install compliant guardrails and barricades; restrict access until verified.",
  },
  {
    id: "RSK-003",
    title: "Heavy equipment near pedestrian route",
    project: "Panvel Industrial Park",
    location: "Loading Area",
    category: "Equipment",
    severity: "High",
    probability: 4,
    impact: 4,
    score: 16,
    status: "Open",
    owner: "Equipment Manager",
    date: "2026-10-22",
    mitigation:
      "Separate vehicle and pedestrian paths and assign a trained spotter.",
  },
  {
    id: "RSK-004",
    title: "Missing high-visibility safety vests",
    project: "Harbour View Residences",
    location: "Ground Floor",
    category: "PPE Violation",
    severity: "High",
    probability: 3,
    impact: 4,
    score: 12,
    status: "In Progress",
    owner: "PPE Coordinator",
    date: "2026-10-21",
    mitigation:
      "Provide approved high-visibility vests and verify use before work resumes.",
  },
  {
    id: "RSK-005",
    title: "Materials obstructing access route",
    project: "Office Renovation Project",
    location: "East Corridor",
    category: "Housekeeping",
    severity: "Medium",
    probability: 3,
    impact: 3,
    score: 9,
    status: "Open",
    owner: "Site Supervisor",
    date: "2026-10-20",
    mitigation:
      "Clear the access route and move materials to the designated storage area.",
  },
  {
    id: "RSK-006",
    title: "Safety signage requires replacement",
    project: "Panvel Commercial Complex",
    location: "Site Entrance",
    category: "Compliance",
    severity: "Low",
    probability: 2,
    impact: 2,
    score: 4,
    status: "Resolved",
    owner: "Compliance Team",
    date: "2026-10-18",
    mitigation:
      "Replace damaged signage and verify that required safety instructions are visible.",
  },
];

const severityClass = {
  Critical: "critical",
  High: "high",
  Medium: "medium",
  Low: "low",
};

const statusClass = {
  Open: "open",
  "In Progress": "progress",
  Resolved: "resolved",
};

const riskLevel = (score) => {
  if (score >= 20) return "Critical";
  if (score >= 12) return "High";
  if (score >= 6) return "Medium";
  return "Low";
};

const emptyForm = {
  title: "",
  project: "",
  location: "",
  category: "PPE Violation",
  probability: "3",
  impact: "3",
  owner: "",
  mitigation: "",
  dueDate: "",
  residualProbability: "2",
  residualImpact: "2",
  recurrenceCount: "1",
};

export default function RiskWorkspace() {
  const [risks, setRisks] = useState(initialRisks);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [projectFilter, setProjectFilter] = useState("All");
  const [selectedRisk, setSelectedRisk] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");

  const projects = useMemo(
    () => [...new Set(risks.map((risk) => risk.project))],
    [risks]
  );

  const filteredRisks = useMemo(() => {
    const query = search.toLowerCase().trim();

    return risks.filter((risk) => {
      const matchesSearch =
        !query ||
        [
          risk.id,
          risk.title,
          risk.project,
          risk.location,
          risk.category,
          risk.owner,
        ].some((value) => value.toLowerCase().includes(query));

      return (
        matchesSearch &&
        (severityFilter === "All" || risk.severity === severityFilter) &&
        (statusFilter === "All" || risk.status === statusFilter) &&
        (projectFilter === "All" || risk.project === projectFilter)
      );
    });
  }, [risks, search, severityFilter, statusFilter, projectFilter]);

  const stats = useMemo(() => {
    const active = risks.filter((risk) => risk.status !== "Resolved");

    return {
      total: risks.length,
      critical: active.filter((risk) => risk.severity === "Critical").length,
      high: active.filter((risk) => risk.severity === "High").length,
      open: active.filter((risk) => risk.status === "Open").length,
      resolved: risks.filter((risk) => risk.status === "Resolved").length,
      average:
        active.length > 0
          ? Math.round(
              active.reduce((sum, risk) => sum + risk.score, 0) /
                active.length
            )
          : 0,
    };
  }, [risks]);

    // 5 x 5 risk matrix: counts active risks by probability and impact.
  const riskMatrix = useMemo(() => {
    const matrix = Array.from({ length: 5 }, () => Array(5).fill(0));

    risks
      .filter((risk) => risk.status !== "Resolved")
      .forEach((risk) => {
        const row = 5 - Number(risk.impact);
        const column = Number(risk.probability) - 1;

        if (row >= 0 && row < 5 && column >= 0 && column < 5) {
          matrix[row][column] += 1;
        }
      });

    return matrix;
  }, [risks]);

  // Project-level comparison using the active risk register.
  const projectComparison = useMemo(() => {
    const grouped = {};

    risks
      .filter((risk) => risk.status !== "Resolved")
      .forEach((risk) => {
        if (!grouped[risk.project]) {
          grouped[risk.project] = {
            project: risk.project,
            total: 0,
            critical: 0,
            high: 0,
            scoreTotal: 0,
          };
        }

        grouped[risk.project].total += 1;
        grouped[risk.project].scoreTotal += risk.score;

        if (risk.severity === "Critical") {
          grouped[risk.project].critical += 1;
        }

        if (risk.severity === "High") {
          grouped[risk.project].high += 1;
        }
      });

    return Object.values(grouped)
      .map((project) => ({
        ...project,
        averageScore: Math.round(
          project.scoreTotal / project.total
        ),
      }))
      .sort((a, b) => b.averageScore - a.averageScore);
  }, [risks]);

  // Corrective actions that have not been resolved.
  const mitigationRisks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);

    return risks
      .filter((risk) => risk.status !== "Resolved")
      .map((risk) => ({
        ...risk,
        overdue: Boolean(risk.dueDate && risk.dueDate < today),
      }))
      .sort((a, b) => {
        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
        return b.score - a.score;
      });
  }, [risks]);

  // Explicitly recorded repeat occurrences, not AI-inferred recurrence.
  const recurringRisks = useMemo(
    () =>
      risks
        .filter((risk) => Number(risk.recurrenceCount || 0) > 1)
        .sort(
          (a, b) =>
            Number(b.recurrenceCount || 0) -
            Number(a.recurrenceCount || 0)
        ),
    [risks]
  );

  const residualRiskSummary = useMemo(() => {
    const assessed = risks.filter(
      (risk) =>
        risk.residualProbability &&
        risk.residualImpact &&
        risk.status !== "Open"
    );

    return {
      assessed: assessed.length,
      average: assessed.length
        ? Math.round(
            assessed.reduce(
              (sum, risk) =>
                sum +
                Number(risk.residualProbability) *
                  Number(risk.residualImpact),
              0
            ) / assessed.length
          )
        : 0,
    };
  }, [risks]);

  function updateRiskStatus(id, status) {
    setRisks((current) =>
      current.map((risk) => (risk.id === id ? { ...risk, status } : risk))
    );

    setSelectedRisk((current) =>
      current && current.id === id ? { ...current, status } : current
    );

    setNotice(`Risk ${id} updated to ${status}.`);
  }

  function handleCreateRisk(event) {
    event.preventDefault();

    const probability = Number(form.probability);
    const impact = Number(form.impact);
    const score = probability * impact;

    const newRisk = {
      ...form,
      id: `RSK-${String(
        Math.max(0, ...risks.map((risk) => Number(risk.id.split("-")[1]))) + 1
      ).padStart(3, "0")}`,
      probability,
      impact,
      score,
      severity: riskLevel(score),
      status: "Open",
      date: new Date().toISOString().slice(0, 10),
      dueDate: form.dueDate,
      residualProbability: Number(form.residualProbability),
      residualImpact: Number(form.residualImpact),
      recurrenceCount: Number(form.recurrenceCount),
    };

    setRisks((current) => [newRisk, ...current]);
    setShowForm(false);
    setForm(emptyForm);
    setNotice("Risk added to the workspace.");
  }

  function resetFilters() {
    setSearch("");
    setSeverityFilter("All");
    setStatusFilter("All");
    setProjectFilter("All");
  }

  return (
    <div className="dh-page rw-page">
      <div className="dh-page-header rw-header">
        <div>
          <div className="dh-eyebrow">
            <ShieldCheck size={15} />
            SAFETY INTELLIGENCE
          </div>
          <h1>Risk Workspace</h1>
          <p>
            Assess site risks, prioritize hazards, and track mitigation
            activities across construction projects.
          </p>
        </div>

        <div className="rw-header-actions">
          <button
            className="dh-btn dh-btn-secondary"
            onClick={resetFilters}
            type="button"
          >
            <RefreshCw size={16} />
            Reset filters
          </button>
          <button
            className="dh-btn dh-btn-primary"
            onClick={() => {
              setNotice("");
              setShowForm(true);
            }}
            type="button"
          >
            <Plus size={17} />
            Add risk
          </button>
        </div>
      </div>

      {notice && (
        <div className="rw-notice" role="status">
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

      <div className="rw-stats-grid">
        <StatCard
          label="Total risks"
          value={stats.total}
          detail="Across all projects"
          icon={<Target size={19} />}
          tone="blue"
        />
        <StatCard
          label="Critical risks"
          value={stats.critical}
          detail="Require immediate attention"
          icon={<ShieldAlert size={19} />}
          tone="red"
        />
        <StatCard
          label="High risks"
          value={stats.high}
          detail="Prioritize mitigation"
          icon={<TrendingUp size={19} />}
          tone="orange"
        />
        <StatCard
          label="Open actions"
          value={stats.open}
          detail="Awaiting corrective action"
          icon={<Clock3 size={19} />}
          tone="purple"
        />
      </div>

      <div className="rw-main-grid">
        <section className="dh-card rw-overview-card">
          <div className="dh-card-header">
            <div>
              <h2>Risk overview</h2>
              <p>Current risk distribution by severity</p>
            </div>
            <span className="rw-score-label">
              Avg. score <strong>{stats.average}/25</strong>
            </span>
          </div>

          <div className="rw-severity-list">
            {["Critical", "High", "Medium", "Low"].map((severity) => {
              const count = risks.filter(
                (risk) =>
                  risk.severity === severity && risk.status !== "Resolved"
              ).length;
              const totalActive = Math.max(
                1,
                risks.filter((risk) => risk.status !== "Resolved").length
              );
              const percentage = (count / totalActive) * 100;

              return (
                <button
                  className="rw-severity-row"
                  key={severity}
                  type="button"
                  onClick={() =>
                    setSeverityFilter((current) =>
                      current === severity ? "All" : severity
                    )
                  }
                  aria-pressed={severityFilter === severity}
                >
                  <span className={`rw-dot ${severityClass[severity]}`} />
                  <span className="rw-severity-name">{severity}</span>
                  <span className="rw-progress-track">
                    <span
                      className={`rw-progress-fill ${severityClass[severity]}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </span>
                  <strong>{count}</strong>
                </button>
              );
            })}
          </div>

          <div className="rw-overview-footer">
            <div>
              <CheckCircle2 size={17} />
              <span>{stats.resolved} resolved risk(s)</span>
            </div>
            <span>Based on workspace records</span>
          </div>
        </section>

        <section className="dh-card rw-priority-card">
          <div className="dh-card-header">
            <div>
              <h2>Priority attention</h2>
              <p>Highest-scoring unresolved risks</p>
            </div>
            <AlertTriangle size={19} className="rw-warning-icon" />
          </div>

          {risks
            .filter(
              (risk) => risk.status !== "Resolved" && risk.score >= 16
            )
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map((risk) => (
              <button
                className="rw-priority-item"
                key={risk.id}
                type="button"
                onClick={() => setSelectedRisk(risk)}
              >
                <span
                  className={`rw-priority-icon ${severityClass[risk.severity]}`}
                >
                  <AlertTriangle size={17} />
                </span>
                <span className="rw-priority-copy">
                  <strong>{risk.title}</strong>
                  <small>
                    {risk.project} · {risk.id}
                  </small>
                </span>
                <span className="rw-priority-score">{risk.score}/25</span>
              </button>
            ))}

          {risks.filter(
            (risk) => risk.status !== "Resolved" && risk.score >= 16
          ).length === 0 && (
            <div className="rw-empty-priority">
              <CheckCircle2 size={23} />
              <strong>No high-priority risks</strong>
              <span>There are no unresolved risks scoring 16 or above.</span>
            </div>
          )}

          <Link to="/dashboard/site-risks" className="rw-text-link">
            View site risks <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
      
            {/* Risk matrix */}
      <section className="dh-card rw-analytics-card">
        <div className="dh-card-header">
          <div>
            <h2>Risk assessment matrix</h2>
            <p>
              Active risks mapped by probability and potential impact.
              Select a cell to open a matching risk.
            </p>
          </div>
          <span className="rw-results-count">
            {stats.total - stats.resolved} active risks
          </span>
        </div>

        <div className="rw-matrix-layout">
          <div className="rw-matrix-y-label">Impact</div>

          <div className="rw-matrix-content">
            <div className="rw-matrix">
              {[5, 4, 3, 2, 1].map((impact) =>
                [1, 2, 3, 4, 5].map((probability) => {
                  const score = probability * impact;
                  const count =
                    riskMatrix[5 - impact][probability - 1];

                  const level = riskLevel(score).toLowerCase();

                  return (
                    <button
                      key={`${probability}-${impact}`}
                      type="button"
                      className={`rw-matrix-cell ${level}`}
                      title={`Probability ${probability}, impact ${impact}, score ${score}. ${count} active risk(s).`}
                      onClick={() => {
                        setSearch("");
                        setSeverityFilter("All");
                        setStatusFilter("All");
                        setProjectFilter("All");

                        setSelectedRisk(null);

                        const matchingRisk = risks.find(
                          (risk) =>
                            risk.status !== "Resolved" &&
                            risk.probability === probability &&
                            risk.impact === impact
                        );

                        if (matchingRisk) {
                          setSelectedRisk(matchingRisk);
                        }
                      }}
                    >
                      <strong>{count}</strong>
                      <small>{score}</small>
                    </button>
                  );
                })
              )}
            </div>

            <div className="rw-matrix-x-label">
              Probability →
              <span>1 · Rare</span>
              <span>2 · Unlikely</span>
              <span>3 · Possible</span>
              <span>4 · Likely</span>
              <span>5 · Almost certain</span>
            </div>
          </div>
        </div>

        <div className="rw-matrix-legend">
          {["Low", "Medium", "High", "Critical"].map((level) => (
            <span key={level}>
              <i className={`rw-dot ${severityClass[level]}`} />
              {level}
            </span>
          ))}
        </div>
      </section>

            {/* Project comparison and mitigation tracking */}
      <div className="rw-main-grid">
        <section className="dh-card rw-analytics-card">
          <div className="dh-card-header">
            <div>
              <h2>Project risk comparison</h2>
              <p>
                Compare active risk exposure across projects.
              </p>
            </div>
            <TrendingUp size={19} className="rw-warning-icon" />
          </div>

          {projectComparison.length > 0 ? (
            <div className="rw-project-comparison">
              {projectComparison.map((project) => (
                <button
                  key={project.project}
                  type="button"
                  className="rw-project-row"
                  onClick={() => {
                    setProjectFilter(project.project);
                    setSearch("");
                    setSeverityFilter("All");
                    setStatusFilter("All");
                  }}
                >
                  <span className="rw-project-row-copy">
                    <strong>{project.project}</strong>
                    <small>
                      {project.total} active risk(s) ·{" "}
                      {project.critical} critical · {project.high} high
                    </small>
                  </span>

                  <span className="rw-project-average">
                    <strong>{project.averageScore}</strong>
                    <small>/25 avg.</small>
                  </span>

                  <span className="rw-project-bar">
                    <span
                      style={{
                        width: `${(project.averageScore / 25) * 100}%`,
                      }}
                    />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rw-analytics-empty">
              No active project risks to compare.
            </div>
          )}
        </section>

        <section className="dh-card rw-analytics-card">
          <div className="dh-card-header">
            <div>
              <h2>Mitigation tracking</h2>
              <p>
                Monitor corrective-action owners and deadlines.
              </p>
            </div>
            <Clock3 size={19} className="rw-warning-icon" />
          </div>

          <div className="rw-mitigation-summary">
            <div>
              <strong>{mitigationRisks.length}</strong>
              <span>Active actions</span>
            </div>
            <div>
              <strong>
                {mitigationRisks.filter((risk) => risk.overdue).length}
              </strong>
              <span>Overdue</span>
            </div>
            <div>
              <strong>
                {mitigationRisks.filter((risk) => risk.dueDate).length}
              </strong>
              <span>With deadlines</span>
            </div>
          </div>

          <div className="rw-mitigation-list">
            {mitigationRisks.slice(0, 5).map((risk) => (
              <button
                key={risk.id}
                type="button"
                className="rw-mitigation-row"
                onClick={() => setSelectedRisk(risk)}
              >
                <span className="rw-mitigation-row-copy">
                  <strong>{risk.title}</strong>
                  <small>
                    {risk.owner} · {risk.project}
                  </small>
                  <small>
                    Due: {formatDate(risk.dueDate)}
                  </small>
                </span>

                <span
                  className={
                    risk.overdue
                      ? "rw-deadline overdue"
                      : "rw-deadline"
                  }
                >
                  {risk.overdue ? "Overdue" : risk.status}
                </span>
              </button>
            ))}

            {mitigationRisks.length === 0 && (
              <div className="rw-analytics-empty">
                No pending corrective actions.
              </div>
            )}
          </div>
        </section>
      </div>

            <div className="rw-main-grid">
        <section className="dh-card rw-analytics-card">
          <div className="dh-card-header">
            <div>
              <h2>Recurring risk patterns</h2>
              <p>
                Risks with multiple recorded occurrences.
              </p>
            </div>
            <RefreshCw size={19} className="rw-warning-icon" />
          </div>

          {recurringRisks.length > 0 ? (
            <div className="rw-recurring-list">
              {recurringRisks.map((risk) => (
                <button
                  type="button"
                  key={risk.id}
                  className="rw-recurring-row"
                  onClick={() => setSelectedRisk(risk)}
                >
                  <span>
                    <strong>{risk.title}</strong>
                    <small>
                      {risk.project} · {risk.category}
                    </small>
                  </span>
                  <span className="rw-occurrence-count">
                    {risk.recurrenceCount} occurrences
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rw-analytics-empty">
              No recurring patterns have been recorded yet.
            </div>
          )}

          <p className="rw-analytics-note">
            Occurrence counts must come from linked inspection findings.
            This section does not independently detect repeated hazards.
          </p>
        </section>

        <section className="dh-card rw-analytics-card">
          <div className="dh-card-header">
            <div>
              <h2>Residual risk assessment</h2>
              <p>
                Review risk remaining after corrective action.
              </p>
            </div>
            <ShieldCheck size={19} className="rw-warning-icon" />
          </div>

          <div className="rw-residual-highlight">
            <div>
              <span>Assessed risks</span>
              <strong>{residualRiskSummary.assessed}</strong>
            </div>
            <div>
              <span>Average residual score</span>
              <strong>{residualRiskSummary.average}/25</strong>
            </div>
          </div>

          <div className="rw-residual-list">
            {risks
              .filter(
                (risk) =>
                  risk.residualProbability &&
                  risk.residualImpact
              )
              .slice(0, 5)
              .map((risk) => {
                const residualScore =
                  Number(risk.residualProbability) *
                  Number(risk.residualImpact);

                return (
                  <div className="rw-residual-row" key={risk.id}>
                    <span>
                      <strong>{risk.title}</strong>
                      <small>{risk.project}</small>
                    </span>
                    <span className="rw-residual-score">
                      {risk.score} → {residualScore}/25
                    </span>
                  </div>
                );
              })}
          </div>

          <p className="rw-analytics-note">
            Residual scores are estimates entered in the risk record.
            A risk should only be considered effectively controlled
            after verification.
          </p>
        </section>
      </div>

      <section className="dh-card rw-table-card">
        <div className="dh-card-header rw-table-heading">
          <div>
            <h2>Risk register</h2>
            <p>Review and manage identified construction hazards.</p>
          </div>
          <span className="rw-results-count">
            {filteredRisks.length} result(s)
          </span>
        </div>

        <div className="rw-filters">
          <div className="rw-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search risks, projects, locations..."
              aria-label="Search risks"
            />
          </div>

          <div className="rw-select-wrap">
            <Filter size={15} />
            <select
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value)}
              aria-label="Filter by severity"
            >
              <option value="All">All severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <select
            className="rw-filter-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            className="rw-filter-select rw-project-filter"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
          >
            <option value="All">All projects</option>
            {projects.map((project) => (
              <option value={project} key={project}>
                {project}
              </option>
            ))}
          </select>
        </div>

        <div className="rw-table-scroll">
          <table className="rw-table">
            <thead>
              <tr>
                <th>Risk / Location</th>
                <th>Project</th>
                <th>Severity</th>
                <th>Risk score</th>
                <th>Status</th>
                <th>Identified</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredRisks.map((risk) => (
                <tr key={risk.id}>
                  <td>
                    <div className="rw-risk-title">
                      <strong>{risk.title}</strong>
                      <span>
                        <MapPin size={12} />
                        {risk.location}
                      </span>
                      <small>{risk.id}</small>
                    </div>
                  </td>
                  <td>
                    <span className="rw-project-name">{risk.project}</span>
                    <small className="rw-category">{risk.category}</small>
                  </td>
                  <td>
                    <span
                      className={`rw-badge ${severityClass[risk.severity]}`}
                    >
                      {risk.severity}
                    </span>
                  </td>
                  <td>
                    <div className="rw-score-cell">
                      <strong>{risk.score}</strong>
                      <span>/25</span>
                      <small>
                        P{risk.probability} × I{risk.impact}
                      </small>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`rw-status ${statusClass[risk.status]}`}
                    >
                      {risk.status}
                    </span>
                  </td>
                  <td className="rw-date">{formatDate(risk.date)}</td>
                  <td>
                    <button
                      className="rw-view-button"
                      type="button"
                      onClick={() => setSelectedRisk(risk)}
                    >
                      View <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredRisks.length === 0 && (
            <div className="rw-empty-state">
              <Search size={25} />
              <strong>No matching risks found</strong>
              <span>Try changing the search or filter settings.</span>
              <button
                className="dh-btn dh-btn-secondary"
                type="button"
                onClick={resetFilters}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="rw-bottom-links">
        <Link to="/dashboard/safety-check" className="rw-bottom-link">
          <ClipboardCheck size={18} />
          <span>
            <strong>Run safety inspection</strong>
            <small>Inspect a site and identify hazards</small>
          </span>
          <ArrowUpRight size={16} />
        </Link>
        <Link to="/dashboard/ai-agents" className="rw-bottom-link">
          <ShieldCheck size={18} />
          <span>
            <strong>AI safety agents</strong>
            <small>Explore risk monitoring agents</small>
          </span>
          <ArrowUpRight size={16} />
        </Link>
      </div>

      {showForm && (
        <div
          className="rw-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <div
            className="rw-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rw-create-title"
          >
            <div className="rw-modal-header">
              <div>
                <span className="dh-eyebrow">RISK REGISTER</span>
                <h2 id="rw-create-title">Add new risk</h2>
                <p>Record a hazard and define its mitigation plan.</p>
              </div>
              <button
                className="rw-close-button"
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateRisk}>
              <div className="rw-form-grid">
                <FormField label="Risk title" required>
                  <input
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(event) =>
                      setForm({ ...form, title: event.target.value })
                    }
                    placeholder="Describe the hazard"
                  />
                </FormField>

                <FormField label="Project" required>
                  <input
                    required
                    value={form.project}
                    onChange={(event) =>
                      setForm({ ...form, project: event.target.value })
                    }
                    placeholder="Project name"
                    list="rw-project-options"
                  />
                  <datalist id="rw-project-options">
                    {projects.map((project) => (
                      <option key={project} value={project} />
                    ))}
                  </datalist>
                </FormField>

                <FormField label="Location" required>
                  <input
                    required
                    value={form.location}
                    onChange={(event) =>
                      setForm({ ...form, location: event.target.value })
                    }
                    placeholder="e.g. Floor 2, Zone A"
                  />
                </FormField>

                <FormField label="Category" required>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                  >
                    <option>PPE Violation</option>
                    <option>Fall Hazard</option>
                    <option>Equipment</option>
                    <option>Electrical</option>
                    <option>Housekeeping</option>
                    <option>Fire Safety</option>
                    <option>Compliance</option>
                    <option>Other</option>
                  </select>
                </FormField>

                <FormField label="Probability (1–5)" required>
                  <select
                    value={form.probability}
                    onChange={(event) =>
                      setForm({ ...form, probability: event.target.value })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((number) => (
                      <option key={number} value={number}>
                        {number} — {probabilityLabel(number)}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Impact (1–5)" required>
                  <select
                    value={form.impact}
                    onChange={(event) =>
                      setForm({ ...form, impact: event.target.value })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((number) => (
                      <option key={number} value={number}>
                        {number} — {impactLabel(number)}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Action owner" required>
                  <input
                    required
                    value={form.owner}
                    onChange={(event) =>
                      setForm({ ...form, owner: event.target.value })
                    }
                    placeholder="Responsible person or team"
                  />
                </FormField>

                <FormField label="Mitigation plan" required>
                  <textarea
                    required
                    rows={3}
                    maxLength={1000}
                    value={form.mitigation}
                    onChange={(event) =>
                      setForm({ ...form, mitigation: event.target.value })
                    }
                    placeholder="Describe the corrective action"
                  />
                </FormField>
              </div>

              <FormField label="Corrective action deadline">
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) =>
                    setForm({ ...form, dueDate: event.target.value })
                  }
                />
              </FormField>

              <FormField label="Residual probability (1–5)">
                <select
                  value={form.residualProbability}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      residualProbability: event.target.value,
                    })
                  }
                >
                  {[1, 2, 3, 4, 5].map((number) => (
                    <option key={number} value={number}>
                      {number} — {probabilityLabel(number)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Residual impact (1–5)">
                <select
                  value={form.residualImpact}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      residualImpact: event.target.value,
                    })
                  }
                >
                  {[1, 2, 3, 4, 5].map((number) => (
                    <option key={number} value={number}>
                      {number} — {impactLabel(number)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Recorded occurrences">
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={form.recurrenceCount}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      recurrenceCount: event.target.value,
                    })
                  }
                />
              </FormField>

              <div className="rw-score-preview">
                <div>
                  <span>Calculated risk score</span>
                  <small>Probability × Impact</small>
                </div>
                <strong>
                  {Number(form.probability) * Number(form.impact)}/25
                </strong>
                <span
                  className={`rw-badge ${
                    severityClass[
                      riskLevel(
                        Number(form.probability) * Number(form.impact)
                      )
                    ]
                  }`}
                >
                  {riskLevel(Number(form.probability) * Number(form.impact))}
                </span>
              </div>

              <div className="rw-modal-actions">
                <button
                  type="button"
                  className="dh-btn dh-btn-secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="dh-btn dh-btn-primary">
                  <Plus size={16} />
                  Create risk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedRisk && (
        <div
          className="rw-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedRisk(null);
          }}
        >
          <div
            className="rw-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rw-detail-title"
          >
            <div className="rw-modal-header">
              <div>
                <span className="dh-eyebrow">{selectedRisk.id}</span>
                <h2 id="rw-detail-title">{selectedRisk.title}</h2>
                <p>{selectedRisk.project}</p>
              </div>
              <button
                className="rw-close-button"
                type="button"
                onClick={() => setSelectedRisk(null)}
                aria-label="Close details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="rw-detail-badges">
              <span
                className={`rw-badge ${severityClass[selectedRisk.severity]}`}
              >
                {selectedRisk.severity} risk
              </span>
              <span
                className={`rw-status ${statusClass[selectedRisk.status]}`}
              >
                {selectedRisk.status}
              </span>
            </div>

            <div className="rw-detail-grid">
              <DetailItem label="Location" value={selectedRisk.location} />
              <DetailItem label="Category" value={selectedRisk.category} />
              <DetailItem label="Action owner" value={selectedRisk.owner} />
              <DetailItem
                label="Identified"
                value={formatDate(selectedRisk.date)}
              />
              <DetailItem
                label="Probability"
                value={`${selectedRisk.probability} / 5`}
              />
              <DetailItem
                label="Impact"
                value={`${selectedRisk.impact} / 5`}
              />
              <DetailItem
                label="Corrective action deadline"
                value={formatDate(selectedRisk.dueDate)}
              />

              <DetailItem
                label="Recorded occurrences"
                value={selectedRisk.recurrenceCount || 1}
              />

              <DetailItem
                label="Residual probability"
                value={`${selectedRisk.residualProbability || "—"} / 5`}
              />

              <DetailItem
                label="Residual impact"
                value={`${selectedRisk.residualImpact || "—"} / 5`}
              />
            </div>

            <div className="rw-detail-score">
              <div>
                <span>Risk score</span>
                <small>Probability × Impact</small>
              </div>
              <strong>{selectedRisk.score}/25</strong>
            </div>
            <div className="rw-detail-score">
              <div>
                <span>Estimated residual risk score</span>
                <small>
                  Residual probability × residual impact
                </small>
              </div>
              <strong>
                {selectedRisk.residualProbability &&
                selectedRisk.residualImpact
                  ? Number(selectedRisk.residualProbability) *
                    Number(selectedRisk.residualImpact)
                  : "—"}
                /25
              </strong>
            </div>

            <div className="rw-mitigation">
              <h3>
                <ShieldCheck size={17} />
                Recommended mitigation
              </h3>
              <p>{selectedRisk.mitigation}</p>
            </div>

            <FormField label="Update status">
              <select
                value={selectedRisk.status}
                onChange={(event) =>
                  updateRiskStatus(selectedRisk.id, event.target.value)
                }
              >
                <option>Open</option>
                <option>In Progress</option>
                <option>Resolved</option>
              </select>
            </FormField>

            <div className="rw-modal-actions">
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
                  onClick={() =>
                    updateRiskStatus(selectedRisk.id, "Resolved")
                  }
                >
                  <CheckCircle2 size={16} />
                  Mark resolved
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .rw-page {
          --rw-bg: #0b111d;
          --rw-panel: #111b2a;
          --rw-panel-deep: #0c1421;
          --rw-border: #263449;
          --rw-text: #edf3fb;
          --rw-muted: #8fa2bc;
          --rw-orange: #f97316;
          display: flex;
          flex-direction: column;
          gap: 22px;
          min-width: 0;
          color: var(--rw-text);
          font-family: "DM Sans", sans-serif;
        }
        .rw-page, .rw-page * { box-sizing: border-box; }
        .rw-page h1, .rw-page h2, .rw-page h3, .rw-page p { color: inherit; }
        .rw-page .rw-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 18px;
          margin: 0;
        }
        .rw-page .dh-eyebrow {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
          color: #fb923c;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .8px;
          line-height: 1.4;
          text-transform: uppercase;
        }
        .rw-page .rw-header h1 {
          margin: 0;
          color: #f5f8fc;
          font-family: "Manrope", sans-serif;
          font-size: clamp(28px, 3vw, 35px);
          font-weight: 800;
          letter-spacing: -1px;
          line-height: 1.18;
        }
        .rw-page .rw-header p {
          max-width: 720px;
          margin: 9px 0 0;
          color: var(--rw-muted);
          font-size: 12px;
          line-height: 1.8;
        }
        .rw-page .rw-header-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
        }
        .rw-page .dh-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          padding: 10px 14px;
          border: 1px solid var(--rw-border);
          border-radius: 9px;
          color: #dce6f4;
          background: #172235;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          transition: background .18s ease, border-color .18s ease, transform .18s ease;
        }
        .rw-page .dh-btn:hover { background: #202e43; border-color: #41516a; }
        .rw-page .dh-btn:active { transform: translateY(1px); }
        .rw-page .dh-btn-primary {
          border-color: #f97316;
          color: #fff;
          background: #f97316;
        }
        .rw-page .dh-btn-primary:hover { border-color: #ea690d; background: #ea690d; }
        .rw-page .dh-btn-secondary { background: #172235; }
        .rw-page .rw-notice {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          border: 1px solid rgba(16,185,129,.25);
          border-radius: 10px;
          color: #34d399;
          background: rgba(16,185,129,.08);
          font-size: 12px;
        }
        .rw-page .rw-notice span { flex: 1; }
        .rw-page .rw-notice button {
          display: grid;
          place-items: center;
          padding: 4px;
          border: 0;
          color: inherit;
          background: transparent;
          cursor: pointer;
        }
        .rw-page .rw-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .rw-page .dh-card {
          min-width: 0;
          border: 1px solid var(--rw-border);
          border-radius: 14px;
          color: var(--rw-text);
          background: linear-gradient(145deg, #111b2a, #0f1725);
          box-shadow: none;
        }
        .rw-page .rw-stat-card {
          position: relative;
          display: flex;
          align-items: flex-start;
          gap: 13px;
          min-height: 112px;
          padding: 20px;
        }
        .rw-page .rw-stat-icon {
          display: grid;
          place-items: center;
          width: 39px;
          height: 39px;
          flex: 0 0 39px;
          border: 1px solid transparent;
          border-radius: 11px;
        }
        .rw-page .rw-stat-icon.blue { color: #60a5fa; border-color: rgba(59,130,246,.22); background: rgba(59,130,246,.12); }
        .rw-page .rw-stat-icon.red { color: #fb7185; border-color: rgba(244,63,94,.22); background: rgba(244,63,94,.12); }
        .rw-page .rw-stat-icon.orange { color: #fb923c; border-color: rgba(249,115,22,.22); background: rgba(249,115,22,.12); }
        .rw-page .rw-stat-icon.purple { color: #c084fc; border-color: rgba(168,85,247,.22); background: rgba(168,85,247,.12); }
        .rw-page .rw-stat-content { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
        .rw-page .rw-stat-content > span { color: var(--rw-muted); font-size: 11px; }
        .rw-page .rw-stat-content strong { color: #f5f8fc; font-family: "Manrope", sans-serif; font-size: 29px; font-weight: 800; line-height: 1.2; }
        .rw-page .rw-stat-content small { color: #8296b1; font-size: 10px; line-height: 1.5; }
        .rw-page .rw-stat-trend { position: absolute; top: 19px; right: 18px; color: #8296b1; }
        .rw-page .rw-main-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, .96fr);
          gap: 14px;
        }
        .rw-page .rw-overview-card, .rw-page .rw-priority-card, .rw-page .rw-table-card { padding: 21px 22px; }
        .rw-page .dh-card-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 20px;
        }
        .rw-page .dh-card-header h2 {
          margin: 0;
          color: #edf3fb;
          font-family: "Manrope", sans-serif;
          font-size: 14px;
          font-weight: 800;
          line-height: 1.4;
        }
        .rw-page .dh-card-header p { margin: 6px 0 0; color: var(--rw-muted); font-size: 11px; line-height: 1.6; }
        .rw-page .rw-score-label {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 9px;
          border: 1px solid var(--rw-border);
          border-radius: 8px;
          color: var(--rw-muted);
          background: #0d1624;
          font-size: 10px;
          white-space: nowrap;
        }
        .rw-page .rw-score-label strong { color: #fb923c; font-size: 11px; }
        .rw-page .rw-severity-list { display: grid; gap: 7px; }
        .rw-page .rw-severity-row {
          display: grid;
          grid-template-columns: 8px 66px minmax(50px, 1fr) 20px;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-height: 39px;
          padding: 6px 5px;
          border: 1px solid transparent;
          border-radius: 7px;
          color: #dce6f4;
          background: transparent;
          text-align: left;
          cursor: pointer;
        }
        .rw-page .rw-severity-row:hover, .rw-page .rw-severity-row[aria-pressed="true"] {
          border-color: var(--rw-border);
          background: rgba(30,45,66,.6);
        }
        .rw-page .rw-dot { width: 8px; height: 8px; border-radius: 50%; }
        .rw-page .rw-dot.critical { background: #f43f5e; }
        .rw-page .rw-dot.high { background: #f97316; }
        .rw-page .rw-dot.medium { background: #fbbf24; }
        .rw-page .rw-dot.low { background: #34d399; }
        .rw-page .rw-severity-name { color: var(--rw-muted); font-size: 11px; }
        .rw-page .rw-progress-track { height: 6px; overflow: hidden; border-radius: 99px; background: #29364b; }
        .rw-page .rw-progress-fill { display: block; height: 100%; border-radius: inherit; transition: width .25s ease; }
        .rw-page .rw-progress-fill.critical { background: #f43f5e; }
        .rw-page .rw-progress-fill.high { background: #f97316; }
        .rw-page .rw-progress-fill.medium { background: #fbbf24; }
        .rw-page .rw-progress-fill.low { background: #34d399; }
        .rw-page .rw-severity-row strong { color: #edf3fb; font-size: 11px; text-align: right; }
        .rw-page .rw-overview-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 17px;
          padding-top: 15px;
          border-top: 1px solid var(--rw-border);
          color: var(--rw-muted);
          font-size: 10px;
        }
        .rw-page .rw-overview-footer > div { display: flex; align-items: center; gap: 7px; color: #34d399; }
        .rw-page .rw-warning-icon { color: #fb923c; }
        .rw-page .rw-priority-item {
          display: flex;
          align-items: center;
          gap: 11px;
          width: 100%;
          padding: 12px 0;
          border: 0;
          border-bottom: 1px solid var(--rw-border);
          color: var(--rw-text);
          background: transparent;
          text-align: left;
          cursor: pointer;
        }
        .rw-page .rw-priority-item:hover .rw-priority-copy strong { color: #fb923c; }
        .rw-page .rw-priority-icon { display: grid; place-items: center; width: 37px; height: 37px; flex: 0 0 37px; border-radius: 10px; }
        .rw-page .rw-priority-icon.critical, .rw-page .rw-priority-icon.high { color: #fb7185; background: rgba(244,63,94,.12); }
        .rw-page .rw-priority-icon.medium { color: #fbbf24; background: rgba(245,158,11,.12); }
        .rw-page .rw-priority-icon.low { color: #34d399; background: rgba(16,185,129,.12); }
        .rw-page .rw-priority-copy { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; }
        .rw-page .rw-priority-copy strong { overflow: hidden; color: #e8eef7; font-size: 11px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
        .rw-page .rw-priority-copy small { overflow: hidden; color: #8296b1; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
        .rw-page .rw-priority-score { color: #fb923c; font-size: 11px; font-weight: 800; white-space: nowrap; }
        .rw-page .rw-empty-priority { display: grid; justify-items: start; gap: 8px; padding: 20px 0; color: #34d399; }
        .rw-page .rw-empty-priority strong { color: #e8eef7; font-size: 12px; }
        .rw-page .rw-empty-priority span { color: var(--rw-muted); font-size: 11px; }
        .rw-page .rw-text-link { display: inline-flex; align-items: center; gap: 7px; margin-top: 15px; color: #fb923c; font-size: 11px; font-weight: 750; text-decoration: none; }
        .rw-page .rw-text-link:hover { color: #fdba74; }
        .rw-page .rw-table-card { padding-bottom: 12px; }
        .rw-page .rw-table-heading { align-items: center; }
        .rw-page .rw-results-count { padding: 8px 10px; border: 1px solid rgba(249,115,22,.22); border-radius: 8px; color: #fb923c; background: rgba(249,115,22,.08); font-size: 10px; font-weight: 750; white-space: nowrap; }
        .rw-page .rw-filters {
          display: grid;
          grid-template-columns: minmax(180px, 1.7fr) minmax(140px, .9fr) minmax(130px, .85fr) minmax(150px, 1fr);
          gap: 10px;
          margin-bottom: 17px;
        }
        .rw-page .rw-search, .rw-page .rw-select-wrap {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          min-height: 42px;
          padding: 0 12px;
          border: 1px solid #2b3a50;
          border-radius: 9px;
          color: #8fa2bc;
          background: #0b1320;
        }
        .rw-page .rw-search:focus-within, .rw-page .rw-select-wrap:focus-within { border-color: rgba(249,115,22,.65); }
        .rw-page .rw-search input, .rw-page .rw-filters select {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          color: #e7eef8;
          background: transparent;
          font: inherit;
          font-size: 11px;
        }
        .rw-page .rw-search input::placeholder { color: #71839c; }
        .rw-page .rw-filters select { min-height: 40px; padding: 0 8px; cursor: pointer; }
        .rw-page .rw-filters option, .rw-page .rw-modal option { color: #e7eef8; background: #111b2a; }
        .rw-page .rw-filter-select {
          min-height: 42px;
          padding: 0 12px;
          border: 1px solid #2b3a50;
          border-radius: 9px;
          color: #dce6f4;
          background: #0b1320;
          font-size: 11px;
          outline: 0;
        }
        .rw-page .rw-table-scroll { width: 100%; overflow-x: auto; border: 1px solid var(--rw-border); border-radius: 10px; }
        .rw-page .rw-table { width: 100%; min-width: 850px; border-collapse: collapse; text-align: left; }
        .rw-page .rw-table thead { background: #111b2a; }
        .rw-page .rw-table th {
          padding: 14px 13px;
          border-bottom: 1px solid var(--rw-border);
          color: #8fa2bc;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .45px;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .rw-page .rw-table td { padding: 13px; border-bottom: 1px solid rgba(38,52,73,.72); color: #dce6f4; font-size: 11px; vertical-align: middle; }
        .rw-page .rw-table tbody tr { background: #0c1421; transition: background .15s ease; }
        .rw-page .rw-table tbody tr:hover { background: #111d2d; }
        .rw-page .rw-table tbody tr:last-child td { border-bottom: 0; }
        .rw-page .rw-risk-title { display: grid; gap: 5px; min-width: 180px; }
        .rw-page .rw-risk-title strong { color: #edf3fb; font-size: 11px; font-weight: 750; }
        .rw-page .rw-risk-title span { display: flex; align-items: center; gap: 5px; color: #8fa2bc; font-size: 10px; }
        .rw-page .rw-risk-title small, .rw-page .rw-category { color: #71839c; font-size: 10px; }
        .rw-page .rw-project-name { display: block; min-width: 130px; color: #dce6f4; font-size: 11px; }
        .rw-page .rw-category { display: block; margin-top: 5px; }
        .rw-page .rw-badge, .rw-page .rw-status {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 7px 9px;
          border: 1px solid transparent;
          border-radius: 7px;
          font-size: 10px;
          font-weight: 750;
          white-space: nowrap;
        }
        .rw-page .rw-badge.critical, .rw-page .rw-status.open { color: #fb7185; border-color: rgba(244,63,94,.22); background: rgba(244,63,94,.09); }
        .rw-page .rw-badge.high { color: #fb923c; border-color: rgba(249,115,22,.22); background: rgba(249,115,22,.09); }
        .rw-page .rw-badge.medium, .rw-page .rw-status.progress { color: #fbbf24; border-color: rgba(245,158,11,.22); background: rgba(245,158,11,.09); }
        .rw-page .rw-badge.low, .rw-page .rw-status.resolved { color: #34d399; border-color: rgba(16,185,129,.22); background: rgba(16,185,129,.09); }
        .rw-page .rw-score-cell { display: flex; align-items: baseline; gap: 3px; white-space: nowrap; }
        .rw-page .rw-score-cell strong { color: #f5f8fc; font-size: 13px; }
        .rw-page .rw-score-cell > span { color: #71839c; font-size: 10px; }
        .rw-page .rw-score-cell small { display: block; margin-left: 5px; color: #8296b1; font-size: 9px; }
        .rw-page .rw-date { color: #a8b8cb !important; white-space: nowrap; }
        .rw-page .rw-view-button {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 10px;
          border: 1px solid #34445b;
          border-radius: 8px;
          color: #dce6f4;
          background: #172235;
          font-size: 10px;
          font-weight: 750;
          cursor: pointer;
        }
        .rw-page .rw-view-button:hover { border-color: rgba(249,115,22,.45); color: #fb923c; }
        .rw-page .rw-empty-state { display: grid; justify-items: center; gap: 10px; padding: 38px 18px; color: #8fa2bc; text-align: center; }
        .rw-page .rw-empty-state strong { color: #edf3fb; font-size: 13px; }
        .rw-page .rw-empty-state span { font-size: 11px; }
        .rw-page .rw-bottom-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .rw-page .rw-bottom-link {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          padding: 16px;
          border: 1px solid var(--rw-border);
          border-radius: 12px;
          color: #fb923c;
          background: linear-gradient(145deg, #111b2a, #0f1725);
          text-decoration: none;
          transition: border-color .18s ease, transform .18s ease;
        }
        .rw-page .rw-bottom-link:hover { border-color: rgba(249,115,22,.42); transform: translateY(-1px); }
        .rw-page .rw-bottom-link > span { display: grid; flex: 1; gap: 5px; min-width: 0; }
        .rw-page .rw-bottom-link strong { color: #edf3fb; font-size: 12px; }
        .rw-page .rw-bottom-link small { color: #8fa2bc; font-size: 10px; }
        .rw-page .rw-modal-backdrop {
          position: fixed;
          z-index: 1000;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 22px;
          overflow-y: auto;
          background: rgba(3,8,15,.78);
          backdrop-filter: blur(7px);
        }
        .rw-page .rw-modal {
          width: min(100%, 680px);
          max-height: calc(100vh - 44px);
          overflow-y: auto;
          padding: 24px;
          border: 1px solid #34445b;
          border-radius: 16px;
          color: #edf3fb;
          background: #101a29;
          box-shadow: 0 24px 80px rgba(0,0,0,.45);
        }
        .rw-page .rw-modal-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; margin-bottom: 20px; }
        .rw-page .rw-modal-header h2 { margin: 8px 0 5px; color: #f5f8fc; font-family: "Manrope", sans-serif; font-size: 23px; font-weight: 800; line-height: 1.25; }
        .rw-page .rw-modal-header p { margin: 0; color: #8fa2bc; font-size: 12px; line-height: 1.6; }
        .rw-page .rw-close-button { display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 36px; border: 1px solid var(--rw-border); border-radius: 9px; color: #a8b8cb; background: #172235; cursor: pointer; }
        .rw-page .rw-close-button:hover { color: #fb923c; border-color: rgba(249,115,22,.4); }
        .rw-page .rw-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
        .rw-page .rw-form-field { display: flex; flex-direction: column; gap: 7px; min-width: 0; margin-bottom: 14px; color: #a8b8cb; font-size: 11px; font-weight: 700; }
        .rw-page .rw-form-field > span b { color: #fb7185; }
        .rw-page .rw-form-field input, .rw-page .rw-form-field select, .rw-page .rw-form-field textarea {
          width: 100%;
          min-width: 0;
          padding: 11px 12px;
          border: 1px solid #2b3a50;
          border-radius: 9px;
          outline: 0;
          color: #edf3fb;
          background: #0b1320;
          font: inherit;
          font-size: 12px;
        }
        .rw-page .rw-form-field textarea { resize: vertical; line-height: 1.6; }
        .rw-page .rw-form-field input:focus, .rw-page .rw-form-field select:focus, .rw-page .rw-form-field textarea:focus { border-color: #f97316; }
        .rw-page .rw-score-preview, .rw-page .rw-detail-score {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 5px 0 20px;
          padding: 14px;
          border: 1px solid var(--rw-border);
          border-radius: 10px;
          background: #0b1320;
        }
        .rw-page .rw-score-preview > div, .rw-page .rw-detail-score > div { display: grid; flex: 1; gap: 4px; }
        .rw-page .rw-score-preview span, .rw-page .rw-detail-score span { color: #dce6f4; font-size: 11px; font-weight: 750; }
        .rw-page .rw-score-preview small, .rw-page .rw-detail-score small { color: #8296b1; font-size: 10px; }
        .rw-page .rw-score-preview > strong, .rw-page .rw-detail-score > strong { color: #fb923c; font-family: "Manrope", sans-serif; font-size: 22px; }
        .rw-page .rw-modal-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
        .rw-page .rw-detail-badges { display: flex; flex-wrap: wrap; gap: 9px; margin-bottom: 18px; }
        .rw-page .rw-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
        .rw-page .rw-detail-item { display: grid; gap: 6px; padding: 12px; border: 1px solid var(--rw-border); border-radius: 9px; background: #0c1421; }
        .rw-page .rw-detail-item span { color: #8296b1; font-size: 10px; }
        .rw-page .rw-detail-item strong { overflow-wrap: anywhere; color: #e7eef8; font-size: 11px; line-height: 1.5; }
        .rw-page .rw-mitigation { margin: 15px 0 18px; padding: 15px; border: 1px solid rgba(249,115,22,.2); border-radius: 10px; background: rgba(249,115,22,.06); }
        .rw-page .rw-mitigation h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; color: #fb923c; font-size: 12px; }
        .rw-page .rw-mitigation p { margin: 0; color: #c1cede; font-size: 12px; line-height: 1.7; }
        @media (max-width: 1050px) {
          .rw-page .rw-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .rw-page .rw-main-grid { grid-template-columns: minmax(0, 1fr); }
          .rw-page .rw-filters { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
        }
        @media (max-width: 620px) {
          .rw-page { gap: 16px; }
          .rw-page .rw-header { flex-direction: column; }
          .rw-page .rw-header-actions { width: 100%; }
          .rw-page .rw-header-actions .dh-btn { flex: 1; }
          .rw-page .rw-stats-grid, .rw-page .rw-bottom-links { grid-template-columns: minmax(0, 1fr); }
          .rw-page .rw-stat-card { min-height: 98px; padding: 16px; }
          .rw-page .rw-overview-card, .rw-page .rw-priority-card, .rw-page .rw-table-card { padding: 16px; }
          .rw-page .rw-filters { grid-template-columns: minmax(0, 1fr); }
          .rw-page .rw-form-grid, .rw-page .rw-detail-grid { grid-template-columns: minmax(0, 1fr); }
          .rw-page .rw-modal { padding: 18px; }
          .rw-page .rw-score-preview { flex-wrap: wrap; }
          .rw-page .rw-overview-footer { align-items: flex-start; flex-direction: column; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rw-page *, .rw-page *::before, .rw-page *::after { transition: none !important; }
        }
        /* Fix white table header */
        .rw-page .rw-table-scroll {
          background: #0c1421 !important;
          border-color: #263449 !important;
        }

        .rw-page .rw-table thead,
        .rw-page .rw-table thead tr,
        .rw-page .rw-table thead th {
          background: #111b2a !important;
          color: #8fa2bc !important;
        }

        .rw-page .rw-table tbody tr,
        .rw-page .rw-table tbody td {
          background: #0c1421 !important;
          color: #dce6f4 !important;
        }

        .rw-page .rw-table tbody tr:hover,
        .rw-page .rw-table tbody tr:hover td {
          background: #111d2d !important;
        }
        .rw-page .rw-analytics-card {
          min-width: 0;
          padding: 21px 22px;
        }
        .rw-page .rw-matrix-layout {
          display: flex;
          align-items: center;
          gap: 12px;
          overflow-x: auto;
        }
        .rw-page .rw-matrix-y-label {
          color: #8fa2bc;
          font-size: 10px;
          font-weight: 800;
          writing-mode: vertical-rl;
          transform: rotate(180deg);
        }
        .rw-page .rw-matrix-content {
          flex: 1;
          min-width: 260px;
        }
        .rw-page .rw-matrix {
          display: grid;
          grid-template-columns: repeat(5, minmax(40px, 1fr));
          gap: 5px;
        }
        .rw-page .rw-matrix-cell {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 55px;
          gap: 4px;
          border: 1px solid transparent;
          border-radius: 7px;
          color: #fff;
          cursor: pointer;
          transition: filter .15s ease, transform .15s ease;
        }
        .rw-page .rw-matrix-cell:hover {
          filter: brightness(1.25);
          transform: translateY(-2px);
        }
        .rw-page .rw-matrix-cell strong {
          font-size: 15px;
        }
        .rw-page .rw-matrix-cell small {
          font-size: 9px;
          opacity: .8;
        }
        .rw-page .rw-matrix-cell.low {
          background: rgba(16,185,129,.2);
          border-color: rgba(52,211,153,.35);
        }
        .rw-page .rw-matrix-cell.medium {
          background: rgba(245,158,11,.2);
          border-color: rgba(251,191,36,.35);
        }
        .rw-page .rw-matrix-cell.high {
          background: rgba(249,115,22,.22);
          border-color: rgba(249,115,22,.4);
        }
        .rw-page .rw-matrix-cell.critical {
          background: rgba(244,63,94,.24);
          border-color: rgba(251,113,133,.4);
        }
        .rw-page .rw-matrix-x-label {
          display: grid;
          grid-template-columns: repeat(5, minmax(40px, 1fr));
          gap: 5px;
          margin-top: 9px;
          color: #8296b1;
          font-size: 9px;
          text-align: center;
        }
        .rw-page .rw-matrix-x-label > span {
          white-space: nowrap;
        }
        .rw-page .rw-matrix-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 17px;
          margin-top: 19px;
          padding-top: 14px;
          border-top: 1px solid var(--rw-border);
        }
        .rw-page .rw-matrix-legend span {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #a8b8cb;
          font-size: 10px;
        }
        .rw-page .rw-project-comparison,
        .rw-page .rw-mitigation-list,
        .rw-page .rw-recurring-list,
        .rw-page .rw-residual-list {
          display: grid;
          gap: 5px;
        }
        .rw-page .rw-project-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 9px;
          padding: 12px 0;
          border: 0;
          border-bottom: 1px solid var(--rw-border);
          color: var(--rw-text);
          background: transparent;
          text-align: left;
          cursor: pointer;
        }
        .rw-page .rw-project-row-copy,
        .rw-page .rw-mitigation-row-copy,
        .rw-page .rw-recurring-row > span:first-child,
        .rw-page .rw-residual-row > span:first-child {
          display: grid;
          gap: 5px;
          min-width: 0;
        }
        .rw-page .rw-project-row-copy strong,
        .rw-page .rw-mitigation-row-copy strong,
        .rw-page .rw-recurring-row strong,
        .rw-page .rw-residual-row strong {
          color: #edf3fb;
          font-size: 11px;
          line-height: 1.5;
        }
        .rw-page .rw-project-row-copy small,
        .rw-page .rw-mitigation-row-copy small,
        .rw-page .rw-recurring-row small,
        .rw-page .rw-residual-row small {
          color: #8296b1;
          font-size: 10px;
          line-height: 1.5;
        }
        .rw-page .rw-project-average {
          display: flex;
          align-items: baseline;
          gap: 3px;
          color: #fb923c;
          white-space: nowrap;
        }
        .rw-page .rw-project-average strong {
          font-size: 16px;
        }
        .rw-page .rw-project-average small {
          color: #8296b1;
          font-size: 9px;
        }
        .rw-page .rw-project-bar {
          grid-column: 1 / -1;
          height: 5px;
          overflow: hidden;
          border-radius: 99px;
          background: #29364b;
        }
        .rw-page .rw-project-bar span {
          display: block;
          height: 100%;
          border-radius: inherit;
          background: #f97316;
        }
        .rw-page .rw-mitigation-summary {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
          margin-bottom: 12px;
        }
        .rw-page .rw-mitigation-summary > div {
          display: grid;
          gap: 5px;
          padding: 11px;
          border: 1px solid var(--rw-border);
          border-radius: 9px;
          background: #0c1421;
        }
        .rw-page .rw-mitigation-summary strong {
          color: #fb923c;
          font-size: 20px;
        }
        .rw-page .rw-mitigation-summary span {
          color: #8296b1;
          font-size: 9px;
        }
        .rw-page .rw-mitigation-row,
        .rw-page .rw-recurring-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
          padding: 11px 0;
          border: 0;
          border-bottom: 1px solid var(--rw-border);
          color: var(--rw-text);
          background: transparent;
          text-align: left;
          cursor: pointer;
        }
        .rw-page .rw-mitigation-row:hover strong,
        .rw-page .rw-recurring-row:hover strong,
        .rw-page .rw-project-row:hover strong {
          color: #fb923c;
        }
        .rw-page .rw-deadline {
          padding: 6px 8px;
          border: 1px solid rgba(245,158,11,.2);
          border-radius: 7px;
          color: #fbbf24;
          background: rgba(245,158,11,.08);
          font-size: 9px;
          font-weight: 750;
          white-space: nowrap;
        }
        .rw-page .rw-deadline.overdue {
          border-color: rgba(244,63,94,.25);
          color: #fb7185;
          background: rgba(244,63,94,.1);
        }
        .rw-page .rw-occurrence-count {
          color: #fb923c;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }
        .rw-page .rw-residual-highlight {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 14px;
        }
        .rw-page .rw-residual-highlight > div {
          display: grid;
          gap: 6px;
          padding: 13px;
          border: 1px solid var(--rw-border);
          border-radius: 9px;
          background: #0c1421;
        }
        .rw-page .rw-residual-highlight span {
          color: #8296b1;
          font-size: 10px;
        }
        .rw-page .rw-residual-highlight strong {
          color: #fb923c;
          font-size: 23px;
        }
        .rw-page .rw-residual-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid var(--rw-border);
        }
        .rw-page .rw-residual-score {
          color: #34d399;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }
        .rw-page .rw-analytics-note {
          margin: 15px 0 0;
          color: #8296b1;
          font-size: 10px;
          line-height: 1.7;
        }
        .rw-page .rw-analytics-empty {
          padding: 20px 0;
          color: #8296b1;
          font-size: 11px;
        }
        @media (max-width: 620px) {
          .rw-page .rw-analytics-card {
            padding: 16px;
          }
          .rw-page .rw-matrix-cell {
            min-height: 45px;
          }
          .rw-page .rw-matrix-x-label {
            font-size: 8px;
          }
          .rw-page .rw-mitigation-summary {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          .rw-page .rw-residual-highlight {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}

function StatCard({ label, value, detail, icon, tone }) {
  return (
    <div className="dh-card rw-stat-card">
      <div className={`rw-stat-icon ${tone}`}>{icon}</div>
      <div className="rw-stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
      <span className="rw-stat-trend" aria-hidden="true">
        {tone === "red" || tone === "orange" ? (
          <ArrowUpRight size={17} />
        ) : (
          <ArrowDownRight size={17} />
        )}
      </span>
    </div>
  );
}

function FormField({ label, required = false, children }) {
  return (
    <label className="rw-form-field">
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {children}
    </label>
  );
}

function DetailItem({ label, value }) {
  return (
    <div className="rw-detail-item">
      <span>{label}</span>
      <strong>{value || "Not assigned"}</strong>
    </div>
  );
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function probabilityLabel(number) {
  return ["", "Rare", "Unlikely", "Possible", "Likely", "Almost certain"][
    number
  ];
}

function impactLabel(number) {
  return ["", "Negligible", "Minor", "Moderate", "Major", "Severe"][number];
}
