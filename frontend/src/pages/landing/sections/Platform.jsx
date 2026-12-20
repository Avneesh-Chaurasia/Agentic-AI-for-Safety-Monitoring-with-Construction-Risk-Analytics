import { ScanSearch, ChartNoAxesCombined, Bot, ClipboardCheck, Video, ShieldAlert } from "lucide-react";

const features = [
  { icon: ScanSearch, number: "01", title: "AI-powered safety checks", text: "Analyze site images to help identify PPE issues and visible hazards for human review.", tag: "DETECTION", color: "orange" },
  { icon: ShieldAlert, number: "02", title: "Prioritized site risks", text: "Bring findings together with severity and risk scores so teams know what needs attention first.", tag: "RISK INTELLIGENCE", color: "red" },
  { icon: ChartNoAxesCombined, number: "03", title: "Safety analytics", text: "Explore inspection history, recurring patterns, and risk trends across monitored sites.", tag: "ANALYTICS", color: "blue" },
  { icon: Bot, number: "04", title: "Agent-assisted workflows", text: "Create a foundation for AI agents that summarize findings and recommend next steps.", tag: "AI AGENTS", color: "purple" },
  { icon: Video, number: "05", title: "Site monitoring workspace", text: "Organize site observations and prepare for camera or video workflows as integrations become available.", tag: "MONITORING", color: "green" },
  { icon: ClipboardCheck, number: "06", title: "Inspection & compliance", text: "Keep inspection records, corrective actions, and safety checklist progress in one place.", tag: "OPERATIONS", color: "yellow" },
];

export default function Platform() {
  return (
    <section className="section platform-section" id="platform">
      <div className="container">
        <div className="section-heading centered">
          <span className="section-eyebrow">ONE CONNECTED WORKSPACE</span>
          <h2>From site observations to<br /><span>safer decisions.</span></h2>
          <p>Bring safety checks, risk intelligence, and follow-up workflows into a single view of site safety.</p>
        </div>
        <div className="feature-grid">
          {features.map(({ icon: Icon, number, title, text, tag, color }) => (
            <article className="feature-card" key={number}>
              <div className="feature-card-top"><span className={`feature-icon ${color}`}><Icon size={21} /></span><span className="feature-number">{number}</span></div>
              <h3>{title}</h3><p>{text}</p>
              <span className="feature-tag">{tag}</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
