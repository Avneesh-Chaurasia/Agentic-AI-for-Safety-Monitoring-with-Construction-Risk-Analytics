import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X, ShieldCheck, ArrowUpRight } from "lucide-react";

const links = [
  { label: "Overview", href: "#overview" },
  { label: "Platform", href: "#platform" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Analytics", href: "#analytics" },
];

export default function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="landing-nav-wrap">
      <nav className="landing-nav container" aria-label="Main navigation">
        <a className="brand" href="#overview" aria-label="ConstructSafe AI home">
          <span className="brand-mark"><ShieldCheck size={23} strokeWidth={2.2} /></span>
          <span className="brand-copy">
            <strong>ConstructSafe<span> AI</span></strong>
            <small>CONSTRUCTION INTELLIGENCE</small>
          </span>
        </a>

        <div className={`nav-links ${menuOpen ? "is-open" : ""}`}>
          {links.map((link) => (
            <a key={link.label} href={link.href} onClick={() => setMenuOpen(false)}>
              {link.label}
            </a>
          ))}
          <div className="mobile-nav-actions">
            <Link className="button button-ghost" to="/signin">Sign in</Link>
            <Link className="button button-primary" to="/signup">Create account <ArrowUpRight size={16} /></Link>
          </div>
        </div>

        <div className="nav-actions">
          <Link className="nav-signin" to="/signin">Sign in</Link>
          <Link className="button button-primary nav-cta" to="/signup">Get started <ArrowUpRight size={16} /></Link>
        </div>

        <button className="mobile-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"}>
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </nav>
    </header>
  );
}
