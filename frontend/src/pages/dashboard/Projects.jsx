import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../services/aiApi.js";
import {
  createProject as createProjectRequest,
  deleteProject as deleteProjectRequest,
  getProjects,
  updateProject as updateProjectRequest,
} from "../../services/projectsApi.js";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  HardHat,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Users,
  X,
  ShieldCheck,
  CalendarDays,
  ChevronDown,
  TrendingUp,
  Clock3,
  Pencil,
  Trash2,
} from "lucide-react";

const NOT_PROVIDED = "Not provided";

function normalizeProject(record) {
  const rawId =
    record?.backendId ??
    record?.id ??
    record?.project_id ??
    record?.projectId;

  const displayId =
    typeof rawId === "string" && rawId.startsWith("PRJ-")
      ? rawId
      : `PRJ-${String(rawId ?? "").padStart(3, "0")}`;

  const formatDate = (value) => {
    if (!value) return "Not set";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return String(value);

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  const statusValue = String(record?.status ?? "Planning").toLowerCase();

  const status =
    statusValue === "planning"
      ? "Planning"
      : statusValue === "completed"
        ? "Completed"
        : statusValue === "on hold" || statusValue === "on_hold"
          ? "On Hold"
          : "Active";

  const riskValue = String(
    record?.risk ?? record?.risk_level ?? "Low"
  ).toLowerCase();

  const risk =
    riskValue === "high" || riskValue === "critical"
      ? "High"
      : riskValue === "medium" || riskValue === "moderate"
        ? "Medium"
        : "Low";

  // Accept both backend (snake_case) and already-normalized (camelCase) records
  const siteAddress = record?.site_address ?? record?.siteAddress;
  const city = record?.city;
  const state = record?.state;
  const pinCode = record?.pin_code ?? record?.pinCode;

  const clean = (value) =>
    value && value !== NOT_PROVIDED ? String(value) : "";

  const builtLocation = [
    clean(siteAddress),
    clean(city),
    clean(state),
    clean(pinCode),
  ]
    .filter(Boolean)
    .join(", ");

  const startRaw =
    record?.start_date ?? record?.startDateInput ?? record?.startDate;
  const dueRaw =
    record?.due_date ??
    record?.expected_completion_date ??
    record?.dueDateInput ??
    record?.dueDate;

  return {
    backendId: rawId,
    id: displayId,
    name: record?.name ?? record?.project_name ?? "Untitled project",
    location: builtLocation || record?.location || "Location not set",
    projectCode: record?.project_code ?? record?.projectCode ?? "Not set",
    description: record?.description ?? NOT_PROVIDED,
    type:
      record?.type ??
      record?.project_type ??
      record?.construction_type ??
      "Commercial",
    manager:
      record?.manager ?? record?.project_manager ?? "Not assigned",
    workers: Number(record?.workers ?? record?.worker_count ?? 0),
    siteAddress: siteAddress ?? NOT_PROVIDED,
    city: city ?? NOT_PROVIDED,
    state: state ?? NOT_PROVIDED,
    pinCode: pinCode ?? NOT_PROVIDED,
    budget: record?.project_budget ?? record?.budget ?? null,
    progress: Math.min(
      100,
      Math.max(
        0,
        Number(record?.progress ?? record?.progress_percent ?? 0) || 0
      )
    ),
    risk,
    status,
    inspections: Number(
      record?.inspections ?? record?.inspection_count ?? 0
    ),
    openRisks: Number(record?.openRisks ?? record?.open_risks ?? 0),
    startDate: formatDate(startRaw ?? record?.created_at),
    dueDate: formatDate(dueRaw),
    startDateInput: String(startRaw ?? "").slice(0, 10),
    dueDateInput: String(dueRaw ?? "").slice(0, 10),
  };
}

function normalizeProjectList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.projects)) return data.projects;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

const emptyForm = {
  name: "",
  projectCode: "",
  description: "",
  type: "Residential",
  manager: "",
  workers: "1",
  siteAddress: "",
  city: "",
  state: "",
  pinCode: "",
  status: "Planning",
  startDate: "",
  dueDate: "",
  progress: "0",
  budget: "",
};

const riskClass = {
  High: "high",
  Medium: "medium",
  Low: "low",
};

const statusClass = {
  Planning: "planning",
  Active: "active",
  Completed: "completed",
  "On Hold": "on-hold",
};

const severityRank = { low: 1, medium: 2, moderate: 2, high: 3, critical: 4 };

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [openSiteRiskCount, setOpenSiteRiskCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [draftStatus, setDraftStatus] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchInspections() {
      const token =
        localStorage.getItem("constructsafe_access_token") ||
        sessionStorage.getItem("constructsafe_access_token");

      if (!token) {
        throw new Error("Please sign in again to view project site risks.");
      }

      const response = await fetch(`${API_BASE_URL}/api/inspections/`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.detail || "Failed to load site risk inspections.");
      }

      return Array.isArray(data)
        ? data
        : Array.isArray(data?.inspections)
          ? data.inspections
          : [];
    }

    async function loadProjects() {
      try {
        setLoading(true);
        setLoadError("");

        // allSettled: a failed inspections request must not blank the page
        const [projectResult, inspectionResult] = await Promise.allSettled([
          getProjects(),
          fetchInspections(),
        ]);

        if (projectResult.status === "rejected") {
          throw projectResult.reason;
        }

        const inspectionRecords =
          inspectionResult.status === "fulfilled" ? inspectionResult.value : [];

        const inspectionWarning =
          inspectionResult.status === "rejected"
            ? inspectionResult.reason?.message ||
              "Site risk data could not be loaded."
            : "";

        const isOpen = (inspection) =>
          String(inspection?.status || "Open").trim().toLowerCase() === "open";

        // Workspace-wide total (matches the Dashboard KPI): every open
        // inspection counts, even without a project_id.
        const totalOpenRisks = inspectionRecords.filter(isOpen).length;

        // Per-project figures
        const inspectionCounts = new Map();
        const openRiskCounts = new Map();
        const highestSeverity = new Map();

        inspectionRecords.forEach((inspection) => {
          const projectId = inspection?.project_id;
          if (projectId == null) return;

          const key = String(projectId);
          inspectionCounts.set(key, (inspectionCounts.get(key) || 0) + 1);

          if (!isOpen(inspection)) return;

          openRiskCounts.set(key, (openRiskCounts.get(key) || 0) + 1);

          const level = String(
            inspection?.risk_level ??
              inspection?.severity ??
              inspection?.risk ??
              "low"
          ).toLowerCase();
          const rank = severityRank[level] || 1;

          highestSeverity.set(key, Math.max(highestSeverity.get(key) || 0, rank));
        });

        const records = normalizeProjectList(projectResult.value).map((record) => {
          const project = normalizeProject(record);
          const key = String(project.backendId);
          const rank = highestSeverity.get(key) || 0;

          return {
            ...project,
            openRisks: openRiskCounts.get(key) || 0,
            inspections: inspectionCounts.get(key) || 0,
            risk: rank >= 3 ? "High" : rank === 2 ? "Medium" : "Low",
          };
        });

        if (!cancelled) {
          setProjects(records);
          setOpenSiteRiskCount(totalOpenRisks);
          if (inspectionWarning) setLoadError(inspectionWarning);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error?.message || "Could not load projects from the backend."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedProject) setDraftStatus(selectedProject.status);
  }, [selectedProject?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeProjects = projects.filter(
    (project) => project.status === "Active"
  ).length;

  const totalWorkers = projects
    .filter((project) => project.status === "Active")
    .reduce((total, project) => total + project.workers, 0);

  const totalRisks = openSiteRiskCount;

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      const matchesSearch = [
        project.id,
        project.name,
        project.location,
        project.manager,
      ].some((value) =>
        String(value ?? "").toLowerCase().includes(query)
      );

      const matchesStatus =
        statusFilter === "All" || project.status === statusFilter;

      const matchesType =
        typeFilter === "All" || project.type === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [projects, search, statusFilter, typeFilter]);

  const updateForm = (key, value) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    const requiredFields = [
      ["Project Name", form.name],
      ["Project Code", form.projectCode],
      ["Description", form.description],
      ["Construction Type", form.type],
      ["Project Manager", form.manager],
      ["Number of Workers", form.workers],
      ["Site Address", form.siteAddress],
      ["City", form.city],
      ["State", form.state],
      ["PIN Code", form.pinCode],
      ["Project Status", form.status],
      ["Start Date", form.startDate],
      ["Expected Completion Date", form.dueDate],
    ];

    const missingField = requiredFields.find(
      ([, value]) => !String(value ?? "").trim()
    );

    if (missingField) {
      setFormError(`${missingField[0]} is required.`);
      return;
    }

    const pinCode = String(form.pinCode ?? "").trim();

    if (!/^\d{6}$/.test(pinCode)) {
      setFormError("PIN Code must contain exactly 6 digits.");
      return;
    }

    if (!Number.isInteger(Number(form.workers)) || Number(form.workers) < 1) {
      setFormError("Number of workers must be a positive whole number.");
      return;
    }

    if (new Date(form.dueDate) <= new Date(form.startDate)) {
      setFormError("Expected completion date must be later than the start date.");
      return;
    }

    if (
      form.budget.trim() &&
      (!Number.isFinite(Number(form.budget)) || Number(form.budget) <= 0)
    ) {
      setFormError("Project budget must be a positive amount or left empty.");
      return;
    }

    const progressValue = Number(form.progress);
    if (
      form.progress === "" ||
      !Number.isFinite(progressValue) ||
      progressValue < 0 ||
      progressValue > 100
    ) {
      setFormError("Progress must be a number between 0 and 100.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      project_code: form.projectCode.trim(),
      description: form.description.trim(),
      type: form.type,
      manager: form.manager.trim(),
      workers: Number(form.workers),
      site_address: form.siteAddress.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pin_code: form.pinCode.trim(),
      status: form.status,
      start_date: form.startDate,
      due_date: form.dueDate,
      progress: progressValue,
      project_budget: form.budget.trim() ? Number(form.budget) : null,
    };

    try {
      setSaving(true);

      if (editingProject) {
        if (editingProject.backendId == null) {
          throw new Error("This project has no backend ID and cannot be edited.");
        }

        const response = await updateProjectRequest(
          editingProject.backendId,
          payload
        );
        const updatedRecord = response?.project ?? response;
        const updatedProject = normalizeProject({
          ...editingProject,
          ...payload,
          ...(updatedRecord && typeof updatedRecord === "object" ? updatedRecord : {}),
          // keep the computed figures from inspections
          openRisks: editingProject.openRisks,
          inspections: editingProject.inspections,
          risk: editingProject.risk,
        });

        setProjects((current) =>
          current.map((project) =>
            project.backendId === editingProject.backendId ? updatedProject : project
          )
        );
        // Return to the Projects page after saving
        setSelectedProject(null);
      } else {
        const response = await createProjectRequest(payload);
        const createdRecord = response?.project ?? response;
        const createdProject = normalizeProject({
          ...payload,
          ...(createdRecord && typeof createdRecord === "object" ? createdRecord : {}),
        });

        if (createdProject.backendId == null) {
          throw new Error(
            "The backend response did not include a project ID. Check the Projects API response."
          );
        }

        setProjects((current) => [createdProject, ...current]);
      }

      setForm(emptyForm);
      setShowForm(false);
      setEditingProject(null);
      setFormError("");
    } catch (error) {
      setFormError(
        error?.message ||
          "Unable to save this project. Confirm that the backend supports all project fields."
      );
    } finally {
      setSaving(false);
    }
  };

  const openProjectForm = () => {
    setEditingProject(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
  };

  const openEditProject = (project) => {
    setEditingProject(project);
    setForm({
      name: project.name === "Untitled project" ? "" : project.name,
      projectCode: project.projectCode === "Not set" ? "" : project.projectCode,
      description: project.description === NOT_PROVIDED ? "" : project.description,
      type: project.type || "Residential",
      manager: project.manager === "Not assigned" ? "" : project.manager,
      workers: String(project.workers ?? 1),
      siteAddress: project.siteAddress === NOT_PROVIDED ? "" : project.siteAddress,
      city: project.city === NOT_PROVIDED ? "" : project.city,
      state: project.state === NOT_PROVIDED ? "" : project.state,
      pinCode: project.pinCode === NOT_PROVIDED ? "" : project.pinCode,
      status: project.status || "Planning",
      startDate: project.startDateInput || "",
      dueDate: project.dueDateInput || "",
      progress: String(project.progress ?? 0),
      budget: project.budget == null ? "" : String(project.budget),
    });
    setFormError("");
    setSelectedProject(null);
    setShowForm(true);
  };

  const closeProjectForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditingProject(null);
    setForm(emptyForm);
    setFormError("");
  };

  const openProjectDetails = (project) => {
    setLoadError("");
    setSelectedProject(project);
  };

  const deleteSelectedProject = async () => {
    if (!selectedProject || selectedProject.backendId == null) {
      setLoadError("This project cannot be deleted because its backend ID is missing.");
      return;
    }

    const confirmed = window.confirm(
      `Delete "${selectedProject.name}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      setSaving(true);
      await deleteProjectRequest(selectedProject.backendId);
      setProjects((current) =>
        current.filter((project) => project.backendId !== selectedProject.backendId)
      );
      setSelectedProject(null);
      setLoadError("");
    } catch (error) {
      setLoadError(error?.message || "Unable to delete this project.");
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") {
      return NOT_PROVIDED;
    }

    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(value));
  };

  const updateProjectStatus = async (id, status) => {
    const currentProject = projects.find((project) => project.id === id);

    if (!currentProject || currentProject.backendId == null) {
      setLoadError("This project cannot be updated because its backend ID is missing.");
      return false;
    }

    try {
      setSaving(true);
      setLoadError("");

      const response = await updateProjectRequest(currentProject.backendId, {
        status,
      });

      const updatedRecord = response?.project ?? response;

      const updatedProject = normalizeProject({
        ...currentProject,
        ...(updatedRecord && typeof updatedRecord === "object" ? updatedRecord : {}),
        status,
        // keep the computed figures from inspections
        openRisks: currentProject.openRisks,
        inspections: currentProject.inspections,
        risk: currentProject.risk,
      });

      setProjects((current) =>
        current.map((project) => (project.id === id ? updatedProject : project))
      );

      return true;
    } catch (error) {
      setLoadError(error?.message || "Unable to update project status.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDetails = async () => {
    if (!selectedProject) return;

    // Nothing changed: just return to the projects page
    if (draftStatus === selectedProject.status) {
      setSelectedProject(null);
      return;
    }

    const saved = await updateProjectStatus(selectedProject.id, draftStatus);
    if (saved) setSelectedProject(null); // close modal, back to Projects page
  };

  return (
    <div className="projects-page">
      <style>{`
        .projects-page {
          --pr-border: #26354a;
          --pr-muted: #8fa2bc;
          display: flex;
          flex-direction: column;
          gap: 22px;
          width: 100%;
          min-width: 0;
          color: #edf3fb;
          font-family: "DM Sans", sans-serif;
        }

        .projects-page,
        .projects-page * {
          box-sizing: border-box;
        }

        .projects-page h1,
        .projects-page h2,
        .projects-page h3,
        .projects-page p {
          margin-top: 0;
        }

        .pr-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
        }

        .pr-breadcrumb {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 12px;
          color: #8fa2bc;
          font-size: 10px;
          font-weight: 650;
        }
        
        .pr-heading-content {
          min-width: 0;
        }

        .pr-eyebrow {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0 0 12px;
          color: #ff7900;
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 0.65px;
          line-height: 1.2;
          text-transform: uppercase;
        }

        .pr-eyebrow svg {
          display: block;
          width: 13px;
          height: 13px;
          flex-shrink: 0;
          color: #ff7900;
          stroke-width: 1.9;
        }

        .pr-heading {
          margin: 0;
          color: #f4f7fc;
          font-family: "Manrope", sans-serif;
          font-size: 34px;
          font-weight: 800;
          letter-spacing: -.8px;
        }

        .pr-empty .pr-primary-btn {
          min-height: 39px;
          padding: 9px 13px;
          gap: 7px;
          font-size: 10px;
          border-radius: 8px;
        }

        .pr-empty .pr-primary-btn svg {
          width: 15px;
          height: 15px;
          margin: 0;
        }

        .pr-subtitle {
          margin-top: 9px;
        }

        .pr-subtitle {
          max-width: 650px;
          margin: 9px 0 0;
          color: #91a4bd;
          font-size: 12px;
          line-height: 1.8;
        }

        .pr-primary-btn,
        .pr-secondary-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 41px;
          padding: 10px 15px;
          border: 1px solid transparent;
          border-radius: 9px;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          transition: .18s ease;
        }

        .pr-primary-btn {
          color: white;
          background: #f97316;
          border-color: #f97316;
        }

        .pr-primary-btn:hover {
          background: #ea690d;
          border-color: #ea690d;
        }

        .pr-primary-btn:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .pr-secondary-btn {
          color: #cbd5e1;
          background: #172337;
          border-color: #2a3a50;
        }

        .pr-secondary-btn:hover {
          background: #202e43;
          border-color: #41536c;
        }

        .pr-stats {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 13px;
        }

        .pr-stat {
          min-width: 0;
          padding: 17px;
          background: linear-gradient(145deg,#111b2a,#0d1522);
          border: 1px solid var(--pr-border);
          border-radius: 13px;
        }

        .pr-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .pr-stat-label {
          color: #91a4bd;
          font-size: 11px;
          font-weight: 650;
        }

        .pr-stat-icon {
          display: grid;
          flex: 0 0 38px;
          width: 38px;
          height: 38px;
          place-items: center;
          color: #fb923c;
          background: rgba(249,115,22,.1);
          border: 1px solid rgba(249,115,22,.2);
          border-radius: 10px;
        }

        .pr-stat-value {
          margin-top: 13px;
          color: #f4f7fc;
          font-family: "Manrope", sans-serif;
          font-size: 29px;
          font-weight: 800;
          line-height: 1.1;
        }

        .pr-stat-foot {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 9px;
          color: #8194ad;
          font-size: 10px;
        }

        .pr-stat-foot.good {
          color: #6ee7b7;
        }

        .pr-stat-foot.warning {
          color: #fdba74;
        }

        .pr-directory {
          min-width: 0;
          padding: 21px;
          background: linear-gradient(145deg,#111b2a,#0d1522);
          border: 1px solid var(--pr-border);
          border-radius: 14px;
        }

        .pr-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 19px;
        }

        .pr-section-heading h2 {
          margin: 0;
          color: #f1f5fb;
          font-family: "Manrope", sans-serif;
          font-size: 16px;
          font-weight: 800;
        }

        .pr-section-heading p {
          margin: 6px 0 0;
          color: #8fa2bc;
          font-size: 10px;
        }

        .pr-directory-count {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 10px;
          color: #b9c7d9;
          background: #172337;
          border: 1px solid #2a3a50;
          border-radius: 8px;
          font-size: 10px;
          white-space: nowrap;
        }

        .pr-filters {
          display: grid;
          grid-template-columns: minmax(0,1fr) 170px 190px;
          gap: 10px;
        }

        .pr-search {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          height: 42px;
          padding: 0 12px;
          color: #8496ad;
          background: #0b1320;
          border: 1px solid #344257;
          border-radius: 9px;
        }

        .pr-search input {
          width: 100%;
          min-width: 0;
          color: #e8eef7;
          background: transparent;
          border: 0;
          outline: 0;
          font-size: 11px;
        }

        .pr-search input::placeholder {
          color: #718198;
        }

        .pr-select-wrap {
          position: relative;
          display: block;
          min-width: 0;
        }

        .pr-select {
          width: 100%;
          height: 42px;
          padding: 0 34px 0 12px;
          appearance: none;
          color: #dce6f4;
          background: #0b1320;
          border: 1px solid #344257;
          border-radius: 9px;
          outline: none;
          font-size: 11px;
        }

        .pr-select-chevron {
          position: absolute;
          top: 13px;
          right: 11px;
          color: #8fa2bc;
          pointer-events: none;
        }

        .pr-results-line {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin: 14px 0;
          color: #8294ac;
          font-size: 10px;
        }

        .pr-clear-filters {
          padding: 5px 8px;
          color: #fb923c;
          background: transparent;
          border: 0;
          font-size: 10px;
          cursor: pointer;
        }

        .pr-project-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 13px;
        }

        .pr-project-card {
          min-width: 0;
          padding: 17px;
          background: #0c1523;
          border: 1px solid #26364b;
          border-radius: 12px;
          transition: border-color .18s ease, transform .18s ease;
        }

        .pr-project-card:hover {
          border-color: rgba(249,115,22,.4);
          transform: translateY(-2px);
        }

        .pr-project-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .pr-project-icon {
          display: grid;
          width: 42px;
          height: 42px;
          place-items: center;
          color: #fb923c;
          background: rgba(249,115,22,.1);
          border: 1px solid rgba(249,115,22,.2);
          border-radius: 11px;
        }

        .pr-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 9px;
          border: 1px solid #344257;
          border-radius: 20px;
          color: #cbd5e1;
          background: #172337;
          font-size: 9px;
          font-weight: 750;
        }

        .pr-status-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #94a3b8;
        }

        .pr-status.active {
          color: #6ee7b7;
          background: rgba(16,185,129,.08);
          border-color: rgba(52,211,153,.2);
        }

        .pr-status.active .pr-status-dot {
          background: #34d399;
        }

        .pr-status.planning {
          color: #93c5fd;
          background: rgba(59,130,246,.08);
          border-color: rgba(96,165,250,.2);
        }

        .pr-status.planning .pr-status-dot {
          background: #60a5fa;
        }

        .pr-status.completed {
          color: #a7f3d0;
          background: rgba(16,185,129,.08);
          border-color: rgba(52,211,153,.2);
        }

        .pr-status.completed .pr-status-dot {
          background: #34d399;
        }

        .pr-status.on-hold {
          color: #fdba74;
          background: rgba(249,115,22,.08);
          border-color: rgba(249,115,22,.2);
        }

        .pr-status.on-hold .pr-status-dot {
          background: #fb923c;
        }

        .pr-project-meta {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 15px;
          color: #8395ad;
          font-size: 9px;
        }

        .pr-meta-separator {
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #64748b;
        }

        .pr-project-name {
          margin: 9px 0 7px;
          color: #f1f5fb;
          font-family: "Manrope", sans-serif;
          font-size: 15px;
          font-weight: 800;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }

        .pr-project-location {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          margin: 0;
          color: #91a4bd;
          font-size: 10px;
          line-height: 1.7;
        }

        .pr-project-location svg {
          flex: 0 0 auto;
          margin-top: 1px;
          color: #fb923c;
        }

        .pr-progress-section {
          margin-top: 17px;
        }

        .pr-progress-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          color: #8fa2bc;
          font-size: 10px;
        }

        .pr-progress-heading strong {
          color: #e8eef7;
          font-size: 10px;
        }

        .pr-progress-track {
          height: 6px;
          margin-top: 8px;
          overflow: hidden;
          background: #263449;
          border-radius: 20px;
        }

        .pr-progress-fill {
          height: 100%;
          background: linear-gradient(90deg,#f97316,#fb923c);
          border-radius: inherit;
        }

        .pr-project-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-top: 16px;
          padding-top: 13px;
          border-top: 1px solid #263449;
        }

        .pr-project-footer span {
          color: #8194ad;
          font-size: 9px;
        }

        .pr-card-actions {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .pr-card-action {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 7px 9px;
          color: #cbd5e1;
          background: #172337;
          border: 1px solid #2a3a50;
          border-radius: 7px;
          font-size: 9px;
          font-weight: 700;
          cursor: pointer;
        }

        .pr-card-action:hover {
          color: #fdba74;
          border-color: rgba(249,115,22,.4);
        }

        .pr-empty {
          grid-column: 1 / -1;
          width: 100%;
          min-height: 280px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 35px 20px;
          margin: 0 auto;
          color: #8194ad;
        }

        .pr-empty svg {
          width: 30px;
          height: 30px;
          margin-bottom: 15px;
          color: #fb923c;
        }

        .pr-empty h3 {
          margin: 0 0 8px;
          color: #e8eef7;
          font-size: 15px;
          font-weight: 750;
        }

        .pr-empty p {
          max-width: 360px;
          margin: 0 auto 14px;
          color: #8194ad;
          font-size: 11px;
          line-height: 1.7;
        }

        .pr-overlay {
          position: fixed;
          z-index: 1000;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 22px;
          background: rgba(2,6,13,.78);
          backdrop-filter: blur(7px);
        }

        .pr-modal {
          width: min(760px,100%);
          max-height: min(90vh,900px);
          overflow-y: auto;
          padding: 24px;
          color: #e8eef7;
          background: #111b2a;
          border: 1px solid #344257;
          border-radius: 15px;
          box-shadow: 0 25px 80px rgba(0,0,0,.45);
        }

        .pr-modal-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 22px;
        }

        .pr-modal-header h2 {
          margin: 0;
          color: #f4f7fc;
          font-family: "Manrope", sans-serif;
          font-size: 19px;
          font-weight: 800;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .pr-modal-header p {
          margin: 7px 0 0;
          color: #93a1b5;
          font-size: 11px;
          line-height: 1.7;
        }

        .pr-close-btn {
          display: grid;
          flex: 0 0 35px;
          width: 35px;
          height: 35px;
          place-items: center;
          color: #a8b5c8;
          background: #192538;
          border: 1px solid #344257;
          border-radius: 9px;
          cursor: pointer;
        }

        .pr-close-btn:hover {
          color: white;
          border-color: rgba(249,115,22,.5);
        }

        .pr-form-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 17px;
        }

        .pr-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 0;
          color: #c6d1df;
          font-size: 11px;
          font-weight: 650;
        }

        .pr-field.full {
          grid-column: 1 / -1;
        }

        .pr-form-control {
          width: 100%;
          min-width: 0;
          height: 42px;
          padding: 0 12px;
          color: #e8eef7;
          background: #0b1320;
          border: 1px solid #344257;
          border-radius: 9px;
          outline: none;
          font-size: 11px;
        }

        .pr-form-control:focus {
          border-color: #f97316;
          box-shadow: 0 0 0 3px rgba(249,115,22,.09);
        }

        .pr-form-control::placeholder {
          color: #718198;
        }

        .pr-form-control[type="date"] {
          color-scheme: dark;
        }

        .pr-form-error {
          grid-column: 1 / -1;
          margin: 0;
          padding: 10px 12px;
          color: #fda4af;
          background: rgba(244,63,94,.08);
          border: 1px solid rgba(244,63,94,.2);
          border-radius: 8px;
          font-size: 11px;
          line-height: 1.6;
        }

        .pr-required {
          color: #fb7185;
          font-weight: 800;
        }

        .pr-optional-note {
          color: #8fa2bc;
          font-size: 9px;
          font-weight: 500;
        }

        .pr-form-section {
          grid-column: 1 / -1;
          margin-top: 5px;
          padding-bottom: 10px;
          border-bottom: 1px solid #29384d;
        }

        .pr-form-section-title {
          margin: 0;
          color: #fb923c;
          font-family: "Manrope", sans-serif;
          font-size: 12px;
          font-weight: 800;
        }

        .pr-form-section-description {
          margin: 5px 0 0;
          color: #8194ad;
          font-size: 10px;
          font-weight: 400;
        }

        .pr-modal-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 10px;
          grid-column: 1 / -1;
          padding-top: 6px;
        }

        .pr-detail-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 12px;
          margin: 20px 0;
        }

        .pr-detail-item {
          min-width: 0;
          padding: 13px;
          background: #0b1320;
          border: 1px solid var(--pr-border);
          border-radius: 10px;
        }

        .pr-detail-label {
          color: #8191a7;
          font-size: 10px;
          line-height: 1.6;
        }

        .pr-detail-value {
          margin-top: 6px;
          color: #e8eef7;
          font-size: 12px;
          font-weight: 700;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .pr-detail-location {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin: 15px 0;
          color: #a8b5c8;
          font-size: 11px;
          line-height: 1.7;
        }

        .pr-detail-location svg {
          flex-shrink: 0;
          margin-top: 2px;
          color: #fb9a50;
        }

        .pr-status-field {
          margin-top: 18px;
        }

        .pr-modal-link {
          width: 100%;
          margin-top: 18px;
        }

        .pr-card-actions {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .pr-icon-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          color: #aebed2;
          background: #172337;
          border: 1px solid #344257;
          border-radius: 7px;
          cursor: pointer;
          transition: .18s ease;
        }

        .pr-icon-action:hover {
          color: #fb923c;
          border-color: #f97316;
        }

        .pr-icon-action.delete:hover {
          color: #fb7185;
          border-color: #f43f5e;
        }

        @media (max-width: 1150px) {
          .pr-stats {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .pr-filters {
            grid-template-columns: minmax(0,1fr) 160px 180px;
          }
        }

        @media (max-width: 850px) {
          .pr-project-grid {
            grid-template-columns: minmax(0,1fr);
          }

          .pr-filters {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .pr-search {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 600px) {
          .projects-page {
            gap: 18px;
          }

          .pr-header {
            flex-direction: column;
          }

          .pr-header > .pr-primary-btn {
            width: 100%;
          }

          .pr-stats {
            gap: 10px;
          }

          .pr-stat {
            padding: 14px;
          }

          .pr-stat-icon {
            flex-basis: 32px;
            width: 32px;
            height: 32px;
          }

          .pr-stat-icon svg {
            width: 17px;
            height: 17px;
          }

          .pr-stat-label {
            font-size: 10px;
          }

          .pr-stat-value {
            font-size: 25px;
          }

          .pr-directory {
            padding: 16px;
          }

          .pr-section-heading {
            align-items: flex-start;
          }

          .pr-directory-count {
            font-size: 9px;
          }

          .pr-filters {
            grid-template-columns: minmax(0,1fr);
          }

          .pr-search {
            grid-column: auto;
          }

          .pr-form-grid,
          .pr-detail-grid {
            grid-template-columns: minmax(0,1fr);
          }

          .pr-field.full,
          .pr-form-error,
          .pr-modal-actions {
            grid-column: auto;
          }

          .pr-modal {
            padding: 19px;
          }

          .pr-overlay {
            padding: 12px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .projects-page *,
          .projects-page *::before,
          .projects-page *::after {
            transition: none !important;
          }
        }

        .pr-detail-heading {
          width: 100%;
          flex: 1;
          min-width: 0;
        }

        .pr-detail-subrow {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: calc(100% + 45px);
          gap: 12px;
          margin-top: 8px;
          margin-bottom: 14px;
          box-sizing: border-box;
        }

        .pr-detail-subrow p {
          margin: 0;
          color: #93a1b5;
          font-size: 11px;
          line-height: 1.7;
          flex: 1;
          min-width: 0;
        }

        .pr-detail-subrow .pr-edit-btn {
          flex-shrink: 0;
          margin: 0;
          position: static;
          cursor: pointer;
        }

        .pr-detail-subrow .pr-edit-btn:hover {
          background: rgba(249, 115, 22, .18);
          border-color: #f97316;
          transform: translateY(-2px);
        }

        @media (max-width: 480px) {
          .pr-detail-subrow {
            align-items: flex-start;
            flex-wrap: wrap;
          }
        }
      `}</style>

      <style>{`
        .pr-project-metrics {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 8px;
          margin-top: 16px;
          padding: 12px 0;
          border-top: 1px solid #263449;
          border-bottom: 1px solid #263449;
        }

        .pr-metric-value {
          color: #f1f5fb;
          font-size: 14px;
          font-weight: 800;
        }

        .pr-metric-label {
          margin-top: 4px;
          color: #8194ad;
          font-size: 9px;
        }

        .pr-project-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-top: 13px;
        }

        .pr-risk {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 10px;
          font-weight: 750;
        }

        .pr-risk.high { color: #fb7185; }
        .pr-risk.medium { color: #fbbf24; }
        .pr-risk.low { color: #6ee7b7; }

        .pr-detail-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 10px;
          color: #fdba74;
          background: #172337;
          border: 1px solid #344257;
          border-radius: 7px;
          font-size: 10px;
          cursor: pointer;
        }

        .pr-quick-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 13px;
        }

        .pr-quick-card {
          display: flex;
          gap: 14px;
          padding: 18px;
          color: inherit;
          text-decoration: none;
          background: #111b2a;
          border: 1px solid #26354a;
          border-radius: 12px;
        }

        .pr-quick-icon {
          display: grid;
          flex: 0 0 42px;
          width: 42px;
          height: 42px;
          place-items: center;
          color: #fb923c;
          background: rgba(249,115,22,.1);
          border-radius: 10px;
        }

        .pr-quick-copy h3 {
          margin: 0 0 7px;
          color: #f1f5fb;
          font-size: 13px;
        }

        .pr-quick-copy p {
          margin: 0 0 10px;
          color: #91a4bd;
          font-size: 10px;
          line-height: 1.7;
        }

        .pr-quick-copy span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #fb923c;
          font-size: 10px;
          font-weight: 700;
        }

        .pr-demo-note {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #8194ad;
          font-size: 10px;
        }

        .pr-textarea {
          min-height: 90px;
          height: auto;
          padding: 11px 12px;
          resize: vertical;
        }

        @media (max-width: 600px) {
          .pr-quick-grid {
            grid-template-columns: minmax(0,1fr);
          }
        }

        .pr-field-label {
          display: inline;
          color: #c6d1df;
          font-size: 11px;
          font-weight: 650;
        }

        .pr-field-label .pr-required {
          display: inline;
          margin-left: 3px;
          color: #fb7185;
          font-weight: 800;
        }
        
        .pr-detail-heading {
          flex: 1;
          min-width: 0;
        }

        .pr-detail-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          gap: 14px;
          margin-top: 9px;
        }

        .pr-detail-title-row h2 {
          margin: 0 !important;
          flex: 1;
          min-width: 0;
        }

        .pr-edit-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 36px;
          padding: 8px 13px;
          color: #fbbf87;
          background: rgba(249, 115, 22, .09);
          border: 1px solid rgba(249, 115, 22, .3);
          border-radius: 8px;
          font-size: 11px;
          font-weight: 750;
          white-space: nowrap;
          cursor: pointer;
          transition: all .2s ease;
        }

        .pr-edit-btn:hover {
          background: rgba(249, 115, 22, .18);
          border-color: #f97316;
          transform: translateY(-2px);
        }

        .pr-detail-actions {
          display: flex;
          align-items: stretch;
          gap: 12px;
          width: 100%;
          margin-top: 16px;
        }

        .pr-detail-actions > * {
          flex: 1 1 0;
          width: 50%;
          min-width: 0;
        }

        .pr-delete-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          min-height: 41px;
          padding: 10px 15px;
          color: #fca5a5;
          background: rgba(239, 68, 68, .08);
          border: 1px solid rgba(239, 68, 68, .3);
          border-radius: 9px !important;
          font-size: 11px;
          font-weight: 750;
          line-height: 1.2;
          cursor: pointer;
          transition: background .18s ease, border-color .18s ease,
            transform .18s ease;
          box-sizing: border-box;
        }

        .pr-delete-btn:hover {
          background: rgba(239, 68, 68, .17);
          border-color: rgba(239, 68, 68, .55);
        }

        .pr-detail-actions .pr-modal-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-top: 0;
        }

        @media (max-width: 480px) {
          .pr-detail-title-row {
            align-items: flex-start;
            flex-wrap: wrap;
          }

          .pr-detail-actions {
            gap: 8px;
          }

          .pr-detail-actions > * {
            padding-left: 7px;
            padding-right: 7px;
            font-size: 10px;
          }
        }

        .projects-page button {
          cursor: pointer;
          transition: transform .18s ease, background .18s ease,
            border-color .18s ease, box-shadow .18s ease;
        }

        .projects-page button:not(:disabled):hover {
          transform: translateY(-2px);
        }

        .projects-page button:not(:disabled):active {
          transform: translateY(0) scale(.97);
        }

        .projects-page button:disabled {
          cursor: not-allowed;
          opacity: .6;
        }

        .pr-detail-subrow {
          margin-bottom: 0 !important;
          padding-bottom: 0 !important;
        }

        .pr-detail-grid {
          margin-top: 0 !important;
          transform: translateY(-14px);
        }
      `}</style>

      {/* Page heading */}
      <header className="pr-header">
        <div className="pr-heading-content">
          <div className="pr-eyebrow">
            <ShieldCheck
              size={13}
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span>CONSTRUCTION SAFETY INTELLIGENCE</span>
          </div>

          <h1 className="pr-heading">Projects &amp; Sites</h1>

          <p className="pr-subtitle">
            Manage construction projects, monitor site activity, and keep safety
            risks visible across your workspace.
          </p>
        </div>

        <button
          type="button"
          className="pr-primary-btn pr-add-project-btn"
          onClick={openProjectForm}
        >
          <Plus size={16} />
          Add Project
        </button>
      </header>

      {/* Summary statistics */}
      <section className="pr-stats">
        <article className="pr-stat">
          <div className="pr-stat-top">
            <span className="pr-stat-label">Total Projects</span>
            <span className="pr-stat-icon">
              <Building2 size={19} />
            </span>
          </div>
          <div className="pr-stat-value">{projects.length}</div>
          <div className="pr-stat-foot">
            <Activity size={14} />
            Across your workspace
          </div>
        </article>

        <article className="pr-stat">
          <div className="pr-stat-top">
            <span className="pr-stat-label">Active Projects</span>
            <span className="pr-stat-icon">
              <HardHat size={19} />
            </span>
          </div>
          <div className="pr-stat-value">{activeProjects}</div>
          <div className="pr-stat-foot good">
            <CheckCircle2 size={14} />
            Currently active
          </div>
        </article>

        <article className="pr-stat">
          <div className="pr-stat-top">
            <span className="pr-stat-label">Active Site Workers</span>
            <span className="pr-stat-icon">
              <Users size={19} />
            </span>
          </div>
          <div className="pr-stat-value">
            {totalWorkers.toLocaleString()}
          </div>
          <div className="pr-stat-foot">
            <Users size={14} />
            Across active projects
          </div>
        </article>

        <article className="pr-stat">
          <div className="pr-stat-top">
            <span className="pr-stat-label">Open Site Risks</span>
            <span className="pr-stat-icon">
              <ShieldAlert size={19} />
            </span>
          </div>
          <div className="pr-stat-value">{totalRisks}</div>
          <div className="pr-stat-foot warning">
            <ShieldAlert size={14} />
            Outstanding risks
          </div>
        </article>
      </section>

      {/* Project directory */}
      <section className="pr-directory">
        <div className="pr-section-heading">
          <div>
            <h2>Project Directory</h2>
            <p>Search, filter, and manage your construction sites.</p>
          </div>

          <span className="pr-directory-count">
            <Building2 size={14} />
            {filteredProjects.length} projects
          </span>
        </div>

        <div className="pr-filters">
          <label className="pr-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects, locations..."
              aria-label="Search projects"
            />
          </label>

          <label className="pr-select-wrap">
            <select
              className="pr-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter projects by status"
            >
              <option value="All">All statuses</option>
              <option value="Planning">Planning</option>
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
              <option value="On Hold">On Hold</option>
            </select>
            <ChevronDown className="pr-select-chevron" size={15} />
          </label>

          <label className="pr-select-wrap">
            <select
              className="pr-select"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label="Filter projects by type"
            >
              <option value="All">All project types</option>
              <option value="Commercial">Commercial</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Residential">Residential</option>
              <option value="Industrial">Industrial</option>
              <option value="Road/Highway">Road/Highway</option>
              <option value="Institutional">Institutional</option>
            </select>
            <ChevronDown className="pr-select-chevron" size={15} />
          </label>
        </div>

        <div className="pr-results-line">
          <span>
            Showing {filteredProjects.length} of {projects.length} projects
          </span>

          {(search || statusFilter !== "All" || typeFilter !== "All") && (
            <button
              type="button"
              className="pr-clear-filters"
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
                setTypeFilter("All");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {loadError && !selectedProject && (
          <p className="pr-form-error" role="alert">
            {loadError}
          </p>
        )}

        {loading ? (
          <div className="pr-empty">
            <Activity size={28} />
            <h3>Loading projects...</h3>
            <p>Retrieving project records from your workspace.</p>
          </div>
        ) : (
          <div className="pr-project-grid">
            {filteredProjects.map((project) => (
              <article className="pr-project-card" key={project.id}>
                <div className="pr-project-top">
                  <div className="pr-project-icon">
                    <Building2 size={22} />
                  </div>

                  <span
                    className={`pr-status ${
                      statusClass[project.status] || "on-hold"
                    }`}
                  >
                    <span className="pr-status-dot" />
                    {project.status}
                  </span>
                </div>

                <div className="pr-project-meta">
                  <span>{project.id}</span>
                  <span className="pr-meta-separator" />
                  <span>{project.type}</span>
                </div>

                <h3 className="pr-project-name">{project.name}</h3>

                <p className="pr-project-location">
                  <MapPin size={14} />
                  {project.location}
                </p>

                <div className="pr-progress-section">
                  <div className="pr-progress-heading">
                    <span>Project progress</span>
                    <strong>{project.progress}%</strong>
                  </div>

                  <div
                    className="pr-progress-track"
                    role="progressbar"
                    aria-label={`${project.name} completion`}
                    aria-valuenow={project.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="pr-progress-fill"
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </div>

                <div className="pr-project-metrics">
                  <div className="pr-metric">
                    <div className="pr-metric-value">{project.workers}</div>
                    <div className="pr-metric-label">Site workers</div>
                  </div>

                  <div className="pr-metric">
                    <div className="pr-metric-value">{project.inspections}</div>
                    <div className="pr-metric-label">Inspections</div>
                  </div>

                  <div className="pr-metric">
                    <div className="pr-metric-value">{project.openRisks}</div>
                    <div className="pr-metric-label">Open risks</div>
                  </div>
                </div>

                <div className="pr-project-footer">
                  <span
                    className={`pr-risk ${
                      riskClass[project.risk] || "low"
                    }`}
                  >
                    <ShieldAlert size={13} />
                    {project.risk} risk
                  </span>

                  <button
                    type="button"
                    className="pr-detail-btn"
                    onClick={() => openProjectDetails(project)}
                  >
                    View details
                    <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            ))}

            {filteredProjects.length === 0 && (
              <div className="pr-empty">
                <Search size={30} />

                <h3>No Projects Found</h3>

                <p>
                  No construction projects have been added yet.
                  Create your first project to start managing site safety.
                </p>

                <button
                  type="button"
                  className="pr-primary-btn"
                  onClick={openProjectForm}
                >
                  <Plus size={15} />
                  Create Your First Project
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section className="pr-quick-grid">
        <Link to="/dashboard/safety-check" className="pr-quick-card">
          <div className="pr-quick-icon">
            <ClipboardList size={22} />
          </div>
          <div className="pr-quick-copy">
            <h3>Run Site Inspection</h3>
            <p>
              Review a site's safety conditions and record inspection
              findings.
            </p>
            <span>
              Start inspection <ArrowRight size={14} />
            </span>
          </div>
        </Link>

        <Link to="/dashboard/site-risks" className="pr-quick-card">
          <div className="pr-quick-icon">
            <ShieldAlert size={22} />
          </div>
          <div className="pr-quick-copy">
            <h3>Monitor Site Risks</h3>
            <p>
              Review identified hazards and follow up on corrective
              actions.
            </p>
            <span>
              View risks <ArrowRight size={14} />
            </span>
          </div>
        </Link>
      </section>

      <p className="pr-demo-note">
        <Activity size={13} />
        {loadError
          ? "Some data could not be loaded from the backend."
          : "Project records and changes are managed through your backend."}
      </p>

      {/* Add / edit project dialog */}
      {showForm && (
        <div
          className="pr-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProjectForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pr-form-title"
            className="pr-modal"
          >
            <div className="pr-modal-header">
              <div>
                <h2 id="pr-form-title">{editingProject ? "Edit Project" : "Add New Project"}</h2>
                <p>
                  {editingProject
                    ? "Update the project details and save your changes."
                    : "Enter the essential details for your construction site."}
                </p>
              </div>

              <button
                type="button"
                className="pr-close-btn"
                onClick={closeProjectForm}
                disabled={saving}
                aria-label="Close project form"
              >
                <X size={17} />
              </button>
            </div>

            <form className="pr-form-grid" onSubmit={handleProjectSubmit}>
              <div className="pr-form-section">
                <h3 className="pr-form-section-title">
                  1. Project Information
                </h3>
              </div>

              <label className="pr-field">
                <span className="pr-field-label">
                  Project Name <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.name}
                  onChange={(event) => updateForm("name", event.target.value)}
                  placeholder="Enter project name"
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  Project Code <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.projectCode}
                  onChange={(event) =>
                    updateForm("projectCode", event.target.value)
                  }
                  placeholder="e.g. CS-MUM-001"
                  required
                />
              </label>

              <label className="pr-field full">
                <span className="pr-field-label">
                  Description <span className="pr-required">*</span>
                </span>
                <textarea
                  className="pr-form-control pr-textarea"
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="Describe the project scope and construction work"
                  required
                />
              </label>

              <div className="pr-form-section">
                <h3 className="pr-form-section-title">
                  2. Project Details
                </h3>
              </div>

              <label className="pr-field">
                <span className="pr-field-label">
                  Construction Type <span className="pr-required">*</span>
                </span>
                <select
                  className="pr-form-control"
                  value={form.type}
                  onChange={(event) => updateForm("type", event.target.value)}
                  required
                >
                  <option value="Residential">Residential</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Road/Highway">Road/Highway</option>
                  <option value="Industrial">Industrial</option>
                  <option value="Infrastructure">Infrastructure</option>
                  <option value="Institutional">Institutional</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  Project Manager <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.manager}
                  onChange={(event) =>
                    updateForm("manager", event.target.value)
                  }
                  placeholder="Enter project manager name"
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  Number of Workers <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  type="number"
                  min="1"
                  step="1"
                  value={form.workers}
                  onChange={(event) =>
                    updateForm("workers", event.target.value)
                  }
                  required
                />
              </label>

              <div className="pr-form-section">
                <h3 className="pr-form-section-title">
                  3. Site Address
                </h3>
              </div>

              <label className="pr-field full">
                <span className="pr-field-label">
                  Site Address <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.siteAddress}
                  onChange={(event) =>
                    updateForm("siteAddress", event.target.value)
                  }
                  placeholder="Building, street, area"
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  City <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.city}
                  onChange={(event) => updateForm("city", event.target.value)}
                  placeholder="Enter city"
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  State <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  value={form.state}
                  onChange={(event) => updateForm("state", event.target.value)}
                  placeholder="Enter state"
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  PIN Code <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  type="text"
                  name="pinCode"
                  value={form.pinCode}
                  onChange={(event) =>
                    updateForm(
                      "pinCode",
                      event.target.value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  maxLength={6}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  placeholder="Enter 6-digit PIN"
                  required
                />
              </label>

              <div className="pr-form-section">
                <h3 className="pr-form-section-title">
                  4. Project Timeline
                </h3>
              </div>

              <label className="pr-field">
                <span className="pr-field-label">
                  Project Status <span className="pr-required">*</span>
                </span>
                <select
                  className="pr-form-control"
                  value={form.status}
                  onChange={(event) =>
                    updateForm("status", event.target.value)
                  }
                  required
                >
                  <option value="Planning">Planning</option>
                  <option value="Active">Active</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  Start Date <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  type="date"
                  value={form.startDate}
                  onChange={(event) =>
                    updateForm("startDate", event.target.value)
                  }
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">
                  Expected Completion Date <span className="pr-required">*</span>
                </span>
                <input
                  className="pr-form-control"
                  type="date"
                  min={form.startDate || undefined}
                  value={form.dueDate}
                  onChange={(event) =>
                    updateForm("dueDate", event.target.value)
                  }
                  required
                />
              </label>

              <label className="pr-field">
                <span className="pr-field-label">Progress (%)</span>
                <input
                  className="pr-form-control"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.progress}
                  onChange={(event) => updateForm("progress", event.target.value)}
                />
              </label>

              <div className="pr-form-section">
                <h3 className="pr-form-section-title">
                  5. Financial Information
                </h3>
              </div>

              <label className="pr-field">
                Project Budget (INR){" "}
                <span className="pr-optional-note">Optional</span>
                <input
                  className="pr-form-control"
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.budget}
                  onChange={(event) =>
                    updateForm("budget", event.target.value)
                  }
                  placeholder="Enter budget (optional)"
                />
              </label>

              {formError && (
                <p className="pr-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="pr-modal-actions">
                <button
                  type="button"
                  className="pr-secondary-btn"
                  onClick={closeProjectForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="pr-primary-btn"
                  disabled={saving}
                >
                  <Plus size={16} />
                  {saving ? "Saving..." : editingProject ? "Save Changes" : "Create Project"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Project details dialog */}
      {selectedProject && (
        <div
          className="pr-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedProject(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pr-detail-title"
            className="pr-modal"
          >
            <div className="pr-modal-header">
              <div className="pr-detail-heading">
                <div className="pr-project-meta" style={{ marginTop: 0 }}>
                  <span>{selectedProject.id}</span>
                  <span className="pr-meta-separator" />
                  <span>{selectedProject.type}</span>
                </div>

                <div className="pr-detail-title-row">
                  <h2 id="pr-detail-title">{selectedProject.name}</h2>
                </div>

                <div className="pr-detail-subrow">
                  <p>Project information and site status.</p>

                  <button
                    type="button"
                    className="pr-edit-btn"
                    onClick={() => openEditProject(selectedProject)}
                  >
                    <Pencil size={14} />
                    Edit Project
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="pr-close-btn"
                onClick={() => setSelectedProject(null)}
                aria-label="Close project details"
              >
                <X size={17} />
              </button>
            </div>

            <div className="pr-detail-grid">
              <div className="pr-detail-item">
                <div className="pr-detail-label">Project Code</div>
                <div className="pr-detail-value">
                  {selectedProject.projectCode || "Not set"}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Description</div>
                <div className="pr-detail-value">
                  {selectedProject.description || NOT_PROVIDED}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Site Address</div>
                <div className="pr-detail-value">
                  {selectedProject.siteAddress || NOT_PROVIDED}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">City / State / PIN</div>
                <div className="pr-detail-value">
                  {[selectedProject.city, selectedProject.state, selectedProject.pinCode]
                    .filter(Boolean)
                    .join(", ") || NOT_PROVIDED}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Project manager</div>
                <div className="pr-detail-value">
                  {selectedProject.manager}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Site workers</div>
                <div className="pr-detail-value">
                  {selectedProject.workers}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Start date</div>
                <div className="pr-detail-value">
                  <CalendarDays
                    size={13}
                    style={{
                      display: "inline",
                      marginRight: 6,
                      color: "#fb9a50",
                    }}
                  />
                  {selectedProject.startDate}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Target completion</div>
                <div className="pr-detail-value">
                  <Clock3
                    size={13}
                    style={{
                      display: "inline",
                      marginRight: 6,
                      color: "#fb9a50",
                    }}
                  />
                  {selectedProject.dueDate}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Inspections</div>
                <div className="pr-detail-value">
                  {selectedProject.inspections}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Open risks</div>
                <div className="pr-detail-value">
                  {selectedProject.openRisks}
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Project progress</div>
                <div className="pr-detail-value">
                  <TrendingUp
                    size={13}
                    style={{
                      display: "inline",
                      marginRight: 6,
                      color: "#fb9a50",
                    }}
                  />
                  {selectedProject.progress}%
                </div>
              </div>

              <div className="pr-detail-item">
                <div className="pr-detail-label">Site risk level</div>
                <div className="pr-detail-value">
                  <span
                    className={`pr-risk ${
                      riskClass[selectedProject.risk] || "low"
                    }`}
                  >
                    {selectedProject.risk} risk
                  </span>
                </div>
              </div>

              {selectedProject.budget != null && (
                <div className="pr-detail-item">
                  <div className="pr-detail-label">Project Budget</div>
                  <div className="pr-detail-value">
                    {formatCurrency(selectedProject.budget)}
                  </div>
                </div>
              )}
            </div>

            <label className="pr-field pr-status-field">
              Project status
              <select
                className="pr-form-control"
                value={draftStatus}
                disabled={saving}
                onChange={(event) => setDraftStatus(event.target.value)}
              >
                <option>Planning</option>
                <option>Active</option>
                <option>On Hold</option>
                <option>Completed</option>
              </select>
            </label>

            {loadError && (
              <p className="pr-form-error" role="alert" style={{ marginTop: 12 }}>
                {loadError}
              </p>
            )}

            <div className="pr-detail-actions">
              <button
                type="button"
                className="pr-delete-btn"
                onClick={deleteSelectedProject}
                disabled={saving}
              >
                <Trash2 size={15} />
                Delete Project
              </button>

              <button
                type="button"
                className="pr-primary-btn pr-modal-link"
                onClick={handleSaveDetails}
                disabled={saving}
              >
                {saving ? "Saving..." : "Submit"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}