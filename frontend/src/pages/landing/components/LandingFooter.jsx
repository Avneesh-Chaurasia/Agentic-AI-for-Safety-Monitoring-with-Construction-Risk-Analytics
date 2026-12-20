import { ShieldCheck, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function LandingFooter() {
  return (
    <footer className="landing-footer">
      <div className="container footer-main">
        <div className="footer-brand-block">
          <a className="brand" href="#overview">
            <span className="brand-mark"><ShieldCheck size={23} /></span>
            <span className="brand-copy">
              <strong>ConstructSafe<span> AI</span></strong>
              <small>CONSTRUCTION INTELLIGENCE</small>
            </span>
          </a>
          <p>Helping construction teams see risk sooner, make informed decisions, and build safer sites.</p>
        </div>
        <div className="footer-links">
          <div><strong>Platform</strong><a href="#platform">Capabilities</a><a href="#how-it-works">How it works</a><a href="#analytics">Analytics</a></div>
          <div><strong>Get started</strong><Link to="/signin">Sign in</Link><Link to="/signup">Create account <ArrowUpRight size={13} /></Link></div>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} ConstructSafe AI</span>
        <span>Built for safer construction sites.</span>
      </div>
    </footer>
  );
}
