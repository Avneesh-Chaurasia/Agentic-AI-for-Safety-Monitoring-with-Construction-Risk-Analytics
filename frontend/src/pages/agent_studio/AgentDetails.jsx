import { useLayoutEffect, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  ClipboardCheck,
  Shield,
  FileText,
  CheckCircle2,
  ArrowRight,
  Bot,
  Target,
  Workflow,
  Database,
  Layers,
  Gauge,
  BellRing,
} from "lucide-react";

const AGENTS = {
  safety: {
    id: "safety",
    name: "Safety Agent",
    subtitle: "Construction Site Safety Monitoring",
    icon: ShieldCheck,
    color: "blue",
    description:
      "The Safety Agent analyzes construction-site inspection data to identify unsafe conditions, PPE violations, and potential safety hazards. It helps safety teams understand site conditions and take corrective action.",
    purpose:
      "Improve construction-site safety by identifying unsafe practices and providing actionable safety recommendations.",
    responsibilities: [
      "Analyze detected workers, PPE, and site objects.",
      "Identify missing helmets, safety vests, and other PPE violations.",
      "Review detected hazards and unsafe working conditions.",
      "Prioritize safety issues based on their potential impact.",
      "Generate practical corrective safety recommendations.",
    ],
    inputs: [
      "Construction-site inspection images",
      "Object detection results",
      "Project and site information",
      "Safety inspection metadata",
    ],
    outputs: [
      "Identified safety violations",
      "Hazard observations",
      "Safety findings and risk indicators",
      "Corrective recommendations",
      "Safety summary",
    ],
    workflow: [
      "Receive inspection data",
      "Analyze detected objects and hazards",
      "Evaluate safety violations",
      "Generate recommendations",
      "Prepare safety findings",
    ],
  },

  risk: {
    id: "risk",
    name: "Risk Agent",
    subtitle: "Construction Site Risk Assessment and Prioritization",
    icon: Gauge,
    color: "rose",

    description:
      "The Risk Agent evaluates identified construction-site hazards, safety violations, and inspection findings to determine their potential severity and overall risk level. It prioritizes risks based on their likelihood, potential impact, and urgency, helping safety teams focus on the most critical issues.",

    purpose:
      "Evaluate, classify, and prioritize construction-site risks to support informed decision-making and proactive risk management.",

    responsibilities: [
      "Evaluate identified hazards and safety violations.",
      "Assess the likelihood and potential impact of identified risks.",
      "Classify risks into Low, Medium, High, and Critical categories.",
      "Prioritize hazards based on their severity and urgency.",
      "Identify high-priority risks requiring immediate attention.",
      "Generate risk assessment summaries and mitigation recommendations.",
    ],

    inputs: [
      "Safety Agent findings",
      "Detected PPE violations and hazards",
      "Construction-site inspection results",
      "Project and site information",
      "Historical risk and incident information",
    ],

    outputs: [
      "Overall site risk assessment",
      "Risk severity classifications",
      "Prioritized risk findings",
      "High and critical risk identification",
      "Risk mitigation recommendations",
      "Risk assessment summary",
    ],

    workflow: [
      "Receive safety findings and inspection results",
      "Identify potential construction-site risks",
      "Evaluate risk likelihood and impact",
      "Calculate and classify risk severity",
      "Prioritize risks and generate mitigation recommendations",
    ],
  },
  
  compliance: {
    id: "compliance",
    name: "Compliance Agent",
    subtitle: "Safety Standards and Regulatory Compliance",
    icon: ClipboardCheck,
    color: "emerald",
    description:
      "The Compliance Agent reviews inspection findings against configured safety requirements and applicable compliance criteria. It helps organizations identify compliance gaps and track corrective actions.",
    purpose:
      "Help construction teams monitor safety compliance and identify areas that require regulatory or internal policy attention.",
    responsibilities: [
      "Review inspection findings against configured requirements.",
      "Identify potential compliance violations.",
      "Highlight missing or incomplete compliance evidence.",
      "Identify requirements that need attention.",
      "Generate compliance observations and recommendations.",
    ],
    inputs: [
      "Inspection findings",
      "Configured compliance requirements",
      "Project information",
      "Available safety documentation",
    ],
    outputs: [
      "Compliance status",
      "Identified compliance gaps",
      "Requirement-wise observations",
      "Evidence gaps",
      "Compliance recommendations",
    ],
    workflow: [
      "Receive inspection findings",
      "Load applicable requirements",
      "Compare findings against requirements",
      "Identify compliance gaps",
      "Generate compliance results",
    ],
  },

  insurance: {
    id: "insurance",
    name: "Insurance Agent",
    subtitle: "Insurance Coverage and Risk Review",
    icon: Shield,
    color: "violet",
    description:
      "The Insurance Agent reviews available inspection and project risk information alongside recorded insurance policy details. It helps users understand potential coverage concerns and insurance-related attention areas.",
    purpose:
      "Connect construction-site risk information with recorded insurance policies to support insurance awareness and risk management.",
    responsibilities: [
      "Review available project risk information.",
      "Examine recorded insurance policy details.",
      "Identify missing or incomplete policy information.",
      "Highlight potential insurance-related concerns.",
      "Generate insurance review observations.",
    ],
    inputs: [
      "Inspection and risk findings",
      "Project information",
      "Recorded insurance policies",
      "Policy coverage and expiry details",
    ],
    outputs: [
      "Insurance review summary",
      "Policy-related observations",
      "Potential coverage concerns",
      "Missing information alerts",
      "Insurance recommendations",
    ],
    workflow: [
      "Receive project and inspection information",
      "Retrieve linked insurance policies",
      "Review available policy details",
      "Compare relevant risk information",
      "Generate insurance observations",
    ],
  },

  alert: {
    id: "alert",
    name: "Alert Agent",
    subtitle: "Safety Alerts and Critical Event Notifications",
    icon: BellRing,
    color: "orange",

    description:
      "The Alert Agent processes safety findings and risk assessment results to identify conditions that require attention or immediate intervention. It generates priority-based alerts for critical hazards, serious PPE violations, and high-risk site conditions, helping safety teams respond promptly.",

    purpose:
      "Generate timely, priority-based safety alerts to ensure that critical construction-site risks receive appropriate attention and corrective action.",

    responsibilities: [
      "Monitor safety findings and risk assessment results.",
      "Identify high-priority and critical safety conditions.",
      "Generate alerts for serious hazards and PPE violations.",
      "Assign alert priorities based on risk severity.",
      "Provide relevant alert descriptions and recommended actions.",
      "Communicate critical findings for timely safety intervention.",
    ],

    inputs: [
      "Safety Agent findings",
      "Risk Agent assessment results",
      "Detected hazards and PPE violations",
      "Risk severity classifications",
      "Project and inspection information",
    ],

    outputs: [
      "Generated safety alerts",
      "Alert priority classifications",
      "Critical hazard notifications",
      "Alert descriptions and supporting findings",
      "Recommended corrective actions",
      "Alert summary",
    ],

    workflow: [
      "Receive safety and risk assessment findings",
      "Evaluate conditions requiring attention",
      "Determine alert priority and severity",
      "Generate relevant safety alerts",
      "Prepare alerts and recommended corrective actions",
    ],
  },

  reporting: {
    id: "reporting",
    name: "Reporting Agent",
    subtitle: "Inspection Reports and Documentation",
    icon: FileText,
    color: "amber",
    description:
      "The Reporting Agent organizes the results produced by the selected agents into a structured inspection report. It presents relevant findings, observations, recommendations, and execution information.",
    purpose:
      "Convert agent execution results into clear, organized, and useful inspection reports.",
    responsibilities: [
      "Collect results from executed agents.",
      "Organize inspection findings into report sections.",
      "Summarize relevant observations and recommendations.",
      "Include inspection and project information.",
      "Generate a structured execution report.",
    ],
    inputs: [
      "Inspection metadata",
      "Selected agent results",
      "Safety findings",
      "Compliance observations",
      "Insurance observations",
    ],
    outputs: [
      "Inspection report",
      "Agent-wise findings",
      "Consolidated observations",
      "Recommendations",
      "Execution summary",
    ],
    workflow: [
      "Receive completed agent results",
      "Identify which agents were executed",
      "Collect relevant findings",
      "Organize report sections",
      "Generate the final report",
    ],
  },
};

const COLOR_STYLES = {
  blue: {
    icon: "ad-blue-icon",
    border: "ad-blue-border",
    bullet: "ad-blue-bullet",
    badge: "ad-blue-badge",
  },
  rose: {
    icon: "ad-rose-icon",
    border: "ad-rose-border",
    bullet: "ad-rose-bullet",
    badge: "ad-rose-badge",
  },
  emerald: {
    icon: "ad-emerald-icon",
    border: "ad-emerald-border",
    bullet: "ad-emerald-bullet",
    badge: "ad-emerald-badge",
  },
  violet: {
    icon: "ad-violet-icon",
    border: "ad-violet-border",
    bullet: "ad-violet-bullet",
    badge: "ad-violet-badge",
  },
  orange: {
    icon: "ad-orange-icon",
    border: "ad-orange-border",
    bullet: "ad-orange-bullet",
    badge: "ad-orange-badge",
  },
  amber: {
    icon: "ad-amber-icon",
    border: "ad-amber-border",
    bullet: "ad-amber-bullet",
    badge: "ad-amber-badge",
  },
};

const styles = `
.agent-details-page {
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding-bottom: 35px;
  color: #e8edf7;
}

.agent-details-page * {
  box-sizing: border-box;
}

/* HEADER */

.ad-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 25px;
}

.ad-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 17px;
  padding: 0;
  border: none;
  background: transparent;
  color: #91a0b7;
  font-size: 12px;
  cursor: pointer;
  transition: color .2s;
}

.ad-back:hover {
  color: #fff;
}

.ad-title-row {
  display: flex;
  align-items: center;
  gap: 15px;
}

.ad-agent-icon {
  width: 55px;
  height: 55px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 15px;
}

.ad-title {
  margin: 0;
  color: #f1f5f9;
  font-size: 25px;
  font-weight: 700;
  letter-spacing: -.5px;
}

.ad-subtitle {
  margin: 5px 0 0;
  color: #8d9bb1;
  font-size: 12px;
}

.ad-primary-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 12px 18px;
  border: 1px solid #477fe0;
  border-radius: 10px;
  background: #3269c5;
  color: white;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s, transform .2s;
}

.ad-primary-button:hover {
  background: #407ce0;
  transform: translateY(-1px);
}

/* COLOR VARIANTS */
.ad-blue-icon {
  background: rgba(59,130,246,.13);
  color: #60a5fa;
}

/* RISK AGENT - ROSE */
.ad-rose-icon {
  background: rgba(244,63,94,.13);
  color: #fb7185;
}
.ad-rose-border {
  border-color: rgba(244,63,94,.3) !important;
}
.ad-rose-bullet {
  background: #fb7185;
}
.ad-rose-badge {
  background: rgba(244,63,94,.13);
  color: #fb7185;
}

.ad-emerald-icon {
  background: rgba(16,185,129,.13);
  color: #34d399;
}

.ad-violet-icon {
  background: rgba(139,92,246,.13);
  color: #a78bfa;
}

/* ALERT AGENT - ORANGE */
.ad-orange-icon {
  background: rgba(249,115,22,.13);
  color: #fb923c;
}
.ad-orange-border {
  border-color: rgba(249,115,22,.3) !important;
}
.ad-orange-bullet {
  background: #fb923c;
}
.ad-orange-badge {
  background: rgba(249,115,22,.13);
  color: #fb923c;
}

.ad-amber-icon {
  background: rgba(245,158,11,.13);
  color: #fbbf24;
}

.ad-blue-border { border-color: rgba(59,130,246,.3) !important; }
.ad-emerald-border { border-color: rgba(16,185,129,.3) !important; }
.ad-violet-border { border-color: rgba(139,92,246,.3) !important; }
.ad-amber-border { border-color: rgba(245,158,11,.3) !important; }

.ad-blue-bullet { background: #60a5fa; }
.ad-emerald-bullet { background: #34d399; }
.ad-violet-bullet { background: #a78bfa; }
.ad-amber-bullet { background: #fbbf24; }

.ad-blue-badge { background: rgba(59,130,246,.13); color: #60a5fa; }
.ad-emerald-badge { background: rgba(16,185,129,.13); color: #34d399; }
.ad-violet-badge { background: rgba(139,92,246,.13); color: #a78bfa; }
.ad-amber-badge { background: rgba(245,158,11,.13); color: #fbbf24; }

/* COMMON CARDS */

.ad-card {
  padding: 21px;
  border: 1px solid #27364d;
  border-radius: 15px;
  background: rgba(16,26,44,.75);
}

.ad-section-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 17px;
}

.ad-section-icon {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 9px;
  background: #202e46;
  color: #a9bad2;
}

.ad-section-heading h2,
.ad-section-heading h3 {
  margin: 0;
  color: #edf2fa;
  font-size: 14px;
  font-weight: 650;
}

.ad-section-heading p {
  margin: 4px 0 0;
  color: #7889a3;
  font-size: 11px;
}

.ad-overview {
  margin-bottom: 27px;
  border: 1px solid;
  background: rgba(16,26,44,.85);
}

.ad-overview-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.ad-overview-top h2 {
  margin: 0;
  color: #f1f5f9;
  font-size: 15px;
  font-weight: 650;
}

.ad-status {
  margin-left: auto;
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 600;
}

.ad-description {
  max-width: 900px;
  margin: 0;
  color: #b7c3d4;
  font-size: 13px;
  line-height: 1.9;
}

.ad-purpose {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #2a394e;
}

.ad-purpose-label {
  margin: 0 0 8px;
  color: #8292aa;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.1px;
  text-transform: uppercase;
}

.ad-purpose p {
  margin: 0;
  color: #e0e7f0;
  font-size: 12px;
  line-height: 1.8;
}

/* RESPONSIBILITIES */

.ad-section {
  margin-bottom: 27px;
}

.ad-section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
}

.ad-section-title h2 {
  margin: 0;
  color: #edf2fa;
  font-size: 16px;
  font-weight: 650;
}

.ad-section-title svg {
  color: #91a3bc;
}

.ad-responsibility-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.ad-responsibility {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px;
  border: 1px solid #27364d;
  border-radius: 11px;
  background: rgba(16,26,44,.55);
}

.ad-responsibility-dot {
  width: 7px;
  height: 7px;
  margin-top: 6px;
  flex-shrink: 0;
  border-radius: 50%;
}

.ad-responsibility p {
  margin: 0;
  color: #c0ccdc;
  font-size: 12px;
  line-height: 1.7;
}

/* INPUTS AND OUTPUTS */

.ad-io-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 27px;
}

.ad-io-card {
  min-width: 0;
}

.ad-item-count {
  margin-left: auto;
  color: #7789a3;
  font-size: 10px;
}

.ad-info-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.ad-info-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.ad-info-item svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: #8193ad;
}

.ad-info-item p {
  margin: 0;
  color: #bdc9d9;
  font-size: 12px;
  line-height: 1.7;
}

/* EXECUTION WORKFLOW TIMELINE */

.ad-workflow-card {
  margin-bottom: 27px;
  padding: 24px;
  background:
    linear-gradient(135deg, rgba(30, 45, 70, .45), transparent 60%),
    rgba(16, 26, 44, .85);
}

.ad-workflow-heading {
  padding-bottom: 18px;
  margin-bottom: 8px;
  border-bottom: 1px solid #29384e;
}

.ad-workflow-count {
  margin-left: auto;
  padding: 6px 11px;
  border: 1px solid #34445c;
  border-radius: 20px;
  color: #a9bad0;
  font-size: 10px;
  white-space: nowrap;
}

.ad-workflow-timeline {
  display: flex;
  flex-direction: column;
}

.ad-timeline-step {
  display: flex;
  align-items: flex-start;
  gap: 17px;
  min-height: 88px;
  position: relative;
}

.ad-timeline-marker {
  width: 38px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  align-self: stretch;
}

.ad-timeline-number {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 11px;
  font-size: 11px;
  font-weight: 750;
  z-index: 1;
}

.ad-timeline-connector {
  width: 2px;
  flex: 1;
  min-height: 38px;
  margin: 5px 0;
  background: linear-gradient(
    to bottom,
    rgba(148,163,184,.5),
    rgba(148,163,184,.12)
  );
}

.ad-timeline-content {
  flex: 1;
  min-width: 0;
  padding: 2px 0 23px;
}

.ad-timeline-label {
  display: block;
  margin-bottom: 6px;
  color: #8293ad;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 1.2px;
}

.ad-timeline-content h3 {
  margin: 0;
  color: #e8eef8;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.6;
}

.ad-timeline-content p {
  max-width: 850px;
  margin: 5px 0 0;
  color: #91a1b8;
  font-size: 11px;
  line-height: 1.7;
}

.ad-timeline-complete {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0 0 10px;
  color: #7dd3a7;
  font-size: 10px;
  white-space: nowrap;
}

@media (max-width: 600px) {
  .ad-workflow-card {
    padding: 17px;
  }

  .ad-timeline-step {
    gap: 12px;
  }

  .ad-timeline-complete {
    display: none;
  }
}

/* BOTTOM ACTION */

.ad-bottom-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  padding: 20px;
  border: 1px solid #293b55;
  border-radius: 14px;
  background: rgba(16,26,44,.7);
}

.ad-bottom-action h3 {
  margin: 0;
  color: #edf2fa;
  font-size: 14px;
  font-weight: 650;
}

.ad-bottom-action p {
  margin: 6px 0 0;
  color: #8999b0;
  font-size: 11px;
  line-height: 1.6;
}

/* NOT FOUND */

.ad-not-found {
  min-height: 65vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 25px;
  text-align: center;
}

.ad-not-found-icon {
  width: 65px;
  height: 65px;
  display: grid;
  place-items: center;
  margin-bottom: 18px;
  border-radius: 17px;
  background: #1b2940;
  color: #9baac0;
}

.ad-not-found h2 {
  margin: 0;
  color: #f1f5f9;
  font-size: 21px;
}

.ad-not-found p {
  max-width: 420px;
  margin: 10px 0 0;
  color: #8c9bb1;
  font-size: 12px;
  line-height: 1.8;
}

/* RESPONSIVE */

@media (max-width: 1000px) {
  .ad-workflow-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .ad-header {
    align-items: flex-start;
  }

  .ad-title {
    font-size: 21px;
  }

  .ad-primary-button {
    width: 100%;
  }

  .ad-responsibility-grid,
  .ad-io-grid {
    grid-template-columns: 1fr;
  }

  .ad-workflow-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 420px) {
  .ad-agent-icon {
    width: 46px;
    height: 46px;
  }

  .ad-title {
    font-size: 18px;
  }

  .ad-workflow-grid {
    grid-template-columns: 1fr;
  }

  .ad-card {
    padding: 16px;
  }
}
`;

function InfoSection({ title, icon: Icon, items, colorStyles }) {
  return (
    <section className="ad-card ad-io-card">
      <div className="ad-section-heading">
        <div className={`ad-section-icon ${colorStyles.icon}`}>
          <Icon size={18} />
        </div>

        <h3>{title}</h3>

        <span className="ad-item-count">
          {items.length} items
        </span>
      </div>

      <div className="ad-info-list">
        {items.map((item, index) => (
          <div key={index} className="ad-info-item">
            <CheckCircle2 size={15} />
            <p>{item}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function AgentDetails() {
  const navigate = useNavigate();
  const { agentId, id } = useParams();

  const currentAgentId = (agentId || id || "").toLowerCase();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [currentAgentId]);

  const pageRef = useRef(null);
  useLayoutEffect(() => {
    // Reset normal browser scrolling
    window.scrollTo(0, 0);

    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0;
    }

    // Reset the application's independently scrolling containers
    let element = pageRef.current?.parentElement;

    while (element) {
      const styles = window.getComputedStyle(element);

      if (
        element.scrollHeight > element.clientHeight &&
        ["auto", "scroll", "overlay"].includes(styles.overflowY)
      ) {
        element.scrollTop = 0;
      }

      element = element.parentElement;
    }
  }, [currentAgentId]);

  const agent = AGENTS[currentAgentId];

  const goToInspection = () => {
    navigate("/agent-studio/new-inspection", {
      state: { selectedAgent: agent.id },
    });
  };

  if (!agent) {
    return (
      <>
        <style>{styles}</style>

        <div className="ad-not-found">
          <div className="ad-not-found-icon">
            <Bot size={32} />
          </div>

          <h2>Agent not found</h2>

          <p>
            The requested agent could not be found. Please return to Agent
            Studio and select one of the available agents.
          </p>
        </div>
      </>
    );
  }

  const AgentIcon = agent.icon;
  const colorStyles = COLOR_STYLES[agent.color];

  return (
    <>
      <style>{styles}</style>
      <div className="agent-details-page" ref={pageRef}>
        {/* HEADER */}
        <header className="ad-header">
          <div>
            <div className="ad-title-row">
              <div className={`ad-agent-icon ${colorStyles.icon}`}>
                <AgentIcon size={26} />
              </div>

              <div>
                <h1 className="ad-title">{agent.name}</h1>
                <p className="ad-subtitle">{agent.subtitle}</p>
              </div>
            </div>
          </div>

          <button
            onClick={goToInspection}
            className="ad-primary-button"
          >
            Use This Agent
            <ArrowRight size={16} />
          </button>
        </header>

        {/* AGENT OVERVIEW */}
        <section className={`ad-card ad-overview ${colorStyles.border}`}>
          <div className="ad-overview-top">
            <Target size={18} color="#93a4bc" />
            <h2>Agent Overview</h2>

            <span className={`ad-status ${colorStyles.badge}`}>
              Available Agent
            </span>
          </div>

          <p className="ad-description">{agent.description}</p>

          <div className="ad-purpose">
            <p className="ad-purpose-label">Primary Objective</p>
            <p>{agent.purpose}</p>
          </div>
        </section>

        {/* RESPONSIBILITIES */}
        <section className="ad-section">
          <div className="ad-section-title">
            <Layers size={19} />
            <h2>Responsibilities</h2>
          </div>

          <div className="ad-responsibility-grid">
            {agent.responsibilities.map((item, index) => (
              <div key={index} className="ad-responsibility">
                <span
                  className={`ad-responsibility-dot ${colorStyles.bullet}`}
                />
                <p>{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* INPUTS AND OUTPUTS */}
        <div className="ad-io-grid">
          <InfoSection
            title="Required Inputs"
            icon={Database}
            items={agent.inputs}
            colorStyles={colorStyles}
          />

          <InfoSection
            title="Generated Outputs"
            icon={FileText}
            items={agent.outputs}
            colorStyles={colorStyles}
          />
        </div>

        {/* AGENT WORKFLOW */}
        <section className="ad-card ad-workflow-card">
          <div className="ad-section-heading ad-workflow-heading">
            <div className={`ad-section-icon ${colorStyles.icon}`}>
              <Workflow size={18} />
            </div>

            <div>
              <h2>Execution Workflow</h2>
              <p>How the {agent.name} processes information and produces results</p>
            </div>

            <span className="ad-workflow-count">
              {agent.workflow.length} stages
            </span>
          </div>

          <div className="ad-workflow-timeline">
            {agent.workflow.map((step, index) => (
              <div className="ad-timeline-step" key={index}>
                <div className="ad-timeline-marker">
                  <span className={`ad-timeline-number ${colorStyles.badge}`}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {index !== agent.workflow.length - 1 && (
                    <span className="ad-timeline-connector" />
                  )}
                </div>

                <div className="ad-timeline-content">
                  <span className="ad-timeline-label">
                    {index === 0
                      ? "INPUT"
                      : index === agent.workflow.length - 1
                      ? "FINAL STAGE"
                      : "PROCESSING"}
                  </span>

                  <h3>{typeof step === "string" ? step : step.title}</h3>

                  {typeof step === "object" && step.description && (
                    <p>{step.description}</p>
                  )}
                </div>

                {index === agent.workflow.length - 1 && (
                  <span className="ad-timeline-complete">
                    <CheckCircle2 size={16} />
                    Output
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* BOTTOM ACTION */}
        <section className="ad-bottom-action">
          <div>
            <h3>Ready to use {agent.name}?</h3>
            <p>
              Start a new inspection and include this agent in your execution.
            </p>
          </div>

          <button
            onClick={goToInspection}
            className="ad-primary-button"
          >
            Start Inspection
            <ArrowRight size={16} />
          </button>
        </section>

      </div>
    </>
  );
}
