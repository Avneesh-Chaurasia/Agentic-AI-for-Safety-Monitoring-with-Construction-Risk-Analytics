import { Link, Outlet } from "react-router-dom";
import {
  ShieldCheck,
  Activity,
  ScanEye,
} from "lucide-react";
import "../styles/auth.css";

export default function AuthLayout() {
  return (
    <main className="auth-layout">
      {/* LEFT BRANDING PANEL */}
      <section className="auth-brand-panel">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-icon">
            <ShieldCheck size={25} />
          </span>

          <span className="auth-brand-copy">
            <span className="auth-brand-name">
              ConstructSafe <strong>AI</strong>
            </span>

            <span className="auth-brand-tagline">
              INTELLIGENT SAFETY PLATFORM
            </span>
          </span>
        </Link>

        <div className="auth-brand-content">
          <span className="auth-eyebrow">
            <span className="auth-eyebrow-dot" />
            INTELLIGENT CONSTRUCTION SAFETY
          </span>

          <h1>
            Build safer.
            <br />
            Work <span>smarter.</span>
          </h1>

          <p>
            Bring site inspections, hazard detection, and intelligent
            safety monitoring together in one powerful workspace.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ScanEye size={19} />
              </span>
              <div>
                <strong>AI-powered site inspections</strong>
                <span>Identify safety issues with intelligent detection.</span>
              </div>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Activity size={19} />
              </span>
              <div>
                <strong>Real-time risk intelligence</strong>
                <span>Understand hazards and make informed decisions.</span>
              </div>
            </div>

            <div className="auth-feature">
              <span className="auth-feature-icon">
                <ShieldCheck size={19} />
              </span>
              <div>
                <strong>Centralized safety management</strong>
                <span>Manage inspections, incidents and compliance.</span>
              </div>
            </div>
          </div>

          {/* Decorative dashboard preview
          <div className="auth-preview">
            <div className="auth-preview-header">
              <div>
                <span className="auth-preview-label">SITE MONITORING</span>
                <strong>Safety overview</strong>
              </div>

              <span className="auth-preview-status">
                <span />
                SYSTEM ACTIVE
              </span>
            </div>

            <div className="auth-preview-stats">
              <div>
                <span className="auth-preview-stat-icon">
                  <HardHat size={17} />
                </span>
                <strong>Site Safety</strong>
                <small>AI monitored</small>
              </div>

              <div>
                <span className="auth-preview-stat-icon">
                  <Activity size={17} />
                </span>
                <strong>Risk Analytics</strong>
                <small>Continuous insights</small>
              </div>
            </div>

            <div className="auth-preview-footer">
              <CheckCircle2 size={15} />
              Intelligent monitoring for safer construction sites
              <ArrowUpRight size={15} />
            </div>
          </div> */}
        </div>

        <p className="auth-brand-footer">
          © {new Date().getFullYear()} ConstructSafe AI
          <span>Built for safer construction.</span>
        </p>
      </section>

      {/* RIGHT AUTHENTICATION PANEL */}
      <section className="auth-form-panel">
        <Link to="/" className="auth-mobile-brand">
          <span className="auth-brand-icon">
            <ShieldCheck size={23} />
          </span>
          <span>
            ConstructSafe <strong>AI</strong>
          </span>
        </Link>

        <div className="auth-form-container">
          <Outlet />
        </div>

        <p className="auth-legal">
          By continuing, you agree to your organization's applicable
          terms and privacy policies.
        </p>
      </section>
    </main>
  );
}
