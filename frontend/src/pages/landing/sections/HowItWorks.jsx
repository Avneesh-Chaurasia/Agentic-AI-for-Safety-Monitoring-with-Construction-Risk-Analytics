import {
  Camera,
  BrainCircuit,
  ChartNoAxesCombined,
  ClipboardCheck,
  ArrowDown,
  ArrowRight,
} from "lucide-react";

const steps = [
  {
    icon: Camera,
    number: "01",
    title: "Capture site information",
    text: "Start with inspection images and available site observations.",
  },
  {
    icon: BrainCircuit,
    number: "02",
    title: "Detect and interpret",
    text: "AI models identify possible PPE violations and visible hazards.",
  },
  {
    icon: ChartNoAxesCombined,
    number: "03",
    title: "Understand the risk",
    text: "Combine findings into risk levels and reviewable safety insights.",
  },
  {
    icon: ClipboardCheck,
    number: "04",
    title: "Take informed action",
    text: "Review recommendations, record follow-ups, and track inspection outcomes.",
  },
];

export default function HowItWorks() {
  return (
    <section className="section workflow-section" id="how-it-works">
      <div className="container workflow-layout">
        <div className="workflow-intro">
          <span className="section-eyebrow">HOW IT WORKS</span>

          <h2>
            A clearer path from
            <br />
            <span>observation to action.</span>
          </h2>

          <p>
            ConstructSafe AI is designed to help teams turn scattered safety
            signals into a consistent review process.
          </p>

          <a className="text-link" href="#analytics">
            Explore safety intelligence <ArrowRight size={16} />
          </a>

          <div className="workflow-note">
            <span>
              <ClipboardCheck size={20} />
            </span>
            <p>
              <b>Human-led safety decisions</b>
              <br />
              AI findings are decision support. Teams should verify results
              and follow site safety procedures.
            </p>
          </div>
        </div>

        <div className="workflow-steps">
          {steps.map(({ icon: Icon, number, title, text }, index) => (
            <div className="workflow-step" key={number}>
              <div className="workflow-step-icon">
                <Icon size={22} />
              </div>

              <div className="workflow-step-content">
                <span>STEP {number}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>

              {index < steps.length - 1 && (
                <div className="workflow-connector">
                  <ArrowDown size={15} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}