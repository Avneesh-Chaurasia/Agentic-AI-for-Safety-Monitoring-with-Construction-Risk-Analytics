import { ArrowUpRight, TrendingDown, ShieldCheck, AlertTriangle, Activity } from "lucide-react";
import { Link } from "react-router-dom";

const bars = [45, 62, 52, 74, 57, 42, 49, 34, 46, 27, 35, 21];

export default function AnalyticsPreview() {
  return (
    <section className="section analytics-section" id="analytics">
      <div className="container analytics-layout">
        <div className="analytics-copy">
          <span className="section-eyebrow">SAFETY, MADE VISIBLE</span>
          <h2>Know where to look.<br /><span>Know what to do next.</span></h2>
          <p>Bring key safety signals together so your team can review site conditions, spot recurring issues, and follow up with context.</p>
          <ul className="analytics-benefits">
            <li><span><ShieldCheck size={17} /></span><div><b>One view of site safety</b><small>Bring inspections, risk levels, and open findings together.</small></div></li>
            <li><span><Activity size={17} /></span><div><b>Trends over time</b><small>Review changes in reported hazards and inspection outcomes.</small></div></li>
            <li><span><AlertTriangle size={17} /></span><div><b>Priorities that stand out</b><small>Keep critical findings visible for timely human review.</small></div></li>
          </ul>
          <Link className="button button-primary" to="/signup">Get started <ArrowUpRight size={16} /></Link>
        </div>
        <div className="analytics-panel">
          <div className="analytics-panel-header"><div><span className="panel-overline">CONSTRUCTION SAFETY</span><h3>Risk intelligence</h3></div><span className="demo-pill">SAMPLE DATA</span></div>
          <div className="analytics-stat-row">
            <div className="analytics-stat"><span>Site risk index</span><strong>64<span>/100</span></strong><small className="stat-neutral">Illustrative score</small></div>
            <div className="analytics-stat"><span>Risk trend</span><strong className="trend-value"><TrendingDown size={18} /> -12%</strong><small className="stat-positive">Sample weekly change</small></div>
          </div>
          <div className="bars-card">
            <div className="bars-heading"><b>Reported risk signals</b><span>12 periods</span></div>
            <div className="bar-chart" aria-label="Illustrative bar chart of risk signals">
              {bars.map((height, i) => <div className="bar-column" key={i}><span style={{ height: `${height}%` }} className={i > 8 ? "bar-highlight" : ""} /></div>)}
            </div>
            <div className="bar-axis"><span>EARLIER</span><span>MORE RECENT</span></div>
          </div>
          <div className="analytics-insight"><span><Activity size={17} /></span><div><b>Insight preview</b><p>Use inspection history to investigate recurring hazards and validate whether corrective actions are helping.</p></div></div>
          <p className="sample-disclaimer">Illustrative interface with sample values — not live site data.</p>
        </div>
      </div>
    </section>
  );
}
