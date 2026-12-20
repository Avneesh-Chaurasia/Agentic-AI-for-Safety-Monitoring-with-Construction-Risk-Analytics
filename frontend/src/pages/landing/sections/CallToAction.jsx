import { ArrowRight, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

export default function CallToAction() {
  return (
    <section className="cta-section">
      <div className="container">
        <div className="cta-card">
          <div className="cta-decoration cta-decoration-one" /><div className="cta-decoration cta-decoration-two" />
          <div className="cta-icon"><ShieldCheck size={26} /></div>
          <span className="section-eyebrow">BUILD WITH SAFETY IN MIND</span>
          <h2>Make every site check<br />a step toward safer work.</h2>
          <p>Explore a more connected approach to construction safety monitoring and risk intelligence.</p>
          <div className="cta-actions"><Link className="button button-light button-large" to="/signup">Create your account <ArrowRight size={17} /></Link><Link className="cta-secondary-link" to="/signin">Already have an account? Sign in</Link></div>
        </div>
      </div>
    </section>
  );
}
