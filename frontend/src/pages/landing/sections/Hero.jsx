import {
  ArrowRight,
  Play,
  ShieldCheck,
  ScanSearch,
  Activity,
  CheckCircle2,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function Hero() {
  return (
    <section className="hero-section" id="overview">
      <div className="hero-grid-glow" />

      <div className="container hero-layout">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            AI-POWERED CONSTRUCTION SAFETY
          </div>

          <h1>
            See the risk.
            <br />
            <span>Prevent the incident.</span>
          </h1>

          <p className="hero-description">
            Turn site images and safety data into clear, actionable
            intelligence. Help your team identify hazards earlier and make
            every inspection count.
          </p>

          <div className="hero-actions">
            <Link
              className="button button-primary button-large"
              to="/signup"
            >
              Explore the platform <ArrowRight size={18} />
            </Link>

            <a
              className="button button-outline button-large"
              href="#how-it-works"
            >
              <Play size={16} /> See how it works
            </a>
          </div>

          <div className="hero-proof">
            <div className="proof-icon">
              <ShieldCheck size={19} />
            </div>
            <div>
              <strong>Safety intelligence in one workspace</strong>
              <span>
                Detection · Risk analysis · Recommended actions
              </span>
            </div>
          </div>
        </div>

        <div
          className="hero-visual"
          aria-label="Illustrative safety analytics dashboard preview"
        >
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />

          <div className="dashboard-preview">
            <div className="preview-topbar">
              <div className="preview-brand">
                <span>
                  <ShieldCheck size={15} />
                </span>
                <b>Site intelligence</b>
              </div>
              <span className="live-indicator">
                <i /> DEMO VIEW
              </span>
            </div>

            <div className="preview-heading">
              <div>
                <span className="preview-kicker">SITE OVERVIEW</span>
                <h3>Safety performance</h3>
                <p>Project Apex · Site A</p>
              </div>
              <span className="preview-period">Last 7 days⌄</span>
            </div>

            <div className="preview-metrics">
              <div>
                <span>Active sites</span>
                <strong>06</strong>
                <small className="metric-up">
                  <Activity size={12} /> Monitoring
                </small>
              </div>
              <div>
                <span>Open hazards</span>
                <strong>08</strong>
                <small className="metric-warn">Needs review</small>
              </div>
              <div>
                <span>Compliance</span>
                <strong>94.2%</strong>
                <small className="metric-up">
                  <CheckCircle2 size={12} /> Site average
                </small>
              </div>
            </div>

            <div className="preview-chart-card">
              <div className="preview-chart-title">
                <div>
                  <b>Risk trend</b>
                  <span>Illustrative weekly overview</span>
                </div>
                <span className="chart-legend">
                  <i /> Risk index
                </span>
              </div>

              <div className="chart-area">
                <div className="chart-y-labels">
                  <span>100</span>
                  <span>75</span>
                  <span>50</span>
                  <span>25</span>
                  <span>0</span>
                </div>

                <svg
                  viewBox="0 0 460 130"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Illustrative risk trend chart"
                >
                  <defs>
                    <linearGradient
                      id="riskFill"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#f97316"
                        stopOpacity=".23"
                      />
                      <stop
                        offset="100%"
                        stopColor="#f97316"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {[15, 40, 65, 90, 115].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      y1={y}
                      x2="460"
                      y2={y}
                      stroke="#273448"
                      strokeDasharray="4 5"
                    />
                  ))}

                  <path
                    d="M0 43 C30 47 40 69 75 61 S125 30 160 48 S205 88 240 69 S285 44 315 61 S365 90 390 65 S430 52 460 35 L460 125 L0 125Z"
                    fill="url(#riskFill)"
                  />

                  <path
                    d="M0 43 C30 47 40 69 75 61 S125 30 160 48 S205 88 240 69 S285 44 315 61 S365 90 390 65 S430 52 460 35"
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                  <circle
                    cx="390"
                    cy="65"
                    r="4"
                    fill="#fb923c"
                    stroke="#111827"
                    strokeWidth="3"
                  />
                </svg>
              </div>

              <div className="chart-x-labels">
                <span>MON</span>
                <span>TUE</span>
                <span>WED</span>
                <span>THU</span>
                <span>FRI</span>
                <span>SAT</span>
                <span>SUN</span>
              </div>
            </div>

            <div className="preview-bottom">
              <div className="preview-scan-icon">
                <ScanSearch size={19} />
              </div>
              <div className="preview-bottom-copy">
                <b>AI inspection summary</b>
                <span>
                  Review detected findings and suggested actions
                </span>
              </div>
              <span className="preview-arrow">
                <ArrowRight size={16} />
              </span>
            </div>
          </div>

          <div className="floating-note note-top">
            <span className="note-icon note-green">
              <ShieldCheck size={17} />
            </span>
            <div>
              <b>Safety signals</b>
              <small>Unified site insights</small>
            </div>
            <CheckCircle2 className="note-check" size={16} />
          </div>

          <div className="floating-note note-bottom">
            <span className="note-icon note-orange">
              <ScanSearch size={17} />
            </span>
            <div>
              <b>Hazard detection</b>
              <small>AI-assisted inspection</small>
            </div>
          </div>
        </div>
      </div>

      <div className="container hero-bottom-line">
        <span>BUILT FOR SAFETY-FOCUSED CONSTRUCTION TEAMS</span>
        <div>
          <span>
            <ShieldCheck size={15} /> PPE monitoring
          </span>
          <span>
            <Activity size={15} /> Risk analytics
          </span>
          <span>
            <CheckCircle2 size={15} /> Actionable insights
          </span>
        </div>
      </div>
    </section>
  );
}