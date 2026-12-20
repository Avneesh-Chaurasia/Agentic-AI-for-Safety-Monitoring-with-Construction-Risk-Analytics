import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  getInspectionHistory,
  getInspectionImage,
  deleteInspection,
} from "../../services/aiApi.js";

import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileSearch,
  Filter,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
// import "../../styles/dashboard.css";

const API_BASE_URL = (
  import.meta.env.VITE_AUTH_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function mapInspection(record) {
  const detections = Array.isArray(record.detections)
    ? record.detections
    : [];

  const findings = detections.length;
  const risk = record.risk_level || "Needs Review";

  const createdAt = record.created_at
    ? new Date(record.created_at)
    : null;

  const validDate =
    createdAt && !Number.isNaN(createdAt.getTime());

  const date = validDate
    ? createdAt.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "Date unavailable";

  const time = validDate
    ? createdAt.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
    : "--:--";

  const inspectionName =
    record.inspection_name?.trim() || "Unnamed Inspection";

  const recommendations = Array.isArray(record.recommendations)
    ? record.recommendations
        .map((item) =>
          typeof item === "string"
            ? item
            : item?.recommendation || item?.action || ""
        )
        .filter(Boolean)
        .join(" ")
    : "";

  return {
    backendId: record.id,
    id: `INS-${String(record.id).padStart(4, "0")}`,
    type: record.inspection_name?.trim() || "Unnamed Inspection",

    site: record.location || "Site not assigned",
    inspector: "AI Inspection System",

    date,
    time,
    risk,
    findings,

    status: record.status || "Needs Review",

    summary:
      recommendations ||
      `${findings} detections recorded. Review the inspection findings and verify site conditions.`,

    score: record.risk_score ?? 0,
    detections,
    recommendations,
  };
}

const riskClass = {
  Critical: "critical",
  High: "high",
  Medium: "medium",
  Low: "low",
  "Needs Review": "needs-review",
};

const statusClass = {
  "Needs Review": "needs-review",
  "In Progress": "in-progress",
  Completed: "completed",
};

export default function InspectionHistory() {
  const [inspections, setInspections] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [riskFilter, setRiskFilter] = useState("All");
  const [selectedInspection, setSelectedInspection] = useState(null);
  const [notice, setNotice] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");

  const [inspectionImages, setInspectionImages] = useState({
    original: "",
    annotated: "",
    ppe: "",
  });

  const [imagesLoading, setImagesLoading] = useState(false);
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    if (!selectedInspection?.backendId) {
      setInspectionImages({
        original: "",
        annotated: "",
        ppe: "",
      });
      return;
    }

    let cancelled = false;
    const objectUrls = [];

    async function loadImages() {
      setImagesLoading(true);
      setImageError("");

      try {
        const imageTypes = ["original", "annotated", "ppe"];

        const results = await Promise.allSettled(
          imageTypes.map((type) =>
            getInspectionImage(selectedInspection.backendId, type)
          )
        );

        if (cancelled) return;

        const urls = {};

        results.forEach((result, index) => {
          const type = imageTypes[index];

          if (result.status === "fulfilled") {
            const url = URL.createObjectURL(result.value);
            objectUrls.push(url);
            urls[type] = url;
          } else {
            urls[type] = "";
          }
        });

        setInspectionImages({
          original: urls.original || "",
          annotated: urls.annotated || "",
          ppe: urls.ppe || "",
        });

        if (!urls.original || !urls.annotated) {
          setImageError("Some inspection images could not be loaded.");
        }
      } catch (error) {
        if (!cancelled) {
          setImageError(error.message || "Unable to load inspection images.");
        }
      } finally {
        if (!cancelled) {
          setImagesLoading(false);
        }
      }
    }

    loadImages();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedInspection?.backendId]);

  useEffect(() => {
    let isMounted = true;

    async function fetchInspections() {
      try {
        setLoading(true);
        setError("");

        const data = await getInspectionHistory();

        if (isMounted) {
          setInspections(
            (data.inspections || []).map(mapInspection)
          );
        }
      } catch (err) {
        console.error("Inspection History API error:", err);

        if (isMounted) {
          setError(err.message || "Unable to load inspection records.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchInspections();

    return () => {
      isMounted = false;
    };
  }, []);

  const completedCount = inspections.filter((item) => item.status === "Completed").length;
  const inProgressCount = inspections.filter((item) => item.status === "In Progress").length;
  const reviewCount = inspections.filter((item) => item.status === "Needs Review").length;
  const totalFindings = inspections.reduce((total, item) => total + item.findings, 0);

  const filteredInspections = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inspections.filter((item) => {
      const matchesSearch = [
        item.id,
        item.site,
        item.type,
        item.inspector,
        item.summary,
      ].some((value) => value.toLowerCase().includes(query));

      const matchesStatus = statusFilter === "All" || item.status === statusFilter;
      const matchesRisk = riskFilter === "All" || item.risk === riskFilter;
      return matchesSearch && matchesStatus && matchesRisk;
    });
  }, [inspections, search, statusFilter, riskFilter]);

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setRiskFilter("All");
  }

  function updateStatus(id, status) {
    setInspections((current) =>
      current.map((item) => (item.id === id ? { ...item, status } : item))
    );
    setSelectedInspection((current) =>
      current?.id === id ? { ...current, status } : current
    );
    setNotice(`${id} status updated to ${status}.`);
  }

  async function handleDelete(inspection) {
    if (!inspection?.backendId) return;

    const confirmed = window.confirm(
      `Delete ${inspection.id} — "${inspection.type}"?\n\n` +
        "This permanently removes the record, its detections and its images."
    );
    if (!confirmed) return;

    setDeletingId(inspection.id);
    setActionError("");

    try {
      await deleteInspection(inspection.backendId);

      setInspections((current) =>
        current.filter((item) => item.id !== inspection.id)
      );
      setSelectedInspection((current) =>
        current?.id === inspection.id ? null : current
      );
      setNotice(`${inspection.id} deleted.`);
    } catch (err) {
      console.error("Delete inspection error:", err);
      setActionError(err.message || "Unable to delete this inspection.");
    } finally {
      setDeletingId(null);
    }
  }

  function exportCsv() {
    const headers = [
      "Inspection ID",
      "Site",
      "Type",
      "Inspector",
      "Date",
      "Risk",
      "Findings",
      "Status",
      "Summary",
    ];
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = filteredInspections.map((item) => [
      item.id,
      item.site,
      item.type,
      item.inspector,
      item.date,
      item.risk,
      item.findings,
      item.status,
      item.summary,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "constructsafe-inspection-history.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Inspection history exported to CSV.");
  }

  return (
    <div className="ih-page">
      <style>{`
        .ih-page {
          --ih-bg: #0b111d;
          --ih-card: #111b2a;
          --ih-card-deep: #0c1421;
          --ih-border: #263449;
          --ih-text: #edf3fb;
          --ih-muted: #8fa2bc;
          --ih-orange: #f97316;
          width: 100%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 22px;
          color: var(--ih-text);
          font-family: "DM Sans", sans-serif;
        }
        .ih-page, .ih-page * { box-sizing: border-box; }
        .ih-page button, .ih-page input, .ih-page select { font: inherit; }
        .ih-page button { cursor: pointer; }
        .ih-page h1, .ih-page h2, .ih-page h3, .ih-page p { margin-top: 0; }
        .ih-page .ih-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          flex-wrap: wrap; gap: 18px;
        }
        .ih-page .ih-eyebrow {
          display: flex; align-items: center; gap: 8px; margin-bottom: 9px;
          color: #fb923c; font-size: 11px; font-weight: 800; letter-spacing: .7px;
        }
        .ih-page .ih-breadcrumb {
          color: var(--ih-muted); font-size: 11px; margin-bottom: 10px;
        }
        .ih-page .ih-heading {
          margin: 0; color: #f5f8fc; font-family: "Manrope", sans-serif;
          font-size: clamp(27px, 3vw, 35px); line-height: 1.2;
          font-weight: 800; letter-spacing: -1px;
        }
        .ih-page .ih-subtitle {
          margin: 9px 0 0; max-width: 720px; color: var(--ih-muted);
          font-size: 12px; line-height: 1.8;
        }
        .ih-page .ih-actions { display: flex; gap: 10px; flex-wrap: wrap; }
        .ih-page .ih-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          min-height: 40px; padding: 10px 14px; border-radius: 9px;
          border: 1px solid var(--ih-border); text-decoration: none;
          font-size: 11px; font-weight: 750; transition: .18s ease;
        }
        .ih-page .ih-btn-primary {
          color: #fff; background: var(--ih-orange); border-color: var(--ih-orange);
        }
        .ih-page .ih-btn-primary:hover { background: #ea690d; transform: translateY(-1px); }
        .ih-page .ih-btn-secondary { color: #dce6f4; background: #172235; }
        .ih-page .ih-btn-secondary:hover { border-color: rgba(249,115,22,.55); background: #202e43; }
        .ih-page .ih-btn-danger {
          color: #fb7185; background: rgba(244,63,94,.1);
          border-color: rgba(244,63,94,.3);
        }
        .ih-page .ih-btn-danger:hover:not(:disabled) {
          color: #fff; background: #dc2626; border-color: #dc2626;
        }
        .ih-page .ih-btn-danger:disabled { opacity: .6; cursor: not-allowed; }
        .ih-page .ih-notice {
          display: flex; align-items: center; gap: 10px; padding: 12px 14px;
          color: #6ee7b7; background: rgba(16,185,129,.08);
          border: 1px solid rgba(52,211,153,.22); border-radius: 10px; font-size: 12px;
        }
        .ih-page .ih-notice span { flex: 1; }
        .ih-page .ih-notice button {
          display: grid; place-items: center; padding: 4px; color: inherit;
          background: transparent; border: 0;
        }
        .ih-page .ih-stats {
          display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px;
        }
        .ih-page .ih-stat {
          min-width: 0; padding: 19px; border: 1px solid var(--ih-border);
          border-radius: 13px; background: linear-gradient(145deg,#121d2d,#101827);
          transition: transform .2s, border-color .2s;
        }
        .ih-page .ih-stat:hover { transform: translateY(-2px); border-color: rgba(249,115,22,.38); }
        .ih-page .ih-stat-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .ih-page .ih-stat-label { color: var(--ih-muted); font-size: 11px; line-height: 1.6; }
        .ih-page .ih-stat-icon {
          display: grid; place-items: center; flex: 0 0 37px; width: 37px; height: 37px;
          color: #fb923c; background: rgba(249,115,22,.1);
          border: 1px solid rgba(249,115,22,.18); border-radius: 10px;
        }
        .ih-page .ih-stat:nth-child(2) .ih-stat-icon { color: #34d399; background: rgba(52,211,153,.09); border-color: rgba(52,211,153,.18); }
        .ih-page .ih-stat:nth-child(3) .ih-stat-icon { color: #60a5fa; background: rgba(59,130,246,.09); border-color: rgba(59,130,246,.18); }
        .ih-page .ih-stat:nth-child(4) .ih-stat-icon { color: #fb7185; background: rgba(244,63,94,.09); border-color: rgba(244,63,94,.18); }
        .ih-page .ih-stat-value {
          margin-top: 13px; color: #f4f7fc; font-family: "Manrope", sans-serif;
          font-size: 30px; font-weight: 800; letter-spacing: -1px; line-height: 1.2;
        }
        .ih-page .ih-stat-foot { display: flex; align-items: center; gap: 6px; margin-top: 9px; color: var(--ih-muted); font-size: 10px; line-height: 1.5; }
        .ih-page .ih-stat-foot.good { color: #34d399; }
        .ih-page .ih-stat-foot.warning { color: #fbbf24; }
        .ih-page .ih-panel {
          min-width: 0; padding: 22px; border: 1px solid var(--ih-border);
          border-radius: 14px; background: linear-gradient(145deg,#111b2a,#0f1725);
        }
        .ih-page .ih-panel-heading {
          display: flex; justify-content: space-between; align-items: flex-start; gap: 14px;
          margin-bottom: 18px;
        }
        .ih-page .ih-panel-heading h2 { margin: 0; color: #edf3fb; font-family: "Manrope", sans-serif; font-size: 15px; font-weight: 800; }
        .ih-page .ih-panel-heading p { margin: 6px 0 0; color: var(--ih-muted); font-size: 11px; line-height: 1.7; }
        .ih-page .ih-count {
          display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px;
          color: #fbad70; background: rgba(249,115,22,.09);
          border: 1px solid rgba(249,115,22,.18); border-radius: 8px;
          font-size: 10px; font-weight: 750; white-space: nowrap;
        }
        .ih-page .ih-filters {
          display: grid; grid-template-columns: minmax(200px, 1fr) 175px 175px auto;
          gap: 10px; margin-bottom: 18px;
        }
        .ih-page .ih-search {
          display: flex; align-items: center; gap: 9px; min-width: 0;
          padding: 0 12px; color: #8191a7; background: #0b1320;
          border: 1px solid #29364a; border-radius: 9px;
        }
        .ih-page .ih-search:focus-within { border-color: rgba(249,115,22,.7); box-shadow: 0 0 0 3px rgba(249,115,22,.07); }
        .ih-page .ih-search input {
          width: 100%; min-width: 0; height: 42px; padding: 0; color: #e8eef7;
          background: transparent; border: 0; outline: none; font-size: 11px;
        }
        .ih-page .ih-search input::placeholder { color: #718198; }
        .ih-page .ih-select {
          width: 100%; min-width: 0; height: 43px; padding: 0 12px;
          color: #d5dfed; background: #0b1320; border: 1px solid #29364a;
          border-radius: 9px; outline: none; font-size: 11px;
        }
        .ih-page .ih-select:focus { border-color: rgba(249,115,22,.65); }
        .ih-page .ih-select option { color: #e8eef7; background: #111a29; }
        .ih-page .ih-reset {
          display: grid; place-items: center; width: 43px; height: 43px;
          color: #dce6f4; background: #172235; border: 1px solid var(--ih-border); border-radius: 9px;
        }
        .ih-page .ih-reset:hover { color: #fbad70; border-color: rgba(249,115,22,.5); }
        .ih-page .ih-table-wrap { width: 100%; overflow-x: auto; border: 1px solid var(--ih-border); border-radius: 10px; }
        .ih-page .ih-table { width: 100%; min-width: 850px; border-collapse: collapse; text-align: left; }
        .ih-page .ih-table thead { background: #111b2a; }
        .ih-page .ih-table th {
          padding: 13px 14px; color: #8fa2bc; border-bottom: 1px solid var(--ih-border);
          font-size: 9px; font-weight: 800; letter-spacing: .55px; text-transform: uppercase; white-space: nowrap;
        }
        .ih-page .ih-table td {
          padding: 15px 14px; color: #dce5f2; border-bottom: 1px solid rgba(143,162,188,.12);
          font-size: 11px; vertical-align: middle;
        }
        .ih-page .ih-table tbody tr { background: #0c1421; transition: background .15s; }
        .ih-page .ih-table tbody tr:hover { background: #121e2e; }
        .ih-page .ih-table tbody tr:last-child td { border-bottom: 0; }
        .ih-page .ih-type { display: block; color: #eef4fc; font-size: 12px; font-weight: 800; line-height: 1.5; margin-bottom: 4px; overflow-wrap: anywhere; }
        .ih-page .ih-id { display: block; color: #8fa2bc; font-size: 10px; font-weight: 500; line-height: 1.5; margin-bottom: 0; }
        .ih-page .ih-site, .ih-page .ih-date { display: inline-flex; align-items: center; gap: 7px; line-height: 1.6; }
        .ih-page .ih-site svg, .ih-page .ih-date svg { flex: 0 0 auto; color: #8fa2bc; }
        .ih-page .ih-badge {
          display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px;
          border: 1px solid transparent; border-radius: 7px; font-size: 10px;
          font-weight: 750; white-space: nowrap;
        }
        .ih-page .ih-badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
        .ih-page .ih-badge.critical, .ih-page .ih-badge.high, .ih-page .ih-badge.needs-review {
          color: #fb7185; background: rgba(244,63,94,.09); border-color: rgba(244,63,94,.2);
        }
        .ih-page .ih-badge.medium, .ih-page .ih-badge.in-progress {
          color: #fbbf24; background: rgba(245,158,11,.09); border-color: rgba(245,158,11,.2);
        }
        .ih-page .ih-badge.low, .ih-page .ih-badge.completed {
          color: #34d399; background: rgba(52,211,153,.08); border-color: rgba(52,211,153,.2);
        }
        .ih-page .ih-findings { color: #f1f5fb; font-weight: 750; }
        .ih-page .ih-view {
          display: inline-flex; align-items: center; gap: 7px; padding: 8px 10px;
          color: #dce6f4; background: #172235; border: 1px solid #344257;
          border-radius: 8px; font-size: 10px; font-weight: 750; white-space: nowrap;
        }
        .ih-page .ih-view:hover { color: #fbad70; border-color: rgba(249,115,22,.45); }
        .ih-page .ih-delete {
          display: grid; place-items: center;
          width: 31px; height: 31px; padding: 0;
          color: #a8b5c8; background: #172235;
          border: 1px solid #344257; border-radius: 8px;
          transition: .18s ease;
        }
        .ih-page .ih-delete:hover:not(:disabled) {
          color: #fb7185; background: rgba(244,63,94,.1);
          border-color: rgba(244,63,94,.45);
        }
        .ih-page .ih-delete:disabled { opacity: .5; cursor: not-allowed; }
        .ih-page .ih-empty { padding: 38px 20px; color: var(--ih-muted); text-align: center; }
        .ih-page .ih-empty svg { margin-bottom: 10px; color: #fb923c; }
        .ih-page .ih-empty strong { display: block; margin-bottom: 6px; color: #edf3fb; font-size: 13px; }
        .ih-page .ih-empty p { margin: 0 0 14px; font-size: 11px; }
        .ih-page .ih-table-footer {
          display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
          margin-top: 14px; color: var(--ih-muted); font-size: 10px;
        }
        .ih-page .ih-table-footer span { color: #fbad70; }
        .ih-page .ih-quick-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 14px; }
        .ih-page .ih-quick-card {
          display: flex; align-items: flex-start; gap: 13px; min-width: 0;
          padding: 19px; color: inherit; text-decoration: none;
          border: 1px solid var(--ih-border); border-radius: 13px;
          background: linear-gradient(145deg,#121d2d,#101827); transition: .2s ease;
        }
        .ih-page .ih-quick-card:hover { transform: translateY(-2px); border-color: rgba(249,115,22,.4); }
        .ih-page .ih-quick-icon {
          display: grid; place-items: center; flex: 0 0 42px; width: 42px; height: 42px;
          color: #fb9a50; background: rgba(249,115,22,.1); border-radius: 11px;
        }
        .ih-page .ih-quick-copy { flex: 1; min-width: 0; }
        .ih-page .ih-quick-copy strong { display: block; margin: 1px 0 7px; color: #edf3fb; font-size: 13px; }
        .ih-page .ih-quick-copy p { margin: 0; color: var(--ih-muted); font-size: 10px; line-height: 1.7; }
        .ih-page .ih-quick-copy span { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; color: #fbad70; font-size: 10px; font-weight: 750; }
        .ih-page .ih-demo-note { display: flex; align-items: flex-start; gap: 8px; margin: -5px 0 0; color: #718198; font-size: 10px; line-height: 1.7; }
        .ih-page .ih-demo-note svg { flex-shrink: 0; color: #fb9a50; margin-top: 2px; }
        .ih-page .ih-overlay {
          position: fixed; inset: 0; z-index: 1100; display: grid; place-items: center;
          padding: 18px; overflow-y: auto; background: rgba(3,7,14,.78); backdrop-filter: blur(7px);
        }
        .ih-page .ih-modal {
          width: min(100%, 590px); max-height: 88vh; overflow-y: auto; padding: 24px;
          color: var(--ih-text); background: #111a29; border: 1px solid #344257;
          border-radius: 16px; box-shadow: 0 25px 90px rgba(0,0,0,.45);
        }
        .ih-page .ih-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
          width: 100%;
        }

        .ih-page .ih-modal-title-group {
          flex: 1;
          min-width: 0;
          overflow: hidden;
        }

        .ih-page .ih-modal-head h2 {
          margin: 0 0 8px;
          color: #f4f7fc;
          font-family: "Manrope", sans-serif;
          font-size: 20px;
          font-weight: 800;
          line-height: 1.4;
          white-space: normal;
          overflow-wrap: anywhere;
          word-break: normal;
        }

        .ih-page .ih-modal-id {
          display: inline-block;
          margin-bottom: 7px;
          color: #fbad70;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .6px;
        }

        .ih-page .ih-modal-head p {
          margin: 0;
          color: var(--ih-muted);
          font-size: 11px;
          line-height: 1.7;
        }

        .ih-page .ih-close {
          flex: 0 0 35px;
        }
        .ih-page .ih-close {
          display: grid; place-items: center; flex: 0 0 35px; width: 35px; height: 35px;
          color: #a8b5c8; background: #192538; border: 1px solid #344257; border-radius: 9px;
        }
        .ih-page .ih-close:hover { color: #fff; border-color: rgba(249,115,22,.5); }
        .ih-page .ih-modal-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 11px; margin: 18px 0; }
        .ih-page .ih-detail { min-width: 0; padding: 12px; background: #0b1320; border: 1px solid var(--ih-border); border-radius: 9px; }
        .ih-page .ih-detail span { display: block; color: #8191a7; font-size: 10px; margin-bottom: 6px; }
        .ih-page .ih-detail strong { display: block; color: #e8eef7; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere; }
        .ih-page .ih-summary { margin: 16px 0; padding: 14px; color: #b8c6d8; background: rgba(148,163,184,.05); border: 1px solid var(--ih-border); border-radius: 10px; font-size: 12px; line-height: 1.8; }
        .ih-page .ih-field { display: flex; flex-direction: column; gap: 8px; color: #c6d1df; font-size: 11px; font-weight: 700; }
        .ih-page .ih-field select { width: 100%; height: 42px; padding: 0 12px; color: #e8eef7; background: #0b1320; border: 1px solid #344257; border-radius: 9px; outline: none; }
        .ih-page .ih-modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
        @media (max-width: 1100px) {
          .ih-page .ih-stats { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .ih-page .ih-filters { grid-template-columns: minmax(0,1fr) 1fr 1fr auto; }
        }
        @media (max-width: 780px) {
          .ih-page .ih-filters { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .ih-page .ih-search { grid-column: 1 / -1; }
          .ih-page .ih-quick-grid { grid-template-columns: 1fr; }
          .ih-page .ih-panel { padding: 16px; }
        }
        @media (max-width: 520px) {
          .ih-page { gap: 17px; }
          .ih-page .ih-header { flex-direction: column; }
          .ih-page .ih-actions { width: 100%; }
          .ih-page .ih-actions .ih-btn { flex: 1; }
          .ih-page .ih-stats { gap: 9px; }
          .ih-page .ih-stat { padding: 13px; }
          .ih-page .ih-stat-value { font-size: 25px; }
          .ih-page .ih-stat-label { font-size: 10px; }
          .ih-page .ih-filters { grid-template-columns: 1fr; }
          .ih-page .ih-search { grid-column: auto; }
          .ih-page .ih-panel-heading { flex-direction: column; }
          .ih-page .ih-modal { padding: 18px; }
          .ih-page .ih-modal-grid { grid-template-columns: 1fr; }
          .ih-page .ih-overlay { padding: 10px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ih-page *, .ih-page *::before, .ih-page *::after { transition: none !important; }
        }
        .ih-page .ih-image-section {
          margin: 20px 0;
        }
        .ih-page .ih-image-section h3 {
          color: #edf3fb;
          font-size: 13px;
          margin-bottom: 13px;
        }
        .ih-page .ih-image-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .ih-page .ih-image-card {
          min-width: 0;
          padding: 12px;
          background: #0b1320;
          border: 1px solid var(--ih-border);
          border-radius: 10px;
        }
        .ih-page .ih-image-card strong {
          display: block;
          color: #dce6f4;
          font-size: 11px;
          margin-bottom: 10px;
        }
        .ih-page .ih-image-card img {
          width: 100%;
          max-height: 220px;
          object-fit: contain;
          background: #080e18;
          border-radius: 7px;
        }
        .ih-page .ih-image-placeholder {
          min-height: 120px;
          display: grid;
          place-items: center;
          color: var(--ih-muted);
          font-size: 11px;
        }
        .ih-page .ih-image-message,
        .ih-page .ih-image-error {
          font-size: 11px;
          margin-bottom: 12px;
        }
        .ih-page .ih-image-error {
          color: #f87171;
        }
        @media (max-width: 520px) {
          .ih-page .ih-image-grid {
            grid-template-columns: 1fr;
          }
        }
        .ih-date {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .ih-date span {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .ih-date strong {
          font-size: 12px;
          font-weight: 600;
        }
        .ih-date small {
          color: #94a3b8;
          font-size: 11px;
        }
      `}</style>

      <header className="ih-header">
        <div>
          <div className="ih-eyebrow">
            <ShieldAlert size={15} />
            CONSTRUCTION SAFETY INTELLIGENCE
          </div>
          <h1 className="ih-heading">Inspection History</h1>
          <p className="ih-subtitle">
            Review past inspections, track findings, and follow up on outstanding safety actions.
          </p>
        </div>
        <div className="ih-actions">
          <button type="button" className="ih-btn ih-btn-secondary" onClick={exportCsv}>
            <Download size={16} /> Export CSV
          </button>
          <Link to="/dashboard/safety-check" className="ih-btn ih-btn-primary">
            <Plus size={17} /> New Inspection
          </Link>
        </div>
      </header>

      {loading && (
        <div className="ih-notice" role="status">
          <Activity size={17} />
          <span>Loading inspection records from backend...</span>
        </div>
      )}

      {error && (
        <div
          className="ih-notice"
          role="alert"
          style={{
            color: "#f87171",
            background: "rgba(239,68,68,.08)",
            borderColor: "rgba(239,68,68,.22)",
          }}
        >
          <ShieldAlert size={17} />
          <span>{error}</span>
        </div>
      )}

      {actionError && (
        <div
          className="ih-notice"
          role="alert"
          style={{
            color: "#f87171",
            background: "rgba(239,68,68,.08)",
            borderColor: "rgba(239,68,68,.22)",
          }}
        >
          <ShieldAlert size={17} />
          <span>{actionError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setActionError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="ih-notice" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <section className="ih-stats">
        <article className="ih-stat">
          <div className="ih-stat-top">
            <span className="ih-stat-label">Total inspections</span>
            <span className="ih-stat-icon"><FileSearch size={19} /></span>
          </div>
          <div className="ih-stat-value">{inspections.length}</div>
          <div className="ih-stat-foot"><Activity size={14} /> Recorded inspections</div>
        </article>
        <article className="ih-stat">
          <div className="ih-stat-top">
            <span className="ih-stat-label">Completed</span>
            <span className="ih-stat-icon"><CheckCircle2 size={19} /></span>
          </div>
          <div className="ih-stat-value">{completedCount}</div>
          <div className="ih-stat-foot good"><CheckCircle2 size={14} /> Marked completed</div>
        </article>
        <article className="ih-stat">
          <div className="ih-stat-top">
            <span className="ih-stat-label">In progress</span>
            <span className="ih-stat-icon"><Clock3 size={19} /></span>
          </div>
          <div className="ih-stat-value">{inProgressCount}</div>
          <div className="ih-stat-foot"><Clock3 size={14} /> Still being processed</div>
        </article>
        <article className="ih-stat">
          <div className="ih-stat-top">
            <span className="ih-stat-label">Total findings</span>
            <span className="ih-stat-icon"><ShieldAlert size={19} /></span>
          </div>
          <div className="ih-stat-value">{totalFindings}</div>
          <div className="ih-stat-foot warning"><ShieldAlert size={14} /> {reviewCount} inspections need review</div>
        </article>
      </section>

      <section className="ih-panel">
        <div className="ih-panel-heading">
          <div>
            <h2>Inspection Records</h2>
            <p>Search and filter inspections to find a specific site assessment.</p>
          </div>
          <span className="ih-count"><FileSearch size={14} /> {filteredInspections.length} result(s)</span>
        </div>

        <div className="ih-filters">
          <label className="ih-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ID, site, inspection type..."
              aria-label="Search inspection records"
            />
          </label>
          <select className="ih-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by inspection status">
            <option value="All">All statuses</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Needs Review">Needs Review</option>
          </select>
          <select className="ih-select" value={riskFilter} onChange={(event) => setRiskFilter(event.target.value)} aria-label="Filter by risk level">
            <option value="All">All risk levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
            <option value="Needs Review">Needs Review</option>
          </select>
          <button type="button" className="ih-reset" onClick={clearFilters} title="Reset filters" aria-label="Reset filters">
            <Filter size={16} />
          </button>
        </div>

        <div className="ih-table-wrap">
          <table className="ih-table">
            <thead>
              <tr>
                <th>Inspection</th>
                <th>Site</th>
                <th>Date & Time</th>
                <th>Risk</th>
                <th>Findings</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredInspections.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="ih-type">{item.type}</span>
                    <span className="ih-id">{item.id}</span>
                  </td>
                  <td><span className="ih-site"><MapPin size={13} /> {item.site}</span></td>
                  <td><div className="ih-date"><CalendarDays size={13} /><span><strong>{item.date}</strong><small>{item.time}</small></span></div></td>
                  <td><span className={`ih-badge ${riskClass[item.risk] || "needs-review"}`}>{item.risk}</span></td>
                  <td><span className="ih-findings">{item.findings}</span></td>
                  <td><span className={`ih-badge ${statusClass[item.status] || "needs-review"}`}>{item.status}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <button type="button" className="ih-view" onClick={() => setSelectedInspection(item)}>
                        <Eye size={14} /> View
                      </button>
                      <button
                        type="button"
                        className="ih-delete"
                        onClick={() => handleDelete(item)}
                        disabled={deletingId === item.id}
                        title={`Delete ${item.id}`}
                        aria-label={`Delete ${item.id}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !error && filteredInspections.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ih-empty">
                      <Search size={26} />
                      <strong>No inspections found</strong>
                      <p>Try another search term or clear your filters.</p>
                      <button type="button" className="ih-btn ih-btn-secondary" onClick={clearFilters}>Clear filters</button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="ih-table-footer">
          <span>
            Showing {filteredInspections.length} of {inspections.length} inspection records
          </span>
        </div>
      </section>

      <section className="ih-quick-grid">
        <Link to="/dashboard/safety-check" className="ih-quick-card">
          <div className="ih-quick-icon"><FileSearch size={22} /></div>
          <div className="ih-quick-copy">
            <strong>Run New Inspection</strong>
            <p>Upload a site image and start a construction safety assessment.</p>
            <span>Start inspection <ArrowRight size={14} /></span>
          </div>
        </Link>
        <Link to="/dashboard/site-risks" className="ih-quick-card">
          <div className="ih-quick-icon"><ShieldAlert size={22} /></div>
          <div className="ih-quick-copy">
            <strong>Review Site Risks</strong>
            <p>Explore identified hazards and prioritize corrective actions.</p>
            <span>View site risks <ArrowRight size={14} /></span>
          </div>
        </Link>
      </section>

      <p className="ih-demo-note">
        <Activity size={13} />
        Inspection records are loaded from your ConstructSafe AI backend.
        Site names and inspection statuses will appear when those fields are stored in the database.
      </p>

      {selectedInspection && (
        <div
          className="ih-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedInspection(null);
          }}
        >
          <section className="ih-modal" role="dialog" aria-modal="true" aria-labelledby="ih-modal-title">
            <div className="ih-modal-head">
              <div className="ih-modal-title-group">
                <h2 id="ih-modal-title">
                  {selectedInspection.type}
                </h2>

                <span className="ih-modal-id">
                  {selectedInspection.id}
                </span>

                <p>{selectedInspection.site}</p>
              </div>

              <button
                type="button"
                className="ih-close"
                aria-label="Close inspection details"
                onClick={() => setSelectedInspection(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className={`ih-badge ${riskClass[selectedInspection.risk]}`}>{selectedInspection.risk} risk</span>
              <span className={`ih-badge ${statusClass[selectedInspection.status]}`}>{selectedInspection.status}</span>
            </div>

            <div className="ih-modal-grid">
              <div className="ih-detail"><span>Inspector</span><strong>{selectedInspection.inspector}</strong></div>
              <div className="ih-detail"><span>Inspection Date & Time</span><strong>{selectedInspection.date} {selectedInspection.time}</strong></div>
              <div className="ih-detail"><span>Recorded Findings</span><strong>{selectedInspection.findings}</strong></div>
              <div className="ih-detail"><span>Inspection Name</span><strong>{selectedInspection.type}</strong></div>
            </div>

            <div className="ih-summary">{selectedInspection.summary}</div>

            <div className="ih-image-section">
              <h3>Inspection Images</h3>

              {imagesLoading && (
                <p className="ih-image-message">Loading inspection images...</p>
              )}

              {imageError && (
                <p className="ih-image-error">{imageError}</p>
              )}

              <div className="ih-image-grid">
                {[
                  { key: "original", label: "Original Image" },
                  { key: "annotated", label: "YOLO Detection" },
                  { key: "ppe", label: "PPE Detection" },
                ].map((image) => (
                  <div className="ih-image-card" key={image.key}>
                    <strong>{image.label}</strong>

                    {inspectionImages[image.key] ? (
                      <img
                        src={inspectionImages[image.key]}
                        alt={image.label}
                      />
                    ) : (
                      <div className="ih-image-placeholder">
                        {imagesLoading ? "Loading..." : "Image unavailable"}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <label className="ih-field">
              Update inspection status
              <select
                value={selectedInspection.status}
                onChange={(event) => updateStatus(selectedInspection.id, event.target.value)}
              >
                <option value="Needs Review">Needs Review</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </label>

            <div className="ih-modal-actions">
              <button
                type="button"
                className="ih-btn ih-btn-danger"
                onClick={() => handleDelete(selectedInspection)}
                disabled={deletingId === selectedInspection.id}
              >
                <Trash2 size={15} />
                {deletingId === selectedInspection.id ? "Deleting..." : "Delete"}
              </button>
              <button type="button" className="ih-btn ih-btn-secondary" onClick={() => setSelectedInspection(null)}>Close</button>
              {selectedInspection.status !== "Completed" && (
                <button type="button" className="ih-btn ih-btn-primary" onClick={() => updateStatus(selectedInspection.id, "Completed")}>
                  <CheckCircle2 size={15} /> Mark completed
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}