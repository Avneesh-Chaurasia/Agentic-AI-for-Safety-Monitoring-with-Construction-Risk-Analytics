import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  Eye,
  Filter,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
// import "../../styles/dashboard.css";

const API_BASE_URL = (
  import.meta.env.VITE_AUTH_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const emptyIncident = {
  title: "",
  site: "",
  category: "PPE Violation",
  severity: "Medium",
  description: "",
  reportedBy: "Site Safety Team",
};

const severityClass = {
  Critical: "critical",
  High: "high",
  Medium: "medium",
  Low: "low",
};

const incidentStatusClass = {
  Open: "open",
  Investigating: "investigating",
  Resolved: "resolved",
};

// const emptyIncident = {
//   title: "",
//   site: "",
//   category: "PPE Violation",
//   severity: "Medium",
//   description: "",
//   reportedBy: "Site Safety Team",
// };

export default function Incidents() {
  const [incidents, setIncidents] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [severityFilter, setSeverityFilter] = useState("All");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [newIncident, setNewIncident] = useState(emptyIncident);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchIncidents() {
      try {
        setLoading(true);
        setError("");

        const token =
          localStorage.getItem("constructsafe_access_token") ||
          sessionStorage.getItem("constructsafe_access_token");

        const response = await fetch(`${API_BASE_URL}/api/incidents/`, {
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.detail || "Failed to load incidents.");
        }

        if (isMounted) {
          setIncidents(data.incidents || []);
        }
      } catch (err) {
        console.error("Incidents API error:", err);

        if (isMounted) {
          setError(err.message || "Unable to connect to backend.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchIncidents();

    return () => {
      isMounted = false;
    };
  }, []);

  const openCount = incidents.filter((incident) => incident.status === "Open").length;
  const investigatingCount = incidents.filter((incident) => incident.status === "Investigating").length;
  const resolvedCount = incidents.filter((incident) => incident.status === "Resolved").length;
  const criticalCount = incidents.filter(
    (incident) => incident.severity === "Critical" && incident.status !== "Resolved"
  ).length;

  const filteredIncidents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return incidents.filter((incident) => {
      const matchesSearch = [
        incident.id,
        incident.title,
        incident.site,
        incident.category,
        incident.reportedBy,
        incident.description,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
      const matchesStatus = statusFilter === "All" || incident.status === statusFilter;
      const matchesSeverity = severityFilter === "All" || incident.severity === severityFilter;
      return matchesSearch && matchesStatus && matchesSeverity;
    });
  }, [incidents, search, statusFilter, severityFilter]);

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setSeverityFilter("All");
  }

  async function handleCreateIncident(event) {
    event.preventDefault();
    setFormError("");

    if (!newIncident.title.trim() || !newIncident.site.trim()) {
      setFormError("Enter an incident title and site name.");
      return;
    }

    try {
      setSaving(true);

      const token =
        localStorage.getItem("constructsafe_access_token") ||
        sessionStorage.getItem("constructsafe_access_token");

      const response = await fetch(`${API_BASE_URL}/api/incidents/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: newIncident.title.trim(),
          site: newIncident.site.trim(),
          category: newIncident.category,
          severity: newIncident.severity,
          description: newIncident.description.trim(),
          reported_by: newIncident.reportedBy.trim() || "Site Safety Team",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.detail || "Failed to create incident.");
      }

      const refreshResponse = await fetch(`${API_BASE_URL}/api/incidents/`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const refreshedData = await refreshResponse.json();

      if (!refreshResponse.ok) {
        throw new Error("Incident saved, but refreshing the incident list failed.");
      }

      setIncidents(refreshedData.incidents || []);
      setNewIncident(emptyIncident);
      setShowForm(false);
      setNotice(`${data.id} was saved successfully.`);
    } catch (err) {
      console.error("Create incident error:", err);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateIncidentStatus(id, status) {
    try {
      const databaseId = selectedIncident?.database_id;

      if (!databaseId) {
        throw new Error("Incident database ID is missing.");
      }

      const token =
        localStorage.getItem("constructsafe_access_token") ||
        sessionStorage.getItem("constructsafe_access_token");

      const response = await fetch(
        `${API_BASE_URL}/api/incidents/${databaseId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.detail || "Failed to update incident status.");
      }

      setIncidents((current) =>
        current.map((incident) =>
          incident.id === id ? { ...incident, status } : incident
        )
      );

      setSelectedIncident((current) =>
        current?.id === id ? { ...current, status } : current
      );

      setNotice(`${id} status saved as ${status}.`);
    } catch (err) {
      console.error("Update incident error:", err);
      setNotice(`Error: ${err.message}`);
    }
  }

  function exportIncidents() {
    const headers = [
      "Incident ID",
      "Title",
      "Site",
      "Category",
      "Severity",
      "Status",
      "Date",
      "Reported By",
      "Description",
    ];
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = filteredIncidents.map((incident) => [
      incident.id,
      incident.title,
      incident.site,
      incident.category,
      incident.severity,
      incident.status,
      incident.date,
      incident.reportedBy,
      incident.description,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "constructsafe-incidents.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Filtered incident records exported to CSV.");
  }

  return (
    <div className="inc-page">
      <style>{`
        .inc-page {
          --inc-bg: #0b111d;
          --inc-card: #111b2a;
          --inc-border: #263449;
          --inc-text: #edf3fb;
          --inc-muted: #8fa2bc;
          --inc-orange: #f97316;
          width: 100%; min-width: 0; display: flex; flex-direction: column;
          gap: 22px; color: var(--inc-text); font-family: "DM Sans", sans-serif;
        }
        .inc-page, .inc-page * { box-sizing: border-box; }
        .inc-page button, .inc-page input, .inc-page select, .inc-page textarea { font: inherit; }
        .inc-page button { cursor: pointer; }
        .inc-page h1, .inc-page h2, .inc-page h3, .inc-page p { margin-top: 0; }
        .inc-page .inc-header { display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:18px; }
        .inc-page .inc-eyebrow { display:flex; align-items:center; gap:8px; margin-bottom:9px; color:#fb923c; font-size:11px; font-weight:800; letter-spacing:.7px; }
        .inc-page .inc-heading { margin:0; color:#f5f8fc; font-family:"Manrope",sans-serif; font-size:clamp(27px,3vw,35px); line-height:1.2; font-weight:800; letter-spacing:-1px; }
        .inc-page .inc-subtitle { margin:9px 0 0; max-width:740px; color:var(--inc-muted); font-size:12px; line-height:1.8; }
        .inc-page .inc-actions { display:flex; gap:10px; flex-wrap:wrap; }
        .inc-page .inc-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:40px; padding:10px 14px; border-radius:9px; border:1px solid var(--inc-border); text-decoration:none; font-size:11px; font-weight:750; transition:.18s ease; }
        .inc-page .inc-btn-primary { color:#fff; background:var(--inc-orange); border-color:var(--inc-orange); }
        .inc-page .inc-btn-primary:hover { background:#ea690d; transform:translateY(-1px); }
        .inc-page .inc-btn-secondary { color:#dce6f4; background:#172235; }
        .inc-page .inc-btn-secondary:hover { border-color:rgba(249,115,22,.55); background:#202e43; }
        .inc-page .inc-notice { display:flex; align-items:center; gap:10px; padding:12px 14px; color:#6ee7b7; background:rgba(16,185,129,.08); border:1px solid rgba(52,211,153,.22); border-radius:10px; font-size:12px; }
        .inc-page .inc-notice span { flex:1; }
        .inc-page .inc-notice button { display:grid; place-items:center; padding:4px; color:inherit; background:transparent; border:0; }
        .inc-page .inc-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
        .inc-page .inc-stat { min-width:0; padding:19px; border:1px solid var(--inc-border); border-radius:13px; background:linear-gradient(145deg,#121d2d,#101827); transition:transform .2s,border-color .2s; }
        .inc-page .inc-stat:hover { transform:translateY(-2px); border-color:rgba(249,115,22,.38); }
        .inc-page .inc-stat-top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
        .inc-page .inc-stat-label { color:var(--inc-muted); font-size:11px; line-height:1.6; }
        .inc-page .inc-stat-icon { display:grid; place-items:center; flex:0 0 37px; width:37px; height:37px; color:#fb923c; background:rgba(249,115,22,.1); border:1px solid rgba(249,115,22,.18); border-radius:10px; }
        .inc-page .inc-stat:nth-child(2) .inc-stat-icon { color:#fb7185; background:rgba(244,63,94,.09); border-color:rgba(244,63,94,.18); }
        .inc-page .inc-stat:nth-child(3) .inc-stat-icon { color:#fbbf24; background:rgba(245,158,11,.09); border-color:rgba(245,158,11,.18); }
        .inc-page .inc-stat:nth-child(4) .inc-stat-icon { color:#34d399; background:rgba(52,211,153,.09); border-color:rgba(52,211,153,.18); }
        .inc-page .inc-stat-value { margin-top:13px; color:#f4f7fc; font-family:"Manrope",sans-serif; font-size:30px; font-weight:800; letter-spacing:-1px; line-height:1.2; }
        .inc-page .inc-stat-foot { display:flex; align-items:center; gap:6px; margin-top:9px; color:var(--inc-muted); font-size:10px; line-height:1.5; }
        .inc-page .inc-stat-foot.good { color:#34d399; }
        .inc-page .inc-stat-foot.warning { color:#fb7185; }
        .inc-page .inc-alert { display:flex; align-items:flex-start; gap:12px; padding:15px 17px; border:1px solid rgba(244,63,94,.28); border-radius:12px; color:#fecdd3; background:rgba(244,63,94,.07); }
        .inc-page .inc-alert-icon { display:grid; place-items:center; flex:0 0 36px; width:36px; height:36px; color:#fb7185; background:rgba(244,63,94,.12); border-radius:10px; }
        .inc-page .inc-alert strong { display:block; margin:2px 0 5px; color:#fda4af; font-size:12px; }
        .inc-page .inc-alert p { margin:0; color:#c3a6b1; font-size:11px; line-height:1.7; }
        .inc-page .inc-panel { min-width:0; padding:22px; border:1px solid var(--inc-border); border-radius:14px; background:linear-gradient(145deg,#111b2a,#0f1725); }
        .inc-page .inc-panel-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; margin-bottom:18px; }
        .inc-page .inc-panel-heading h2 { margin:0; color:#edf3fb; font-family:"Manrope",sans-serif; font-size:15px; font-weight:800; }
        .inc-page .inc-panel-heading p { margin:6px 0 0; color:var(--inc-muted); font-size:11px; line-height:1.7; }
        .inc-page .inc-count { display:inline-flex; align-items:center; gap:6px; padding:7px 10px; color:#fbad70; background:rgba(249,115,22,.09); border:1px solid rgba(249,115,22,.18); border-radius:8px; font-size:10px; font-weight:750; white-space:nowrap; }
        .inc-page .inc-form { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:15px; }
        .inc-page .inc-field { display:flex; flex-direction:column; gap:8px; min-width:0; color:#c6d1df; font-size:11px; font-weight:700; }
        .inc-page .inc-field.full { grid-column:1 / -1; }
        .inc-page .inc-input, .inc-page .inc-select, .inc-page .inc-textarea { width:100%; min-width:0; color:#e8eef7; background:#0b1320; border:1px solid #29364a; border-radius:9px; outline:none; font-size:11px; }
        .inc-page .inc-input, .inc-page .inc-select { height:43px; padding:0 12px; }
        .inc-page .inc-textarea { padding:12px; resize:vertical; line-height:1.7; }
        .inc-page .inc-input::placeholder, .inc-page .inc-textarea::placeholder { color:#718198; }
        .inc-page .inc-input:focus, .inc-page .inc-select:focus, .inc-page .inc-textarea:focus { border-color:rgba(249,115,22,.7); box-shadow:0 0 0 3px rgba(249,115,22,.07); }
        .inc-page .inc-select option { color:#e8eef7; background:#111a29; }
        .inc-page .inc-form-error { grid-column:1 / -1; margin:0; color:#fda4af; font-size:11px; }
        .inc-page .inc-form-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:10px; grid-column:1 / -1; padding-top:2px; }
        .inc-page .inc-filters { display:grid; grid-template-columns:minmax(200px,1fr) 175px 175px auto; gap:10px; margin-bottom:18px; }
        .inc-page .inc-search { display:flex; align-items:center; gap:9px; min-width:0; padding:0 12px; color:#8191a7; background:#0b1320; border:1px solid #29364a; border-radius:9px; }
        .inc-page .inc-search:focus-within { border-color:rgba(249,115,22,.7); box-shadow:0 0 0 3px rgba(249,115,22,.07); }
        .inc-page .inc-search input { width:100%; min-width:0; height:42px; padding:0; color:#e8eef7; background:transparent; border:0; outline:none; font-size:11px; }
        .inc-page .inc-search input::placeholder { color:#718198; }
        .inc-page .inc-filter-select { width:100%; min-width:0; height:43px; padding:0 12px; color:#d5dfed; background:#0b1320; border:1px solid #29364a; border-radius:9px; outline:none; font-size:11px; }
        .inc-page .inc-filter-select:focus { border-color:rgba(249,115,22,.65); }
        .inc-page .inc-filter-select option { color:#e8eef7; background:#111a29; }
        .inc-page .inc-reset { display:grid; place-items:center; width:43px; height:43px; color:#dce6f4; background:#172235; border:1px solid var(--inc-border); border-radius:9px; }
        .inc-page .inc-reset:hover { color:#fbad70; border-color:rgba(249,115,22,.5); }
        .inc-page .inc-table-wrap { width:100%; overflow-x:auto; border:1px solid var(--inc-border); border-radius:10px; }
        .inc-page .inc-table { width:100%; min-width:850px; border-collapse:collapse; text-align:left; }
        .inc-page .inc-table thead { background:#111b2a; }
        .inc-page .inc-table th { padding:13px 14px; color:#8fa2bc; border-bottom:1px solid var(--inc-border); font-size:9px; font-weight:800; letter-spacing:.55px; text-transform:uppercase; white-space:nowrap; }
        .inc-page .inc-table td { padding:15px 14px; color:#dce5f2; border-bottom:1px solid rgba(143,162,188,.12); font-size:11px; vertical-align:middle; }
        .inc-page .inc-table tbody tr { background:#0c1421; transition:background .15s; }
        .inc-page .inc-table tbody tr:hover { background:#121e2e; }
        .inc-page .inc-table tbody tr:last-child td { border-bottom:0; }
        .inc-page .inc-incident-title { display:block; margin-bottom:5px; color:#eef4fc; font-size:11px; font-weight:800; }
        .inc-page .inc-meta { display:block; color:var(--inc-muted); font-size:10px; line-height:1.6; }
        .inc-page .inc-site, .inc-page .inc-date { display:inline-flex; align-items:center; gap:7px; line-height:1.6; }
        .inc-page .inc-site svg, .inc-page .inc-date svg { flex:0 0 auto; color:#8fa2bc; }
        .inc-page .inc-badge { display:inline-flex; align-items:center; gap:6px; padding:6px 9px; border:1px solid transparent; border-radius:7px; font-size:10px; font-weight:750; white-space:nowrap; }
        .inc-page .inc-badge::before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor; }
        .inc-page .inc-badge.critical, .inc-page .inc-badge.high, .inc-page .inc-badge.open { color:#fb7185; background:rgba(244,63,94,.09); border-color:rgba(244,63,94,.2); }
        .inc-page .inc-badge.medium, .inc-page .inc-badge.investigating { color:#fbbf24; background:rgba(245,158,11,.09); border-color:rgba(245,158,11,.2); }
        .inc-page .inc-badge.low, .inc-page .inc-badge.resolved { color:#34d399; background:rgba(52,211,153,.08); border-color:rgba(52,211,153,.2); }
        .inc-page .inc-view { display:inline-flex; align-items:center; gap:7px; padding:8px 10px; color:#dce6f4; background:#172235; border:1px solid #344257; border-radius:8px; font-size:10px; font-weight:750; white-space:nowrap; }
        .inc-page .inc-view:hover { color:#fbad70; border-color:rgba(249,115,22,.45); }
        .inc-page .inc-empty { padding:38px 20px; color:var(--inc-muted); text-align:center; }
        .inc-page .inc-empty svg { margin-bottom:10px; color:#fb923c; }
        .inc-page .inc-empty strong { display:block; margin-bottom:6px; color:#edf3fb; font-size:13px; }
        .inc-page .inc-empty p { margin:0 0 14px; font-size:11px; }
        .inc-page .inc-table-footer { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:14px; color:var(--inc-muted); font-size:10px; }
        .inc-page .inc-table-footer span:last-child { color:#fbad70; }
        .inc-page .inc-quick-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
        .inc-page .inc-quick-card { display:flex; align-items:flex-start; gap:13px; min-width:0; padding:19px; color:inherit; text-decoration:none; border:1px solid var(--inc-border); border-radius:13px; background:linear-gradient(145deg,#121d2d,#101827); transition:.2s ease; }
        .inc-page .inc-quick-card:hover { transform:translateY(-2px); border-color:rgba(249,115,22,.4); }
        .inc-page .inc-quick-icon { display:grid; place-items:center; flex:0 0 42px; width:42px; height:42px; color:#fb9a50; background:rgba(249,115,22,.1); border-radius:11px; }
        .inc-page .inc-quick-copy { flex:1; min-width:0; }
        .inc-page .inc-quick-copy strong { display:block; margin:1px 0 7px; color:#edf3fb; font-size:13px; }
        .inc-page .inc-quick-copy p { margin:0; color:var(--inc-muted); font-size:10px; line-height:1.7; }
        .inc-page .inc-quick-copy span { display:inline-flex; align-items:center; gap:6px; margin-top:12px; color:#fbad70; font-size:10px; font-weight:750; }
        .inc-page .inc-demo-note { display:flex; align-items:flex-start; gap:8px; margin:-5px 0 0; color:#718198; font-size:10px; line-height:1.7; }
        .inc-page .inc-demo-note svg { flex-shrink:0; color:#fb9a50; margin-top:2px; }
        .inc-page .inc-overlay { position:fixed; inset:0; z-index:1100; display:grid; place-items:center; padding:18px; overflow-y:auto; background:rgba(3,7,14,.78); backdrop-filter:blur(7px); }
        .inc-page .inc-modal { width:min(100%,590px); max-height:88vh; overflow-y:auto; padding:24px; color:var(--inc-text); background:#111a29; border:1px solid #344257; border-radius:16px; box-shadow:0 25px 90px rgba(0,0,0,.45); }
        .inc-page .inc-modal-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; margin-bottom:20px; }
        .inc-page .inc-modal-head h2 { margin:5px 0 7px; color:#f4f7fc; font-family:"Manrope",sans-serif; font-size:19px; line-height:1.4; }
        .inc-page .inc-modal-head p { margin:0; color:var(--inc-muted); font-size:11px; line-height:1.7; }
        .inc-page .inc-modal-id { color:#fbad70; font-size:10px; font-weight:800; letter-spacing:.6px; }
        .inc-page .inc-close { display:grid; place-items:center; flex:0 0 35px; width:35px; height:35px; color:#a8b5c8; background:#192538; border:1px solid #344257; border-radius:9px; }
        .inc-page .inc-close:hover { color:#fff; border-color:rgba(249,115,22,.5); }
        .inc-page .inc-modal-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; margin:18px 0; }
        .inc-page .inc-detail { min-width:0; padding:12px; background:#0b1320; border:1px solid var(--inc-border); border-radius:9px; }
        .inc-page .inc-detail span { display:block; color:#8191a7; font-size:10px; margin-bottom:6px; }
        .inc-page .inc-detail strong { display:block; color:#e8eef7; font-size:11px; line-height:1.6; overflow-wrap:anywhere; }
        .inc-page .inc-description { margin:16px 0; padding:14px; color:#b8c6d8; background:rgba(148,163,184,.05); border:1px solid var(--inc-border); border-radius:10px; font-size:12px; line-height:1.8; }
        .inc-page .inc-modal-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:10px; margin-top:18px; }
        @media (max-width:1100px) { .inc-page .inc-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } .inc-page .inc-filters { grid-template-columns:minmax(0,1fr) 1fr 1fr auto; } }
        @media (max-width:780px) { .inc-page .inc-filters { grid-template-columns:repeat(2,minmax(0,1fr)); } .inc-page .inc-search { grid-column:1 / -1; } .inc-page .inc-quick-grid { grid-template-columns:1fr; } .inc-page .inc-panel { padding:16px; } }
        @media (max-width:520px) { .inc-page { gap:17px; } .inc-page .inc-header { flex-direction:column; } .inc-page .inc-actions { width:100%; } .inc-page .inc-actions .inc-btn { flex:1; } .inc-page .inc-stats { gap:9px; } .inc-page .inc-stat { padding:13px; } .inc-page .inc-stat-value { font-size:25px; } .inc-page .inc-stat-label { font-size:10px; } .inc-page .inc-filters { grid-template-columns:1fr; } .inc-page .inc-search { grid-column:auto; } .inc-page .inc-panel-heading { flex-direction:column; } .inc-page .inc-form { grid-template-columns:1fr; } .inc-page .inc-field.full { grid-column:auto; } .inc-page .inc-modal { padding:18px; } .inc-page .inc-modal-grid { grid-template-columns:1fr; } .inc-page .inc-overlay { padding:10px; } }
        @media (prefers-reduced-motion:reduce) { .inc-page *, .inc-page *::before, .inc-page *::after { transition:none !important; } }
      `}</style>

      <header className="inc-header">
        <div>
          <div className="inc-eyebrow"><ShieldAlert size={15} /> CONSTRUCTION SAFETY INTELLIGENCE</div>
          <h1 className="inc-heading">Incident Management</h1>
          <p className="inc-subtitle">
            Record safety incidents, track investigations, and monitor corrective actions across your construction sites.
          </p>
        </div>
        <div className="inc-actions">
          <button type="button" className="inc-btn inc-btn-secondary" onClick={exportIncidents}>
            <Download size={16} /> Export CSV
          </button>
          <button
            type="button"
            className="inc-btn inc-btn-primary"
            onClick={() => {
              setFormError("");
              setShowForm((current) => !current);
            }}
          >
            {showForm ? <X size={16} /> : <Plus size={17} />}
            {showForm ? "Close Form" : "Report Incident"}
          </button>
        </div>
      </header>

      {loading && (
        <div className="inc-notice">
          <Activity size={17} />
          <span>Loading incidents from backend...</span>
        </div>
      )}

      {error && (
        <div className="inc-alert" role="alert">
          <div className="inc-alert-icon">
            <AlertTriangle size={20} />
          </div>
          <div>
            <strong>Unable to load incidents</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {notice && (
        <div className="inc-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={16} /></button>
        </div>
      )}

      <section className="inc-stats">
        <article className="inc-stat">
          <div className="inc-stat-top"><span className="inc-stat-label">Total incidents</span><span className="inc-stat-icon"><ClipboardList size={19} /></span></div>
          <div className="inc-stat-value">{incidents.length}</div>
          <div className="inc-stat-foot"><Activity size={14} /> Recorded incidents</div>
        </article>
        <article className="inc-stat">
          <div className="inc-stat-top"><span className="inc-stat-label">Open incidents</span><span className="inc-stat-icon"><AlertTriangle size={19} /></span></div>
          <div className="inc-stat-value">{openCount}</div>
          <div className="inc-stat-foot warning"><AlertTriangle size={14} /> Awaiting action</div>
        </article>
        <article className="inc-stat">
          <div className="inc-stat-top"><span className="inc-stat-label">Under investigation</span><span className="inc-stat-icon"><Search size={19} /></span></div>
          <div className="inc-stat-value">{investigatingCount}</div>
          <div className="inc-stat-foot"><Clock3 size={14} /> Being reviewed</div>
        </article>
        <article className="inc-stat">
          <div className="inc-stat-top"><span className="inc-stat-label">Resolved</span><span className="inc-stat-icon"><CheckCircle2 size={19} /></span></div>
          <div className="inc-stat-value">{resolvedCount}</div>
          <div className="inc-stat-foot good"><CheckCircle2 size={14} /> Marked resolved</div>
        </article>
      </section>

      {criticalCount > 0 && (
        <div className="inc-alert" role="alert">
          <div className="inc-alert-icon"><ShieldAlert size={20} /></div>
          <div>
            <strong>{criticalCount} unresolved critical {criticalCount === 1 ? "incident" : "incidents"}</strong>
            <p>Review these incidents promptly and follow your site's emergency and escalation procedures where required.</p>
          </div>
        </div>
      )}

      {showForm && (
        <section className="inc-panel">
          <div className="inc-panel-heading">
            <div><h2>Report a New Incident</h2><p>Enter the details of the observed safety issue.</p></div>
            <span className="inc-count"><Plus size={14} /> New report</span>
          </div>
          <form className="inc-form" onSubmit={handleCreateIncident}>
            <label className="inc-field">
              Incident title *
              <input className="inc-input" value={newIncident.title} onChange={(event) => setNewIncident({ ...newIncident, title: event.target.value })} placeholder="Describe the incident" required />
            </label>
            <label className="inc-field">
              Site / project *
              <input className="inc-input" value={newIncident.site} onChange={(event) => setNewIncident({ ...newIncident, site: event.target.value,})} placeholder="Enter site name" required />
            </label>
            <label className="inc-field">
              Category
              <select className="inc-select" value={newIncident.category} onChange={(event) => setNewIncident({ ...newIncident, category: event.target.value })}>
                <option>PPE Violation</option><option>Fall Hazard</option><option>Equipment</option><option>Site Condition</option><option>Near Miss</option><option>Injury</option><option>Other</option>
              </select>
            </label>
            <label className="inc-field">
              Severity
              <select className="inc-select" value={newIncident.severity} onChange={(event) => setNewIncident({ ...newIncident, severity: event.target.value })}>
                <option>Critical</option><option>High</option><option>Medium</option><option>Low</option>
              </select>
            </label>
            <label className="inc-field">
              Reported by
              <input className="inc-input" value={newIncident.reportedBy} onChange={(event) => setNewIncident({ ...newIncident, reportedBy: event.target.value })} placeholder="Team or supervisor" />
            </label>
            <label className="inc-field full">
              Description
              <textarea className="inc-textarea" value={newIncident.description} onChange={(event) => setNewIncident({ ...newIncident, description: event.target.value })} placeholder="Describe what happened, where it happened, and any immediate action taken." rows={4} />
            </label>
            {formError && <p className="inc-form-error" role="alert">{formError}</p>}
            <div className="inc-form-actions">
              <button type="button" className="inc-btn inc-btn-secondary" onClick={() => { setShowForm(false); setFormError(""); }}>Cancel</button>
              <button
                type="submit"
                className="inc-btn inc-btn-primary"
                disabled={saving}
              >
                <Plus size={16} />
                {saving ? "Saving..." : "Save Incident"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="inc-panel">
        <div className="inc-panel-heading">
          <div><h2>Incident Register</h2><p>Search incidents and update their investigation status.</p></div>
          <span className="inc-count"><Filter size={14} /> {filteredIncidents.length} result(s)</span>
        </div>

        <div className="inc-filters">
          <label className="inc-search">
            <Search size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search incidents, sites, categories..." aria-label="Search incidents" />
          </label>
          <select className="inc-filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter incidents by status">
            <option value="All">All statuses</option><option value="Open">Open</option><option value="Investigating">Investigating</option><option value="Resolved">Resolved</option>
          </select>
          <select className="inc-filter-select" value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)} aria-label="Filter incidents by severity">
            <option value="All">All severities</option><option value="Critical">Critical</option><option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option>
          </select>
          <button type="button" className="inc-reset" onClick={clearFilters} title="Reset filters" aria-label="Reset filters"><Filter size={16} /></button>
        </div>

        <div className="inc-table-wrap">
          <table className="inc-table">
            <thead><tr><th>Incident</th><th>Site</th><th>Severity</th><th>Date reported</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {filteredIncidents.map((incident) => (
                <tr key={incident.id}>
                  <td><span className="inc-incident-title">{incident.title}</span><span className="inc-meta">{incident.id} · {incident.category}</span></td>
                  <td><span className="inc-site"><MapPin size={13} /> {incident.site}</span></td>
                  <td><span className={`inc-badge ${severityClass[incident.severity]}`}>{incident.severity}</span></td>
                  <td><span className="inc-date"><CalendarDays size={13} /> {incident.date}</span></td>
                  <td><span className={`inc-badge ${incidentStatusClass[incident.status]}`}>{incident.status}</span></td>
                  <td><button type="button" className="inc-view" onClick={() => setSelectedIncident(incident)}><Eye size={14} /> View</button></td>
                </tr>
              ))}
              {!loading && !error && filteredIncidents.length === 0 && (
                <tr><td colSpan={6}><div className="inc-empty"><Search size={26} /><strong>No incidents found</strong><p>Try another search term or clear your filters.</p><button type="button" className="inc-btn inc-btn-secondary" onClick={clearFilters}>Clear filters</button></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="inc-table-footer">
          <span>
            Showing {filteredIncidents.length} of {incidents.length} incident records
          </span>

          <span
            style={{
              color: error || loading ? "#f87171" : "#4ade80",
              background: error || loading
                ? "rgba(239,68,68,.12)"
                : "rgba(34,197,94,.12)",
              padding: "6px 10px",
              borderRadius: "20px",
              border: `1px solid ${
                error || loading
                  ? "rgba(239,68,68,.25)"
                  : "rgba(34,197,94,.25)"
              }`,
            }}
          >
            {loading ? "Connecting..." : error ? "Backend Offline" : "Live Backend"}
          </span>
        </div>
      </section>

      <section className="inc-quick-grid">
        <Link to="/dashboard/safety-check" className="inc-quick-card">
          <div className="inc-quick-icon"><ClipboardList size={22} /></div>
          <div className="inc-quick-copy"><strong>Run a Safety Inspection</strong><p>Inspect a site and record potential safety concerns.</p><span>Start inspection <ArrowRight size={14} /></span></div>
        </Link>
        <Link to="/dashboard/site-risks" className="inc-quick-card">
          <div className="inc-quick-icon"><ShieldAlert size={22} /></div>
          <div className="inc-quick-copy"><strong>Review Site Risks</strong><p>Review hazards and prioritize corrective actions.</p><span>View site risks <ArrowRight size={14} /></span></div>
        </Link>
      </section>

      <p className="inc-demo-note">
        <Activity size={13} />
        Incident records are loaded from the ConstructSafe AI database.
        New incidents and status updates are saved through the backend.
      </p>

      {selectedIncident && (
        <div className="inc-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedIncident(null); }}>
          <section className="inc-modal" role="dialog" aria-modal="true" aria-labelledby="inc-modal-title">
            <div className="inc-modal-head">
              <div><span className="inc-modal-id">{selectedIncident.id}</span><h2 id="inc-modal-title">{selectedIncident.title}</h2><p>{selectedIncident.site}</p></div>
              <button type="button" className="inc-close" aria-label="Close incident details" onClick={() => setSelectedIncident(null)}><X size={17} /></button>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className={`inc-badge ${severityClass[selectedIncident.severity]}`}>{selectedIncident.severity} severity</span>
              <span className={`inc-badge ${incidentStatusClass[selectedIncident.status]}`}>{selectedIncident.status}</span>
            </div>
            <div className="inc-modal-grid">
              <div className="inc-detail"><span>Category</span><strong>{selectedIncident.category}</strong></div>
              <div className="inc-detail"><span>Date reported</span><strong>{selectedIncident.date}</strong></div>
              <div className="inc-detail"><span>Reported by</span><strong>{selectedIncident.reportedBy}</strong></div>
              <div className="inc-detail"><span>Site / project</span><strong>{selectedIncident.site}</strong></div>
            </div>
            <div className="inc-description">{selectedIncident.description || "No description provided."}</div>
            <label className="inc-field">
              Update incident status
              <select className="inc-select" value={selectedIncident.status} onChange={(event) => updateIncidentStatus(selectedIncident.id, event.target.value)}>
                <option value="Open">Open</option><option value="Investigating">Investigating</option><option value="Resolved">Resolved</option>
              </select>
            </label>
            <div className="inc-modal-actions">
              <button type="button" className="inc-btn inc-btn-secondary" onClick={() => setSelectedIncident(null)}>Close</button>
              {selectedIncident.status !== "Resolved" && <button type="button" className="inc-btn inc-btn-primary" onClick={() => updateIncidentStatus(selectedIncident.id, "Resolved")}><CheckCircle2 size={15} /> Mark resolved</button>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
