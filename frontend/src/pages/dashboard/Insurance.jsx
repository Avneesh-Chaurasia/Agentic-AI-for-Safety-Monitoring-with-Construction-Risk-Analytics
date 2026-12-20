import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck,
  FileText,
  Building2,
  LockKeyhole,
  Plus,
  Pencil,
  Download,
  X,
  ClipboardCheck,
  Wallet,
  Clock3,
  Trash2,
} from "lucide-react";


const API_BASE_URL = (
  import.meta.env.VITE_AUTH_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const getAuthToken = () =>
  localStorage.getItem("constructsafe_access_token") ||
  sessionStorage.getItem("constructsafe_access_token");

async function request(path, method = "GET", body) {
  const token = getAuthToken();
  if (!token) {
    const err = new Error("Your session has expired. Please sign in again.");
    err.status = 401;
    throw err;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join("; ")
      : data.detail;
    const err = new Error(detail || data.message || `Request failed (${response.status}).`);
    err.status = response.status;
    throw err;
  }
  return data;
}

const canFallback = (e) => !e.status || e.status === 404 || e.status === 405;

const getArray = (data, keys = []) => {
  if (Array.isArray(data)) return data;

  if (!data || typeof data !== "object") return [];

  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
  }

  for (const key of keys) {
    if (data[key] && typeof data[key] === "object") {
      const nested = getArray(data[key], keys);
      if (nested.length > 0) return nested;
    }
  }

  return [];
};

const localKey = (kind) => `constructsafe_insurance_${kind}_v3`;

const readLocal = (kind) => {
  try {
    return JSON.parse(localStorage.getItem(localKey(kind)) || "[]");
  } catch {
    return [];
  }
};

const writeLocal = (kind, items) => {
  try {
    localStorage.setItem(localKey(kind), JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
};

const policyDisplayName = (policy) =>
  policy?.name ||
  policy?.policy_name ||
  policy?.title ||
  policy?.policy_code ||
  policy?.policy_number ||
  `Policy #${policy?.id ?? ""}`;

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;

  const normalized = String(value).trim().toLowerCase();

  if (["true", "1", "yes"].includes(normalized)) return true;
  if (["false", "0", "no", ""].includes(normalized)) return false;

  return fallback;
};

const normalizeInsurancePolicy = (policy) => {
  const archived = parseBoolean(
    policy.archived,
    policy.is_active !== undefined
      ? !parseBoolean(policy.is_active, true)
      : false
  );

  return {
    ...policy,
    id: policy.id,
    project_id: policy.project_id ?? null,
    name:
      policy.name ||
      policy.policy_name ||
      policy.title ||
      "",
    policy_number:
      policy.policy_number ||
      policy.policy_code ||
      "",
    insurer: policy.insurer || "",
    coverage_type: policy.coverage_type || "",
    expiry_date: policy.expiry_date
      ? String(policy.expiry_date).slice(0, 10)
      : "",
    coverage_amount: policy.coverage_amount ?? null,
    premium: policy.premium ?? null,
    archived,
  };
};

async function listKind(kind) {
  try {
    const data = await request(`/api/insurance/${kind}/`);

    const items = getArray(data, [
      kind,
      "items",
      "data",
      "results",
    ]);

    // Do not silently interpret an unexpected policy response as
    // an empty policy database.
    if (kind === "policies" && !Array.isArray(data) && items.length === 0) {
      const hasEmptyCollection =
        Array.isArray(data?.policies) ||
        Array.isArray(data?.items) ||
        Array.isArray(data?.data) ||
        Array.isArray(data?.results) ||
        Array.isArray(data?.data?.policies);

      if (!hasEmptyCollection) {
        throw new Error(
          "The insurance policies API returned an unexpected response format."
        );
      }
    }

    return {
      items:
        kind === "policies"
          ? items.map(normalizeInsurancePolicy)
          : items,
      local: false,
      error: "",
    };
  } catch (error) {
    // Policies must come from the backend. Do not silently show
    // local-storage policies as if they were backend records.
    if (kind === "policies") {
      return {
        items: [],
        local: false,
        error: `Insurance policies could not be loaded: ${error.message}`,
      };
    }

    if (canFallback(error)) {
      return {
        items: readLocal(kind),
        local: true,
        error: "",
      };
    }

    return {
      items: [],
      local: false,
      error: `${kind}: ${error.message}`,
    };
  }
}

const singularKind = {
  policies: "policy",
  cases: "case",
};

async function createItem(kind, payload) {
  try {
    const data = await request(
      `/api/insurance/${kind}/`,
      "POST",
      payload
    );

    const responseKey =
      kind === "policies" ? "policy" : "case";

    return data?.[responseKey] ?? data;
  } catch (error) {
    // Never silently save insurance policies only in local storage.
    if (kind === "policies" || !canFallback(error)) {
      throw error;
    }

    const item = {
      ...payload,
      id: `local-${Date.now()}`,
      created_at: new Date().toISOString(),
    };

    writeLocal(kind, [item, ...readLocal(kind)]);
    return item;
  }
}

async function updateItem(kind, id, payload) {
  if (String(id).startsWith("local-")) {
    if (kind === "policies") {
      throw new Error(
        "This policy is stored locally and cannot be updated as a backend policy. Reload the backend policy list."
      );
    }

    writeLocal(
      kind,
      readLocal(kind).map((item) =>
        String(item.id) === String(id)
          ? { ...item, ...payload, id: item.id }
          : item
      )
    );
    return;
  }

  await request(
    `/api/insurance/${kind}/${id}`,
    "PUT",
    payload
  );
}

async function deleteItem(kind, id) {
  if (String(id).startsWith("local-")) {
    if (kind === "policies") {
      throw new Error(
        "This local policy cannot be deleted through the backend."
      );
    }

    writeLocal(
      kind,
      readLocal(kind).filter(
        (item) => String(item.id) !== String(id)
      )
    );
    return;
  }

  await request(`/api/insurance/${kind}/${id}`, "DELETE");
}

/* ------------------------------------------------------------------ */
/* Constants and helpers                                               */
/* ------------------------------------------------------------------ */

const CASE_TYPES = [
  { value: "injury", label: "Injury" },
  { value: "property", label: "Property damage" },
  { value: "near_miss", label: "Near miss" },
  { value: "expense", label: "Insurance expense" },
  { value: "policy_update", label: "Policy update" },
];

const SEVERITIES = [
  { value: "first_aid", label: "First aid only" },
  { value: "medical", label: "Medical treatment" },
  { value: "lost_time", label: "Lost-time injury" },
  { value: "disability", label: "Permanent disability" },
  { value: "fatality", label: "Fatality" },
  { value: "unsure", label: "Not sure" },
];

const INJURY_TYPES = ["Fall from height", "Struck by object", "Cut or laceration", "Electrical shock", "Crush or caught in", "Burn", "Other", "Not sure"];

const CLAIM_STATUS = [
  { value: "not_filed", label: "Not filed", tone: "unknown" },
  { value: "filed", label: "Filed", tone: "medium" },
  { value: "in_review", label: "In review", tone: "medium" },
  { value: "approved", label: "Approved", tone: "low" },
  { value: "paid", label: "Paid", tone: "low" },
  { value: "rejected", label: "Rejected", tone: "high" },
  { value: "unsure", label: "Not sure", tone: "unknown" },
];

const SUBMITTED_STATUSES = ["filed", "in_review", "approved", "paid", "rejected"];
const COVERAGE_TYPES = ["Contractor's all risk", "Workers' compensation", "Group personal accident", "Public liability", "Equipment and machinery", "Other"];
const CASE_NUMBERS = ["estimated_claim", "actual_expense", "insurer_paid", "company_paid", "workdays_lost", "hazard_count"];

const labelOf = (list, value, fallback = "Not provided") => list.find((i) => i.value === value)?.label || fallback;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

const toNum = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const idVal = (v) => (v === "" || v === null || v === undefined ? null : /^\d+$/.test(String(v)) ? Number(v) : v);

const inr = (v) =>
  v === null || v === undefined
    ? "Not provided"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v);

const daysUntil = (date) => {
  if (!date) return null;

  const [year, month, day] = String(date)
    .slice(0, 10)
    .split("-")
    .map(Number);

  if (!year || !month || !day) return null;

  const expiry = new Date(year, month - 1, day);
  const now = new Date();
  const todayDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const difference = expiry.getTime() - todayDate.getTime();

  return Number.isNaN(difference)
    ? null
    : Math.round(difference / 86400000);
};

const isPolicyArchived = (policy) =>
  parseBoolean(policy.archived, false);

const isPolicyActive = (policy) => {
  if (isPolicyArchived(policy)) return false;

  const days = daysUntil(policy.expiry_date);

  return days === null || days >= 0;
};

const policyStatus = (policy) => {
  if (isPolicyArchived(policy)) return "Archived";

  const days = daysUntil(policy.expiry_date);

  return days !== null && days < 0
    ? "Expired"
    : "Active";
};

const today = () => new Date().toISOString().slice(0, 10);

const formatDate = (value) => {
  if (!value) return "Date unavailable";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Date unavailable" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

function riskCategory(level) {
  const v = String(level || "").toLowerCase();
  if (v.includes("critical")) return "critical";
  if (v.includes("high")) return "high";
  if (v.includes("medium") || v.includes("moderate")) return "medium";
  if (v.includes("low")) return "low";
  return "unknown";
}

const inspectionRisk = (i) => {
  const r = i?.risk_assessment || {};
  return riskCategory(r.risk_level || r.risk_classification || i?.risk_level || i?.risk_classification);
};

const inspectionScore = (i) => {
  const r = i?.risk_assessment || {};
  return toNum(r.risk_score ?? r.calculated_risk_score ?? i?.risk_score);
};

const inspectionHazards = (i) =>
  (Array.isArray(i?.hazard_analysis?.hazards) ? i.hazard_analysis.hazards : Array.isArray(i?.hazards) ? i.hazards : []).length;

const inspectionDate = (i) => i?.created_at || i?.inspection_date || i?.uploaded_at || i?.date || null;
const inspectionProjectId = (i) => String(i?.project_id ?? i?.project?.id ?? "");
const inspectionName = (i, idx = 0) => i?.inspection_name || i?.name || `Inspection #${i?.id ?? idx + 1}`;

const emptyCase = () => ({
  case_type: "",
  project_id: "",
  case_name: "",
  incident_date: today(),
  description: "",
  inspection_id: "",
  inspection_name: "",
  site_risk: "",
  hazard_count: "",
  employee_ref: "",
  injury_type: "",
  severity: "",
  workdays_lost: "",
  policy_id: "",
  claim_status: "",
  claim_reference: "",
  estimated_claim: "",
  actual_expense: "",
  insurer_paid: "",
  company_paid: "",
  selected_safety_policy_codes: [],
});

const emptyPolicy = () => ({
  project_id: "",
  name: "",
  insurer: "",
  policy_number: "",
  coverage_type: "",
  coverage_amount: "",
  premium: "",
  expiry_date: "",
  archived: false,
});

const fromRecord = (base, record) => {
  const out = { ...base };

  Object.keys(base).forEach((key) => {
    const value = record[key];

    if (key === "selected_safety_policy_codes") {
      out[key] = Array.isArray(value) ? [...value] : [];
    } else {
      out[key] =
        value === null || value === undefined
          ? base[key]
          : String(value);
    }
  });

  out.id = record.id;
  out.archived = !!record.archived;

  if (out.incident_date) {
    out.incident_date = out.incident_date.slice(0, 10);
  }

  if (out.expiry_date) {
    out.expiry_date = out.expiry_date.slice(0, 10);
  }

  return out;
};

const badAmount = (v) => v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0);

function validateCaseBasics(f) {
  if (!f.case_type) return "Choose what kind of case this is.";
  if (!f.project_id) return "Select the project where this happened.";
  if (!f.case_name.trim()) return "Enter a short case name.";
  if (!f.incident_date) return "Select the date.";
  if (f.incident_date > today()) return "The date cannot be in the future.";
  return "";
}

function validateCaseAll(f) {
  const basics = validateCaseBasics(f);
  if (basics) return basics;
  if (CASE_NUMBERS.some((k) => badAmount(f[k]))) return "Amounts and counts must be valid, non-negative numbers.";
  const actual = toNum(f.actual_expense);
  if (actual !== null && (toNum(f.insurer_paid) || 0) + (toNum(f.company_paid) || 0) > actual) {
    return "Payments (insurer plus project) are higher than the recorded expense.";
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function computeReport(cases, policies, inspections, title) {
  const sum = (k) => cases.reduce((s, c) => s + (toNum(c[k]) || 0), 0);
  const estimated = sum("estimated_claim");
  const actual = sum("actual_expense");
  const insurerPaid = sum("insurer_paid");
  const projectPaid = sum("company_paid");
  const notCovered = Math.max(0, actual - insurerPaid);
  const unpaid = Math.max(0, actual - insurerPaid - projectPaid);
  const injuries = cases.filter((c) => c.case_type === "injury");
  const serious = injuries.filter((c) => ["lost_time", "disability", "fatality"].includes(c.severity)).length;
  const workdays = injuries.reduce((s, c) => s + (toNum(c.workdays_lost) || 0), 0);
  const pending = cases.filter((c) => ["filed", "in_review"].includes(c.claim_status)).length;

  const dist = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 };
  inspections.forEach((i) => { dist[inspectionRisk(i)] += 1; });
  const caseRisks = cases.map((c) => c.site_risk).filter(Boolean);
  const topRisk = ["critical", "high", "medium", "low"].find((r) => dist[r] > 0 || caseRisks.includes(r)) || "unknown";
  const hazards = inspections.reduce((s, i) => s + inspectionHazards(i), 0);

  const pol = policies.map((p) => ({ ...p, days: daysUntil(p.expiry_date) }));
  const expired = pol.filter((p) => p.days !== null && p.days < 0);
  const soon = pol.filter((p) => p.days !== null && p.days >= 0 && p.days <= 60);

  const gaps = [];
  if (policies.length === 0) gaps.push("No insurance policy has been recorded");
  pol.forEach((p) => {
    if (!p.expiry_date) gaps.push(`${p.name || "A policy"}: expiry date is missing`);
    if (!p.coverage_amount) gaps.push(`${p.name || "A policy"}: coverage amount is missing`);
  });
  const count = (fn) => cases.filter(fn).length;
  const add = (n, text) => n && gaps.push(`${n} ${text}`);
  add(count((c) => !Array.isArray(c.selected_safety_policy_codes) || c.selected_safety_policy_codes.length === 0), "case(s) have no linked safety policies");
  add(count((c) => !c.claim_status || c.claim_status === "unsure"), "case(s) have an unknown claim status");
  add(count((c) => SUBMITTED_STATUSES.includes(c.claim_status) && !c.claim_reference), "submitted claim(s) have no claim reference");
  add(count((c) => c.case_type === "injury" && (!c.severity || c.severity === "unsure")), "injury case(s) have no severity");
  add(count((c) => !c.inspection_id), "case(s) are not linked to a safety inspection");

  const recs = [];
  if (expired.length) recs.push(`${expired.length} policy(ies) have expired. Confirm cover with your insurer straight away.`);
  if (soon.length) recs.push(`${soon.length} policy(ies) expire within 60 days. Start renewal and share this report with your insurer.`);
  if (serious) recs.push("Serious injuries are recorded. Check each one was notified to the insurer within the policy's reporting window.");
  if (["critical", "high"].includes(topRisk)) recs.push("Safety evidence shows high site risk. Document corrective actions, because insurers weigh closed-out hazards at renewal.");
  if (pending) recs.push(`${pending} claim(s) are awaiting a decision. Keep bills and evidence ready for follow-up.`);
  if (unpaid > 0) recs.push(`${inr(unpaid)} of recorded expenses is still unpaid. Confirm who is responsible and whether any of it is claimable.`);
  if (gaps.length) recs.push("Fill the missing items below before sharing this report with an insurer.");
  recs.push("Confirm coverage limits, exclusions and renewal terms with your insurer.");

  return {
    title, generatedAt: new Date(), cases, policies: pol,
    totals: { estimated, actual, insurerPaid, projectPaid, notCovered, unpaid, pending, injuries: injuries.length, serious, workdays },
    evidence: { count: inspections.length, hazards, dist }, topRisk, gaps, recs,
  };
}

function reportToText(r, projectName) {
  const d = r.evidence.dist;
  return [
    "INSURANCE AND SAFETY REPORT",
    r.title,
    `Generated: ${r.generatedAt.toLocaleString()}`,
    "",
    "SUMMARY (from records you entered)",
    `  Cases: ${r.cases.length} | Injuries: ${r.totals.injuries} (${r.totals.serious} serious) | Workdays lost: ${r.totals.workdays}`,
    `  Estimated claims: ${inr(r.totals.estimated)}`,
    `  Expenses incurred: ${inr(r.totals.actual)}`,
    `  Paid by insurer: ${inr(r.totals.insurerPaid)}`,
    `  Paid by project: ${inr(r.totals.projectPaid)}`,
    `  Not covered by insurer: ${inr(r.totals.notCovered)}`,
    `  Still unpaid: ${inr(r.totals.unpaid)}`,
    "",
    "SAFETY EVIDENCE (from saved inspections)",
    `  Inspections: ${r.evidence.count} | Hazards: ${r.evidence.hazards} | Highest risk: ${r.topRisk}`,
    `  Critical ${d.critical}, High ${d.high}, Medium ${d.medium}, Low ${d.low}, Unassessed ${d.unknown}`,
    "",
    "POLICIES",
    ...(r.policies.length ? r.policies.map((p) => `  - ${p.name || "Policy"} | ${p.insurer || "insurer n/a"} | ${p.policy_number || "no number"} | coverage ${inr(toNum(p.coverage_amount))} | expires ${p.expiry_date || "n/a"}`) : ["  None recorded"]),
    "",
    "CASES",
    ...(r.cases.length ? r.cases.map((c) => {const selectedPolicies = Array.isArray(c.selected_safety_policy_codes) ? c.selected_safety_policy_codes: []; return [`  - ${c.incident_date || "no date"}`, c.case_name || labelOf(CASE_TYPES, c.case_type),projectName(c),`Safety policies: ${selectedPolicies.length ? selectedPolicies.join(", "): "None selected"}`,`Claim: ${labelOf(CLAIM_STATUS, c.claim_status, "unknown")}`,`Expense: ${inr(toNum(c.actual_expense))}`,].join(" | ");}): ["  None recorded"]),"","MISSING INFORMATION",...(r.gaps.length ? r.gaps.map((g) => `  - ${g}`) : ["  None"]),"","GENERATED GUIDANCE (not taken from your records)", ...r.recs.map((x, i) => `  ${i + 1}. ${x}`),"","This is an internal safety and insurance-support report. It is not an insurer assessment, certificate or approved claim.",].join("\n");}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function Field({ label, hint, full, required, children }) {
  return (
    <label className={`ins-field${full ? " full" : ""}`}>
      <span className="ins-field-label">{label}{required && <b aria-hidden="true"> *</b>}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

const Badge = ({ tone = "unknown", children }) => <span className={`ins-badge ${tone}`}>{children}</span>;

function Stat({ label, value, note, icon: Icon }) {
  return (
    <div className="ins-stat">
      <span className="ins-stat-icon"><Icon size={18} /></span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Insurance() {
  const [projects, setProjects] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [cases, setCases] = useState([]);
  const [localMode, setLocalMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [safetyPolicies, setSafetyPolicies] = useState([]);
  const [totalSafetyPolicies, setTotalSafetyPolicies] = useState(0);
  const [safetyPolicyCategories, setSafetyPolicyCategories] = useState([]);
  const [defaultPolicyCount, setDefaultPolicyCount] = useState(0);

  const [tab, setTab] = useState("cases");
  const [caseForm, setCaseForm] = useState(null);
  const [step, setStep] = useState(0);
  const [policyForm, setPolicyForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [report, setReport] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [openSafetyPolicyCategory, setOpenSafetyPolicyCategory] =useState(null);

  const [analyticsSearch, setAnalyticsSearch] = useState("");
  const [analyticsProject, setAnalyticsProject] = useState("all");

  const safetyPolicyPickerRef = useRef(null);

  const loadSafetyPolicies = async () => {
    const data = await request("/api/policies/inspection-options");

    return {
      total: data.total_policies,
      categories: data.categories,
      policies: data.categories.flatMap(
        (category) => category.policies
      ),
    };
  };

  useEffect(() => {
    if (!openSafetyPolicyCategory) return;

    const handleOutsideClick = (event) => {
      if (
        safetyPolicyPickerRef.current &&
        !safetyPolicyPickerRef.current.contains(event.target)
      ) {
        setOpenSafetyPolicyCategory(null);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [openSafetyPolicyCategory]);

  useEffect(() => {
    let cancelled = false;
    const fetchDefaultPolicyCount = async () => {
      try {
        const response = await request(
          "/api/policies/inspection-options"
        );

        if (!cancelled) {
          setDefaultPolicyCount(response.total ?? 0);
        }
      } catch (error) {
        console.error("Failed to fetch default policies:", error);
      }
    };
    fetchDefaultPolicyCount();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [p, i, pol, cs, safety] = await Promise.all([
      request("/api/projects/").then((v) => ({ v }), (e) => ({ e })),
      request("/api/inspections/").then((v) => ({ v }), (e) => ({ e })),
      listKind("policies"),
      listKind("cases"),
      loadSafetyPolicies().then((v) => ({ v }), (e) => ({ e })),
    ]);
    console.log("Insurance API debugging:", {
      apiBaseUrl: API_BASE_URL,
      policiesResult: pol,
      casesResult: cs,
      projectsResult: p,
      inspectionsResult: i,
    });
    const problems = [];
    if (p.v) setProjects(getArray(p.v, ["projects", "items", "data"]));
    else problems.push("Projects could not be loaded.");
    if (i.v) setInspections(getArray(i.v, ["inspections", "items", "data", "results"]));
    else problems.push("Safety inspections could not be loaded.");
    if (pol.error) problems.push(pol.error);
    if (cs.error) problems.push(cs.error);
    setPolicies(pol.items);
    setCases(cs.items);
    // if (safety.v) {
    //   setSafetyPolicies(safety.v);
    // } else {
    //   problems.push(`Safety policies could not be loaded: ${safety.e.message}`);
    // }
    if (safety.v) {
      setSafetyPolicies(safety.v.policies);
      setTotalSafetyPolicies(safety.v.total);
      setSafetyPolicyCategories(safety.v.categories);
    } else {
      problems.push(
        `Safety policies could not be loaded: ${safety.e.message}`
      );
    }
    setLocalMode(pol.local || cs.local);
    setError(problems.join(" "));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const projectName = useCallback(
    (item) => projects.find((p) => String(p.id) === String(item?.project_id))?.name || item?.project_name || "No project",
    [projects]
  );

  const activeCases = cases;

  const activePolicies = useMemo(
    () => policies.filter(isPolicyActive),
    [policies]
  );

  // Show global policies and policies assigned to the selected project.
  const formPolicies = useMemo(() => {
    const selectedProjectId = caseForm?.project_id;

    return activePolicies.filter((policy) => {
      const policyProjectId = policy.project_id;

      const isGlobalPolicy =
        policyProjectId === null ||
        policyProjectId === undefined ||
        String(policyProjectId).trim() === "";

      if (isGlobalPolicy || !selectedProjectId) {
        return true;
      }

      return String(policyProjectId) === String(selectedProjectId);
    });
  }, [activePolicies, caseForm?.project_id]);

  const activePolicyCount = activePolicies.length;

  const overview = useMemo(() => {
    const expiring = activePolicies.filter((policy) => {
      const days = daysUntil(policy.expiry_date);
      return days !== null && days >= 0 && days <= 60;
    }).length;

    return {
      active: activePolicies.length,
      expiring,
      pending: activeCases.filter((c) =>
        ["filed", "in_review"].includes(c.claim_status)
      ).length,
      expenses: activeCases.reduce(
        (sum, c) => sum + (toNum(c.actual_expense) || 0),
        0
      ),
    };
  }, [activePolicies, activeCases]);

  /* ---------- case form ---------- */
  const steps = caseForm?.case_type === "injury" ? ["Case", "Injury", "Costs"] : ["Case", "Costs"];
  const stepName = steps[step];
  const setC = (key, value) => setCaseForm((f) => ({ ...f, [key]: value }));
  const setP = (key, value) => setPolicyForm((f) => ({ ...f, [key]: value }));

  const formInspections = useMemo(
    () => inspections.filter((i) => !caseForm?.project_id || inspectionProjectId(i) === String(caseForm.project_id)),
    [inspections, caseForm?.project_id]
  );
  const formInsurancePolicies = useMemo(() => {
    return policies.filter((policy) => {
      const belongsToProject =
        !policy.project_id ||
        String(policy.project_id) === String(caseForm?.project_id);

      const isActive =
        !policy.archived && policy.is_active !== false;

      const isAlreadyLinked =
        String(policy.id) === String(caseForm?.policy_id);

      return belongsToProject && (isActive || isAlreadyLinked);
    });
  }, [policies, caseForm?.project_id, caseForm?.policy_id]);

  const pickInspection = (id) => {
    const found = inspections.find((i) => String(i.id) === id);
    if (!found) {
      setCaseForm((f) => ({ ...f, inspection_id: "", inspection_name: "", site_risk: "", hazard_count: "" }));
      return;
    }
    setCaseForm((f) => ({
      ...f,
      inspection_id: id,
      project_id: f.project_id || inspectionProjectId(found),
      inspection_name: inspectionName(found),
      site_risk: inspectionRisk(found),
      hazard_count: String(inspectionHazards(found)),
    }));
  };

  const openCase = (record) => {
    setCaseForm(record ? fromRecord(emptyCase(), record) : emptyCase());
    setStep(0);
    setFormError("");
  };

  const next = () => {
    const message = validateCaseBasics(caseForm);
    if (message) return setFormError(message);
    setFormError("");
    setStep((s) => s + 1);
  };

  const saveCase = async () => {
    const message = validateCaseAll(caseForm);
    if (message) return setFormError(message);

    const f = caseForm;
    const payload = {
      ...f,
      project_id: idVal(f.project_id),
      inspection_id: idVal(f.inspection_id),
      policy_id: idVal(f.policy_id),
      project_name: projects.find((p) => String(p.id) === String(f.project_id))?.name || "",
      case_name: f.case_name.trim(),
      description: f.description.trim() || null,
      claim_reference: f.claim_reference.trim() || null,
      archived: !!f.archived,
      selected_safety_policy_codes: Array.isArray(
        f.selected_safety_policy_codes
      )
        ? f.selected_safety_policy_codes
        : [],
    };
    CASE_NUMBERS.forEach((k) => { payload[k] = toNum(f[k]); });

    setSaving(true);
    setFormError("");
    try {
      if (f.id) await updateItem("cases", f.id, payload);
      else await createItem("cases", payload);
      setCaseForm(null);
      loadAll();
    } catch (e) {
      setFormError(e.message || "Unable to save this case.");
    } finally {
      setSaving(false);
    }
  };

  const savePolicy = async () => {
    const f = policyForm;
    if (!f.name.trim()) return setFormError("Give the policy a name.");
    if (badAmount(f.coverage_amount) || badAmount(f.premium)) return setFormError("Coverage and premium must be non-negative numbers.");

    const payload = {
      ...f,
      project_id: idVal(f.project_id),
      project_name: projects.find((p) => String(p.id) === String(f.project_id))?.name || "",
      name: f.name.trim(),
      expiry_date: f.expiry_date || null,
      coverage_amount: toNum(f.coverage_amount),
      premium: toNum(f.premium),
      archived: !!f.archived,
    };

    setSaving(true);
    setFormError("");
    try {
      if (f.id) {
        await updateItem("policies", f.id, payload);
      } else {
        await createItem("policies", payload);
      }
      setPolicyForm(null);
      await loadAll();
    } catch (e) {
      setFormError(e.message || "Unable to save this policy.");
    } finally {
      setSaving(false);
    }
  };

  // Opens the confirmation modal. Does not delete anything yet.
  const handleDelete = (kind, item) => {
    setDeleteConfirmation({ kind, item });
  };

  // Runs only after the user confirms deletion.
  const confirmDelete = async () => {
    if (!deleteConfirmation) return;

    const { kind, item } = deleteConfirmation;

    try {
      setError("");

      await deleteItem(kind, item.id);

      if (kind === "cases") {
        setCases((previous) =>
          previous.filter(
            (record) => String(record.id) !== String(item.id)
          )
        );

        if (
          report?.cases?.some(
            (record) => String(record.id) === String(item.id)
          )
        ) {
          setReport(null);
        }
      } else {
        setPolicies((previous) =>
          previous.filter(
            (record) => String(record.id) !== String(item.id)
          )
        );
      }

      setDeleteConfirmation(null);
    } catch (e) {
      setError(e.message || "Unable to delete this record.");
    }
  };

  const showCaseReport = (c) => {
    const relatedPolicies = activePolicies.filter(
      (p) =>
        !p.project_id ||
        String(p.project_id) === String(c.project_id)
    );

    const linkedInspection = inspections.filter(
      (i) => String(i.id) === String(c.inspection_id)
    );

    setReport(
      computeReport(
        [c],
        relatedPolicies,
        linkedInspection,
        `Case report · ${c.case_name || projectName(c)}`
      )
    );
  };

  const download = () => {
    if (!report) return;
    window.print();
  };

  const claimTone = (v) => CLAIM_STATUS.find((s) => s.value === v)?.tone || "unknown";

  // Searchable, project-filtered inspection analytics
  const analyticsInspections = useMemo(() => {
    const query = analyticsSearch.trim().toLowerCase();
    return inspections.filter((inspection) => {
      const matchesProject =
        analyticsProject === "all" ||
        inspectionProjectId(inspection) === String(analyticsProject);
      const project = projects.find(
        (p) => String(p.id) === inspectionProjectId(inspection)
      );
      const projectLabel =
        inspection?.project?.name || inspection?.project_name || project?.name || "Unassigned project";
      const inspectionLabel = inspectionName(inspection);
      const riskLabel =
        inspection?.risk_assessment?.risk_level ||
        inspection?.risk_assessment?.risk_classification ||
        inspection?.risk_level ||
        inspection?.risk_classification ||
        "Unassessed";
      const matchesSearch =
        !query ||
        String(projectLabel).toLowerCase().includes(query) ||
        String(inspectionLabel).toLowerCase().includes(query) ||
        String(riskLabel).toLowerCase().includes(query);
      return matchesProject && matchesSearch;
    });
  }, [inspections, projects, analyticsProject, analyticsSearch]);

  const analyticsSummary = useMemo(() => {
    const result = { total: analyticsInspections.length, critical: 0, high: 0, medium: 0, low: 0, unknown: 0, hazards: 0, averageScore: null };
    const scores = [];
    analyticsInspections.forEach((inspection) => {
      result[inspectionRisk(inspection)] += 1;
      result.hazards += inspectionHazards(inspection);
      const score = inspectionScore(inspection);
      if (score !== null) scores.push(score);
    });
    if (scores.length) result.averageScore = Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
    return result;
  }, [analyticsInspections]);

  const analyticsProjectRisk = useMemo(() => projects.map((project) => {
    const records = inspections.filter((i) => inspectionProjectId(i) === String(project.id));
    const levels = records.map(inspectionRisk);
    const risk = ["critical", "high", "medium", "low"].find((level) => levels.some((v) => riskCategory(v) === level)) || "unknown";
    return {
      id: project.id,
      name: project.name || `Project ${project.id}`,
      inspections: records.length,
      hazards: records.reduce((sum, i) => sum + inspectionHazards(i), 0),
      risk,
    };
  }), [projects, inspections]);

  const analyticsAttentionProjects = analyticsProjectRisk.filter((p) => ["critical", "high"].includes(p.risk));

  const analyticsRiskRows = [
    ["Critical", analyticsSummary.critical, "#ef4444"],
    ["High", analyticsSummary.high, "#f97316"],
    ["Medium", analyticsSummary.medium, "#eab308"],
    ["Low", analyticsSummary.low, "#22c55e"],
    ["Unassessed", analyticsSummary.unknown, "#94a3b8"],
  ];

  return (
    <div className="ins-page">
      <style>{`
        .ins-page{--b:rgba(108,132,164,.24);--m:#91a4bf;color:#edf3fb;width:100%;min-width:0}
        .ins-page *{box-sizing:border-box}
        .ins-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:20px}
        .ins-eyebrow{display:flex;align-items:center;gap:8px;color:#ff8a1f;font-size:11px;font-weight:800;letter-spacing:1.2px}
        .ins-head h1{margin:10px 0 8px;color:#f8fafc;font-size:clamp(26px,3vw,34px);letter-spacing:-1px}
        .ins-head p{max-width:680px;margin:0;color:var(--m);font-size:13px;line-height:1.7}
        .ins-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 15px;border:1px solid var(--b);border-radius:10px;background:#111b2b;color:#e2eaf5;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}
        .ins-btn:hover:not(:disabled){border-color:#ff7900}
        .ins-btn:disabled{opacity:.55;cursor:not-allowed}
        .ins-btn.primary{background:#f97316;border-color:#f97316;color:#fff}
        .ins-btn.small{padding:6px 9px;font-size:11px}
        .ins-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:18px}
        .ins-stat{display:flex;align-items:center;gap:12px;padding:15px;border:1px solid var(--b);border-radius:13px;background:#101b2d}
        .ins-stat-icon{display:grid;place-items:center;width:38px;height:38px;flex-shrink:0;border-radius:11px;background:rgba(255,121,0,.12);color:#ff963d}
        .ins-stat span{display:block;color:var(--m);font-size:10px}
        .ins-stat strong{display:block;margin-top:4px;font-size:21px;color:#f8fafc}
        .ins-stat small{display:block;margin-top:3px;color:#8497b1;font-size:10px}
        .ins-notice{display:flex;gap:10px;padding:12px 14px;margin-bottom:14px;border:1px solid rgba(59,130,246,.22);border-radius:11px;background:rgba(59,130,246,.06);color:#bfdbfe;font-size:11px;line-height:1.6}
        .ins-notice svg{flex-shrink:0;margin-top:1px}
        .ins-error{padding:11px 14px;margin-bottom:14px;border:1px solid rgba(248,113,113,.25);border-radius:10px;background:rgba(239,68,68,.08);color:#fecaca;font-size:11px}
        .ins-tabs{display:flex;gap:6px;margin-bottom:14px;border-bottom:1px solid var(--b)}
        .ins-tabs button{padding:10px 14px;border:0;border-bottom:2px solid transparent;background:none;color:var(--m);font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}
        .ins-tabs button.on{color:#fff;border-color:#ff7900}
        .ins-panel{padding:18px;margin-bottom:16px;border:1px solid var(--b);border-radius:15px;background:#101b2d}
        .ins-panel-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
        .ins-panel-top h2{margin:0;font-size:15px;color:#f1f5f9}
        .ins-panel-top p{margin:5px 0 0;color:var(--m);font-size:11px}
        .ins-toggle{display:flex;align-items:center;gap:7px;color:var(--m);font-size:11px;cursor:pointer}
        .ins-table-wrap{overflow:auto;max-height:340px;border:1px solid var(--b);border-radius:10px}
        .ins-table{width:100%;min-width:720px;border-collapse:collapse;font-size:11px}
        .ins-table thead th{position:sticky;top:0;padding:9px 12px;text-align:left;background:#142238;color:#8194ae;font-size:10px;white-space:nowrap}
        .ins-table td{padding:10px 12px;border-top:1px solid rgba(108,132,164,.13);color:#dce6f3;vertical-align:middle}
        .ins-table td strong{display:block;color:#f1f5f9}
        .ins-table td small{display:block;margin-top:3px;color:var(--m)}
        .ins-table tr.archived td{opacity:.55}
        .ins-row-actions{display:flex;gap:6px}
        .ins-empty{padding:28px 14px;text-align:center;color:var(--m);font-size:12px;line-height:1.7}
        .ins-badge{display:inline-flex;padding:4px 9px;border:1px solid transparent;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap}
        .ins-badge.critical{background:rgba(239,68,68,.13);color:#fca5a5;border-color:rgba(248,113,113,.25)}
        .ins-badge.high{background:rgba(249,115,22,.13);color:#fdba74;border-color:rgba(249,115,22,.25)}
        .ins-badge.medium{background:rgba(234,179,8,.12);color:#fde047;border-color:rgba(234,179,8,.25)}
        .ins-badge.low{background:rgba(34,197,94,.12);color:#86efac;border-color:rgba(34,197,94,.25)}
        .ins-badge.unknown{background:rgba(148,163,184,.1);color:#cbd5e1;border-color:var(--b)}
        .ins-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,13,.78);backdrop-filter:blur(6px)}
        .ins-modal{width:min(660px,100%);max-height:90vh;overflow-y:auto;padding:22px;border:1px solid #344257;border-radius:15px;background:#111b2a}
        .ins-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
        .ins-modal-head h2{margin:0;font-size:17px;color:#f4f7fc}
        .ins-close{display:grid;place-items:center;width:32px;height:32px;border:1px solid var(--b);border-radius:9px;background:#192538;color:#a8b5c8;cursor:pointer}
        .ins-steps{display:flex;gap:6px;margin-bottom:16px}
        .ins-steps span{flex:1;padding:7px 0;border-bottom:2px solid var(--b);color:var(--m);font-size:11px;font-weight:700;text-align:center}
        .ins-steps span.on{color:#fff;border-color:#ff7900}
        .ins-steps span.done{color:#86efac;border-color:#22c55e}
        .ins-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
        .ins-grid.three{grid-template-columns:repeat(3,minmax(0,1fr))}
        .ins-field{display:flex;flex-direction:column;gap:6px;min-width:0}
        .ins-field.full{grid-column:1/-1}
        .ins-field-label{color:#c6d1df;font-size:11px;font-weight:650}
        .ins-field-label b{color:#fb7185}
        .ins-field small{color:#7f92ad;font-size:10px;line-height:1.5}
        .ins-input{width:100%;min-width:0;height:40px;padding:0 12px;border:1px solid var(--b);border-radius:9px;outline:none;background:#0b1422;color:#edf3fb;font-size:12px;font-family:inherit}
        textarea.ins-input{height:auto;min-height:62px;padding:10px 12px;resize:vertical}
        .ins-input:focus{border-color:#ff7900}
        .ins-input[type=date]{color-scheme:dark}
        .ins-chips{display:flex;flex-wrap:wrap;gap:6px}
        .ins-chips button{padding:8px 12px;border:1px solid var(--b);border-radius:8px;background:#0b1422;color:#aebed2;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit}
        .ins-chips button.on{color:#fff;border-color:#ff7900;background:rgba(255,121,0,.16)}
        .ins-linked{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--b);border-radius:9px;background:#0d1727;color:var(--m);font-size:11px}
        .ins-modal-foot{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:18px}
        .ins-form-error{margin:12px 0 0;color:#fda4af;font-size:11px;line-height:1.5}
        .ins-sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px;margin-bottom:6px}
        .ins-metric{padding:13px;border:1px solid var(--b);border-radius:11px;background:#0d1727}
        .ins-metric span,.ins-metric strong,.ins-metric small{display:block}
        .ins-metric span{color:var(--m);font-size:10px}
        .ins-metric strong{margin-top:7px;color:#f8fafc;font-size:18px}
        .ins-metric small{margin-top:4px;color:#8497b1;font-size:10px}
        .ins-section{padding:16px 0 4px;border-top:1px solid var(--b);margin-top:16px}
        .ins-section h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:12px;color:#edf3fb}
        .ins-section h3 svg{color:#ff963d}
        .ins-list{display:flex;flex-direction:column;gap:8px;margin:0;padding-left:19px;color:#b8c7d9;font-size:12px;line-height:1.65}
        .ins-list li::marker{color:#ff963d}
        .ins-gaps,.ins-dist{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px}
        .ins-gaps span{padding:5px 10px;border:1px solid rgba(234,179,8,.25);border-radius:999px;background:rgba(234,179,8,.08);color:#fde68a;font-size:10px}
        .ins-tag{margin-left:8px;padding:3px 8px;border-radius:6px;background:rgba(148,163,184,.12);color:#cbd5e1;font-size:9px;font-weight:700}
        .ins-foot{display:flex;align-items:center;gap:6px;padding:4px 2px 12px;color:#8194ae;font-size:10px}
        @media(max-width:900px){.ins-stats,.ins-sum{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:600px){.ins-head{flex-direction:column}.ins-grid,.ins-grid.three,.ins-stats,.ins-sum{grid-template-columns:1fr}}
        /* Integrated safety analytics from the dashboard implementation */
        .ins-analytics{padding:18px;margin:0 0 16px;border:1px solid var(--b);border-radius:15px;background:#101b2d}
        .ins-analytics-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:15px}
        .ins-analytics-head h2{margin:0;color:#f1f5f9;font-size:15px}
        .ins-analytics-head p{margin:5px 0 0;color:var(--m);font-size:11px;line-height:1.6}
        .ins-analytics-filters{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:14px}
        .ins-analytics-search,.ins-analytics-select{height:38px;min-width:0;padding:0 11px;border:1px solid var(--b);border-radius:9px;background:#0b1422;color:#edf3fb;font:inherit;font-size:11px}
        .ins-analytics-search{flex:1;min-width:190px}
        .ins-analytics-select{width:min(240px,100%)}
        .ins-analytics-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px}
        .ins-analytics-subpanel{min-width:0;padding:14px;border:1px solid var(--b);border-radius:11px;background:#0d1727}
        .ins-analytics-subpanel h3{margin:0 0 13px;color:#edf3fb;font-size:12px}
        .ins-analytics-riskrow{display:grid;grid-template-columns:76px minmax(0,1fr) 26px;align-items:center;gap:9px;margin:10px 0;color:var(--m);font-size:10px}
        .ins-analytics-riskrow strong{text-align:right;color:#edf3fb}
        .ins-analytics-track{height:7px;overflow:hidden;border-radius:20px;background:#26364c}
        .ins-analytics-track span{display:block;height:100%;border-radius:inherit}
        .ins-analytics-attention{display:flex;flex-direction:column;gap:8px}
        .ins-analytics-project{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px;border:1px solid var(--b);border-radius:9px}
        .ins-analytics-project strong,.ins-analytics-project small{display:block}
        .ins-analytics-project strong{font-size:11px;color:#edf3fb}
        .ins-analytics-project small{margin-top:4px;color:var(--m);font-size:10px}
        .ins-analytics-empty{padding:12px;color:var(--m);font-size:11px;line-height:1.6}
        .ins-analytics-table{margin-top:14px}
        .ins-analytics-table .ins-table{min-width:640px}
        @media(max-width:800px){.ins-analytics-grid{grid-template-columns:1fr}}
        .ins-safety-policy-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .ins-safety-policy-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid var(--b);
          border-radius: 12px;
          background: #0d1727;
        }
        .ins-safety-policy-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .ins-safety-policy-code {
          color: #ff963d;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.8px;
        }
        .ins-safety-policy-header h3 {
          margin: 7px 0 0;
          color: #f1f5f9;
          font-size: 14px;
          line-height: 1.5;
        }
        .ins-safety-policy-meta {
          margin-top: 10px;
          color: #91a4bf;
          font-size: 10px;
          font-weight: 700;
        }
        .ins-safety-policy-description {
          margin: 12px 0;
          color: #c2cede;
          font-size: 12px;
          line-height: 1.7;
        }
        .ins-safety-policy-rules {
          padding-top: 12px;
          border-top: 1px solid var(--b);
        }
        .ins-safety-policy-rules h4 {
          margin: 0 0 9px;
          color: #edf3fb;
          font-size: 11px;
        }
        .ins-safety-policy-rules ul {
          display: flex;
          flex-direction: column;
          gap: 7px;
          margin: 0;
          padding-left: 17px;
          color: #aebed2;
          font-size: 11px;
          line-height: 1.6;
        }
        .ins-safety-policy-rules li strong {
          color: #dce6f3;
        }
        .ins-safety-policy-footer {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-top: 14px;
        }
        .ins-safety-policy-footer span {
          padding: 5px 8px;
          border: 1px solid var(--b);
          border-radius: 7px;
          color: #91a4bf;
          font-size: 9px;
          font-weight: 700;
        }
        @media (max-width: 700px) {
          .ins-safety-policy-grid {
            grid-template-columns: 1fr;
          }
        }
        .ins-delete-modal {
          width: min(430px, 100%);
          text-align: center;
          padding: 28px;
        }
        .ins-delete-icon {
          display: grid;
          place-items: center;
          width: 54px;
          height: 54px;
          margin: 0 auto 16px;
          border: 1px solid rgba(248, 113, 113, .3);
          border-radius: 16px;
          background: rgba(239, 68, 68, .12);
          color: #f87171;
        }
        .ins-delete-content h2 {
          margin: 0;
          color: #f8fafc;
          font-size: 19px;
        }
        .ins-delete-content p {
          margin: 12px 0 8px;
          color: #aebed2;
          font-size: 12px;
          line-height: 1.7;
        }
        .ins-delete-content p strong {
          color: #f8fafc;
        }
        .ins-delete-warning {
          display: block;
          color: #fca5a5;
          font-size: 11px;
        }
        .ins-delete-modal .ins-modal-foot {
          justify-content: center;
          margin-top: 24px;
        }
        .ins-delete-confirm {
          border-color: #dc2626;
          background: #dc2626;
          color: white;
        }
        .ins-delete-confirm:hover:not(:disabled) {
          border-color: #b91c1c;
          background: #b91c1c;
        }
        .ins-report-modal {
          width: min(950px, 100%);
          max-height: 92vh;
          padding: 26px;
          background: #0e1929;
        }
        .ins-report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          padding-bottom: 22px;
          border-bottom: 1px solid var(--b);
        }
        .ins-report-header h2 {
          margin: 12px 0 6px;
          color: #f8fafc;
          font-size: 24px;
          letter-spacing: -.5px;
        }
        .ins-report-header p {
          margin: 0;
          color: #b2c0d2;
          font-size: 12px;
        }
        .ins-report-date {
          display: block;
          margin-top: 12px;
          color: #8296b1;
          font-size: 10px;
        }
        .ins-report-section {
          padding: 20px 0;
          border-bottom: 1px solid var(--b);
        }
        .ins-report-section > h3,
        .ins-report-section-heading h3 {
          margin: 0;
          color: #f1f5f9;
          font-size: 14px;
        }
        .ins-report-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 15px;
        }
        .ins-report-section-heading p {
          margin: 5px 0 0;
          color: #91a4bf;
          font-size: 10px;
        }
        .ins-report-summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin-top: 14px;
        }
        .ins-report-card {
          padding: 15px;
          border: 1px solid var(--b);
          border-radius: 11px;
          background: #142238;
        }
        .ins-report-card span,
        .ins-report-card strong {
          display: block;
        }
        .ins-report-card span {
          color: #91a4bf;
          font-size: 10px;
        }
        .ins-report-card strong {
          margin-top: 9px;
          color: #f8fafc;
          font-size: 17px;
          overflow-wrap: anywhere;
        }
        .ins-report-card.highlight {
          border-color: rgba(249, 115, 22, .4);
          background: rgba(249, 115, 22, .09);
        }
        .ins-report-details {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 14px;
        }
        .ins-report-details > div {
          min-width: 0;
          padding: 12px;
          border: 1px solid var(--b);
          border-radius: 9px;
          background: #142238;
        }
        .ins-report-details > div.full {
          grid-column: 1 / -1;
        }
        .ins-report-details span {
          display: block;
          margin-bottom: 6px;
          color: #91a4bf;
          font-size: 10px;
        }
        .ins-report-details strong {
          display: block;
          color: #edf3fb;
          font-size: 12px;
          overflow-wrap: anywhere;
        }
        .ins-report-details p {
          margin: 0;
          color: #c2cede;
          font-size: 12px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        .ins-report-subsection {
          margin-top: 19px;
        }
        .ins-report-subsection h4 {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: #e5edf7;
          font-size: 12px;
        }
        .ins-report-subsection h4 svg {
          color: #ff963d;
        }
        .ins-report-empty {
          margin: 12px 0 0;
          color: #91a4bf;
          font-size: 11px;
          line-height: 1.7;
        }
        .ins-report-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
          margin: 14px 0 0;
          padding-left: 20px;
          color: #cbd5e1;
          font-size: 11px;
          line-height: 1.7;
        }
        .ins-report-list li::marker {
          color: #f59e0b;
        }
        .ins-report-list.recommendations li::marker {
          color: #22c55e;
        }
        .ins-report-disclaimer {
          margin: 15px 0 0;
          padding: 11px 13px;
          border: 1px solid var(--b);
          border-radius: 9px;
          background: #142238;
          color: #91a4bf;
          font-size: 10px;
          line-height: 1.7;
        }
        .ins-report-actions {
          position: sticky;
          bottom: -26px;
          padding: 14px 0 2px;
          background: #0e1929;
        }
        @media print {
          @page {
            size: A4;
            margin: 14mm;
          }
          body * {
            visibility: hidden !important;
          }
          .ins-report-modal,
          .ins-report-modal * {
            visibility: visible !important;
          }
          .ins-report-overlay {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            background: white !important;
            backdrop-filter: none !important;
          }
          .ins-report-modal {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: white !important;
            color: #111827 !important;
          }
          .ins-report-modal h2,
          .ins-report-modal h3,
          .ins-report-modal h4,
          .ins-report-modal strong {
            color: #111827 !important;
          }
          .ins-report-modal p,
          .ins-report-modal span,
          .ins-report-modal li {
            color: #374151 !important;
          }
          .ins-report-modal .ins-report-card,
          .ins-report-modal .ins-report-details > div,
          .ins-report-modal .ins-report-disclaimer {
            background: #f8fafc !important;
            border-color: #d1d5db !important;
            break-inside: avoid;
          }
          .ins-report-modal .ins-report-section {
            border-color: #d1d5db !important;
            break-inside: avoid;
          }
          .ins-report-modal .ins-report-header {
            border-color: #d1d5db !important;
          }
          .ins-report-modal .ins-report-actions,
          .ins-report-modal .ins-close {
            display: none !important;
          }
          .ins-report-modal .ins-report-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
          .ins-report-modal .ins-report-card strong {
            color: #111827 !important;
          }
        }
        @media (max-width: 650px) {
          .ins-report-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .ins-report-details {
            grid-template-columns: 1fr;
          }
          .ins-report-details > div.full {
            grid-column: auto;
          }
          .ins-report-modal {
            padding: 16px;
          }
          .ins-report-header h2 {
            font-size: 19px;
          }
        }
        .ins-policy-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
        }
        .ins-policy-selected-count {
          margin-left: auto;
          padding: 5px 11px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          color: var(--ins-text, inherit);
          background: var(--ins-surface, rgba(128, 128, 128, 0.12));
          border: 1px solid var(--ins-border, rgba(128, 128, 128, 0.25));
        }
        /* Two independent category columns */
        .ins-safety-policy-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          align-items: start;
          overflow: visible;
        }

        .ins-policy-column {
          display: flex;
          flex-direction: column;
          gap: 10px;
          min-width: 0;
          overflow: visible;
        }

        /* Individual category */
        .ins-policy-category {
          position: relative;
          width: 100%;
          min-width: 0;
          height: fit-content;
          align-self: start;

          border: 1px solid var(--ins-border, rgba(128, 128, 128, 0.25));
          border-radius: 10px;
          background: var(--ins-surface, transparent);
          overflow: visible;
        }

        .ins-policy-category[open] {
          z-index: 50;
          border-color: var(--ins-primary, #64748b);
        }

        /* Category heading */
        .ins-policy-category-header {
          display: flex !important;
          align-items: center;
          justify-content: space-between;
          gap: 12px;

          width: 100%;
          min-height: 44px;
          padding: 11px 13px;

          box-sizing: border-box;
          cursor: pointer;
          list-style: none;
          color: var(--ins-text, inherit);
        }

        /* Remove browser default arrow */
        .ins-policy-category-header::-webkit-details-marker {
          display: none;
        }

        .ins-policy-category-header::marker {
          content: "";
        }

        /* Category name */
        .ins-policy-category-name {
          font-size: 12px;
          font-weight: 650;
          line-height: 1.4;
          flex: 1;
          min-width: 0;
        }

        /* Count and custom arrow */
        .ins-policy-category-meta {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          flex-shrink: 0;
        }

        .ins-policy-count {
          padding: 4px 8px;
          border-radius: 20px;
          background: var(--ins-hover, rgba(128, 128, 128, 0.10));
          color: var(--ins-muted, #929eaf);
          font-size: 10px;
          white-space: nowrap;
        }

        .ins-policy-chevron {
          font-size: 15px;
          line-height: 1;
          color: var(--ins-muted, #929eaf);
          transition: transform 0.2s ease;
        }

        .ins-policy-category[open] .ins-policy-chevron {
          transform: rotate(180deg);
        }

        /* Floating options panel */
        .ins-policy-options {
          position: absolute;
          top: calc(100% - 1px);
          left: -1px;
          right: -1px;

          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 11px;

          background: var(--ins-panel-bg, #111c2c);
          border: 1px solid var(--ins-primary, #64748b);
          border-radius: 0 0 10px 10px;

          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.38);

          max-height: 250px;
          overflow-y: auto;
          box-sizing: border-box;
          z-index: 51;
        }

        .ins-policy-options::-webkit-scrollbar {
          width: 5px;
        }

        .ins-policy-options::-webkit-scrollbar-thumb {
          background: var(--ins-muted, #64748b);
          border-radius: 10px;
        }

        @media (max-width: 650px) {
          .ins-safety-policy-list {
            grid-template-columns: 1fr;
          }
        }
        .ins-claim-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 18px;
          width: 100%;
          align-items: start;
          box-sizing: border-box;
        }
        .ins-claim-row > * {
          width: 100%;
          min-width: 0;
        }
        .ins-claim-row .ins-input {
          display: block;
          width: 100%;
          min-width: 0;
          max-width: none;
          box-sizing: border-box;
        }
        .ins-claim-row label {
          display: block;
        }
        .ins-claim-row small {
          display: block;
          margin-top: 5px;
          line-height: 1.4;
        }
        @media (max-width: 600px) {
          .ins-claim-row {
            grid-template-columns: 1fr;
            gap: 14px;
          }
        }
        .ins-grid > .ins-claim-row {
          grid-column: 1 / -1 !important;
          display: grid !important;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
          gap: 18px !important;
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          box-sizing: border-box;
        }
        .ins-claim-row > .ins-field {
          display: flex !important;
          flex-direction: column !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          grid-column: auto !important;
        }
        .ins-claim-row .ins-input {
          display: block !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          box-sizing: border-box !important;
        }
        .ins-claim-row .ins-field-label {
          display: block;
          width: 100%;
        }
        .ins-claim-row .ins-field small {
          display: block;
          margin-top: 5px;
          line-height: 1.4;
        }
        @media (max-width: 600px) {
          .ins-grid > .ins-claim-row {
            grid-template-columns: minmax(0, 1fr) !important;
          }
        }
      `}</style>

      <header className="ins-head">
        <div>
          <div className="ins-eyebrow"><ShieldCheck size={15} />INSURANCE AND RISK OVERSIGHT</div>
          <h1>Insurance</h1>
          <p>Record policies and insurance cases for your projects, link them to safety inspections, and generate a report. Skip anything you do not know: the report lists what is missing.</p>
        </div>
        <button type="button" className="ins-btn primary" onClick={() => openCase(null)} disabled={projects.length === 0}>
          <Plus size={15} />
          New Case
        </button>
      </header>

      {localMode && !loading && (
        <div className="ins-notice">
          <LockKeyhole size={16} />
          <div>The insurance server is not connected yet, so records are saved on this device only. They will not be shared with other users or devices.</div>
        </div>
      )}
      {error && <div className="ins-error" role="alert">{error}</div>}

      <section className="ins-stats">
        <Stat label="Active policies" value={loading ? "—" : defaultPolicyCount} note="Predefined construction safety policies" icon={ShieldCheck} />
        <Stat label="Expiring in 60 days" value={loading ? "—" : overview.expiring} note="Active policies expiring within 60 days" icon={Clock3} />
        <Stat label="Claims pending" value={overview.pending} note={`${activeCases.length} open cases`} icon={ClipboardCheck} />
        <Stat label="Expenses recorded" value={inr(overview.expenses)} note="Across open cases" icon={Wallet} />
      </section>

      {/* PROJECT SAFETY ANALYTICS: searchable risk distribution and high-risk projects */}
      <section className="ins-analytics">
        <div className="ins-analytics-head">
          <div>
            <h2>Project safety analytics</h2>
            <p>Inspection-based risk overview, hazard counts, and projects that may need priority review.</p>
          </div>
          {analyticsSummary.averageScore !== null && (
            <Badge tone="medium">Average score: {analyticsSummary.averageScore}/100</Badge>
          )}
        </div>

        <div className="ins-analytics-filters">
          <input
            className="ins-analytics-search"
            type="search"
            aria-label="Search safety inspections"
            placeholder="Search inspection, project, or risk..."
            value={analyticsSearch}
            onChange={(event) => setAnalyticsSearch(event.target.value)}
          />
          <select
            className="ins-analytics-select"
            aria-label="Filter analytics by project"
            value={analyticsProject}
            onChange={(event) => setAnalyticsProject(event.target.value)}
          >
            <option value="all">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={String(project.id)}>
                {project.name || `Project ${project.id}`}
              </option>
            ))}
          </select>
        </div>

        <div className="ins-analytics-grid">
          <div className="ins-analytics-subpanel">
            <h3>Risk distribution · {analyticsSummary.total} inspections</h3>
            {analyticsRiskRows.map(([label, value, color]) => (
              <div className="ins-analytics-riskrow" key={label}>
                <span>{label}</span>
                <div className="ins-analytics-track">
                  <span style={{ width: `${analyticsSummary.total ? value / analyticsSummary.total * 100 : 0}%`, background: color }} />
                </div>
                <strong>{value}</strong>
              </div>
            ))}
            <div className="ins-analytics-empty">
              {analyticsSummary.hazards} recorded hazards · {analyticsSummary.critical + analyticsSummary.high} high/critical inspections
            </div>
          </div>

          <div className="ins-analytics-subpanel">
            <h3>Projects requiring attention</h3>
            {analyticsAttentionProjects.length === 0 ? (
              <div className="ins-analytics-empty">
                No high or critical-risk projects are recorded. This does not mean that every site is risk-free.
              </div>
            ) : (
              <div className="ins-analytics-attention">
                {analyticsAttentionProjects.map((project) => (
                  <div className="ins-analytics-project" key={project.id}>
                    <div>
                      <strong>{project.name}</strong>
                      <small>{project.inspections} inspections · {project.hazards} hazards</small>
                    </div>
                    <Badge tone={project.risk}>{cap(project.risk)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="ins-analytics-table">
          <div className="ins-panel-top">
            <div>
              <h2>Inspection evidence</h2>
              <p>Search results reflect the selected project and query.</p>
            </div>
            <span className="ins-tag">{analyticsInspections.length} records</span>
          </div>
          {loading ? (
            <div className="ins-empty">Loading inspection records…</div>
          ) : analyticsInspections.length === 0 ? (
            <div className="ins-empty">No matching inspection records were found.</div>
          ) : (
            <div className="ins-table-wrap">
              <table className="ins-table">
                <thead>
                  <tr><th>Inspection</th><th>Project</th><th>Date</th><th>Risk</th><th>Score</th></tr>
                </thead>
                <tbody>
                  {analyticsInspections.map((inspection, index) => {
                    const project = projects.find((p) => String(p.id) === inspectionProjectId(inspection));
                    return (
                      <tr key={inspection.id ?? index}>
                        <td>
                          <strong>{inspectionName(inspection, index)}</strong>
                          <small>{inspection.id ? `Record ID: ${inspection.id}` : "Inspection record"}</small>
                        </td>
                        <td>{inspection?.project?.name || inspection?.project_name || project?.name || "Unassigned project"}</td>
                        <td>{formatDate(inspectionDate(inspection))}</td>
                        <td><Badge tone={inspectionRisk(inspection)}>{inspection?.risk_assessment?.risk_level || inspection?.risk_assessment?.risk_classification || inspection?.risk_level || inspection?.risk_classification || "Unassessed"}</Badge></td>
                        <td>{inspectionScore(inspection) === null ? "—" : `${inspectionScore(inspection)}/100`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
      
      {/* INSURANCE NAVIGATION */}
      <div className="ins-tabs">
        <button
          type="button"
          className={tab === "cases" ? "on" : ""}
          onClick={() => setTab("cases")}
        >
          Cases
        </button>

        <button
          type="button"
          className={tab === "policies" ? "on" : ""}
          onClick={() => setTab("policies")}
        >
          Policies
        </button>
      </div>

      {/* CASES */}
      {tab === "cases" && (
        <section className="ins-panel">
          <div className="ins-panel-top">
            <div>
              <h2>Insurance cases</h2>
              <p>Injuries, damage, near misses and insurance expenses.</p>
            </div>
          </div>
          {loading ? (
            <div className="ins-empty">Loading cases...</div>
          ) : activeCases.length === 0 ? (
            <div className="ins-empty">{projects.length === 0 ? "Create a project first, then record insurance cases against it." : "No cases yet. Select \"New case\" to record your first one."}</div>
          ) : (
            <div className="ins-table-wrap">
              <table className="ins-table">
                <thead><tr><th>Case</th><th>Project</th><th>Site risk</th><th>Claim</th><th>Expense</th><th>Outstanding</th><th /></tr></thead>
                <tbody>
                  {activeCases.map((c) => {
                    const actual = toNum(c.actual_expense);
                    const outstanding = actual === null ? null : Math.max(0, actual - (toNum(c.insurer_paid) || 0) - (toNum(c.company_paid) || 0));
                    return (
                      <tr key={c.id} className={c.archived ? "archived" : ""}>
                        <td>
                          <strong>{c.case_name || labelOf(CASE_TYPES, c.case_type)}</strong>
                          <small>{labelOf(CASE_TYPES, c.case_type)} · {c.incident_date ? formatDate(c.incident_date) : "No date"}</small>
                        </td>
                        <td>{projectName(c)}</td>
                        <td><Badge tone={c.site_risk || "unknown"}>{c.site_risk ? cap(c.site_risk) : "Not linked"}</Badge></td>
                        <td>
                          <Badge tone={claimTone(c.claim_status)}>{labelOf(CLAIM_STATUS, c.claim_status, "Unknown")}</Badge>
                          {c.claim_reference && <small>{c.claim_reference}</small>}
                        </td>
                        <td>{inr(actual)}</td>
                        <td>{outstanding === null ? "—" : inr(outstanding)}</td>
                        <td>
                          <div className="ins-row-actions">
                            <button
                              type="button"
                              className="ins-btn small"
                              aria-label="Edit case"
                              onClick={() => openCase(c)}
                            >
                              <Pencil size={13} />
                            </button>

                            <button
                              type="button"
                              className="ins-btn small"
                              onClick={() => showCaseReport(c)}
                            >
                              <FileText size={13} />
                              Report
                            </button>

                            <button
                              type="button"
                              className="ins-btn small"
                              aria-label="D elete case"
                              title="Delete case"
                              onClick={() => handleDelete("cases", c)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* POLICIES */}
      {tab === "policies" && (
        <>
          {/* CONSTRUCTION SAFETY POLICY LIBRARY */}
          <section className="ins-panel">
            <div className="ins-panel-top">
              <div>
                <h2>Construction safety policy library</h2>
                <p>
                  Safety requirements used by ConstructSafe AI to evaluate
                  hazards and support inspection reviews.
                </p>
              </div>

              <span className="ins-tag">
                {totalSafetyPolicies} safety policies
              </span>
            </div>

            {safetyPolicies.length === 0 ? (
              <div className="ins-empty">
                No safety policies are available. Check the policies API.
              </div>
            ) : (
              <div className="ins-safety-policy-grid">
                {safetyPolicies.map((policy) => {
                  const rules = policy.rules || {};

                  const ruleEntries = Object.entries(rules).filter(
                    ([, value]) =>
                      value !== null &&
                      value !== undefined &&
                      value !== ""
                  );

                  return (
                    <article
                      className="ins-safety-policy-card"
                      key={policy.policy_code || policy.id}
                    >
                      <div className="ins-safety-policy-header">
                        <div>
                          <span className="ins-safety-policy-code">
                            {policy.policy_code}
                          </span>

                          <h3>
                            {policy.policy_name || policy.name}
                          </h3>
                        </div>

                        <Badge tone={riskCategory(policy.severity)}>
                          {policy.severity || "Medium"}
                        </Badge>
                      </div>

                      <div className="ins-safety-policy-meta">
                        {policy.category || "General safety"}
                      </div>

                      <p className="ins-safety-policy-description">
                        {policy.description || "No description provided."}
                      </p>

                      {ruleEntries.length > 0 && (
                        <div className="ins-safety-policy-rules">
                          <h4>Policy requirements</h4>

                          <ul>
                            {ruleEntries.map(([key, value]) => {
                              const label = key
                                .replace(/_/g, " ")
                                .replace(/\b\w/g, (char) => char.toUpperCase());

                              const readableValue = Array.isArray(value)
                                ? value.join(", ")
                                : typeof value === "object"
                                  ? JSON.stringify(value)
                                  : String(value);

                              return (
                                <li key={key}>
                                  <strong>{label}:</strong>{" "}
                                  {readableValue}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      <div className="ins-safety-policy-footer">
                        <span>
                          {policy.is_mandatory !== false
                            ? "Mandatory policy"
                            : "Recommended policy"}
                        </span>

                        {policy.requires_human_review && (
                          <span>Human review required</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* EXISTING INSURANCE POLICIES */}
          <section className="ins-panel">
            <div className="ins-panel-top">
              <div>
                <h2>Insurance policies</h2>
                <p>Cover that applies to your projects.</p>
              </div>

              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                {/* {archivedToggle} */}

                <button
                  type="button"
                  className="ins-btn"
                  onClick={() => {
                    setPolicyForm(emptyPolicy());
                    setFormError("");
                  }}
                >
                  <Plus size={15} />
                  Add policy
                </button>
              </div>
            </div>

            {loading ? (
              <div className="ins-empty">Loading insurance policies...</div>
            ) : policies.length === 0 ? (
              <div className="ins-empty">
                No insurance policies have been saved yet.
                <br />
                Select "Add policy" to create your first policy.
              </div>
            ) : (
              <div className="ins-table-wrap">
                <table className="ins-table">
                  <thead>
                    <tr>
                      <th>Policy</th>
                      <th>Project</th>
                      <th>Insurer</th>
                      <th>Coverage type</th>
                      <th>Coverage amount</th>
                      <th>Expiry date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {policies.map((policy) => (
                      <tr
                        key={policy.id}
                        className={isPolicyArchived(policy) ? "archived" : ""}
                      >
                        <td>
                          <strong>{policyDisplayName(policy)}</strong>

                          <small>
                            {policy.policy_number
                              ? `Policy No: ${policy.policy_number}`
                              : "Policy number not provided"}
                          </small>
                        </td>

                        <td>
                          {policy.project_id
                            ? projectName(policy)
                            : "All projects"}
                        </td>

                        <td>{policy.insurer || "Not provided"}</td>

                        <td>{policy.coverage_type || "Not provided"}</td>

                        <td>
                          {inr(toNum(policy.coverage_amount))}
                        </td>

                        <td>
                          {policy.expiry_date
                            ? formatDate(policy.expiry_date)
                            : "Not provided"}
                        </td>

                        <td>
                          <Badge
                            tone={
                              policy.archived
                                ? "unknown"
                                : daysUntil(policy.expiry_date) !== null &&
                                  daysUntil(policy.expiry_date) < 0
                                ? "high"
                                : "low"
                            }
                          >
                            {policy.archived
                              ? "Archived"
                              : daysUntil(policy.expiry_date) !== null &&
                                daysUntil(policy.expiry_date) < 0
                              ? "Expired"
                              : "Active"}
                          </Badge>
                        </td>

                        <td>
                          <div className="ins-row-actions">
                            <button
                              type="button"
                              className="ins-btn small"
                              title="Edit policy"
                              aria-label="Edit policy"
                              onClick={() => {
                                setPolicyForm(
                                  fromRecord(emptyPolicy(), policy)
                                );
                                setFormError("");
                              }}
                            >
                              <Pencil size={13} />
                            </button>

                            <button
                              type="button"
                              className="ins-btn small"
                              title="Delete policy"
                              aria-label="Delete policy"
                              onClick={() =>
                                handleDelete("policies", policy)
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <footer className="ins-foot"><LockKeyhole size={12} />ConstructSafe AI · Insurance records belong to your signed-in workspace.</footer>

      {/* CASE REPORT OVERLAY */}
      {report && (
        <div
          className="ins-overlay ins-report-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setReport(null);
            }
          }}
        >
          <section
            className="ins-modal ins-report-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Insurance case report"
          >
            {/* Report header */}
            <div className="ins-report-header">
              <div>
                <div className="ins-eyebrow">
                  <ShieldCheck size={14} />
                  CONSTRUCTSAFE AI · INSURANCE
                </div>

                <h2>{report.title}</h2>

                <p>
                  Case record and supporting safety evidence
                </p>

                <span className="ins-report-date">
                  Generated: {report.generatedAt.toLocaleString()}
                </span>
              </div>

              <button
                type="button"
                className="ins-close"
                onClick={() => setReport(null)}
                aria-label="Close report"
              >
                <X size={16} />
              </button>
            </div>

            {/* Financial summary */}
            <div className="ins-report-section">
              <h3>Financial overview</h3>

              <div className="ins-report-summary">
                <div className="ins-report-card">
                  <span>Actual expenses</span>
                  <strong>{inr(report.totals.actual)}</strong>
                </div>

                <div className="ins-report-card">
                  <span>Insurer paid</span>
                  <strong>{inr(report.totals.insurerPaid)}</strong>
                </div>

                <div className="ins-report-card">
                  <span>Project paid</span>
                  <strong>{inr(report.totals.projectPaid)}</strong>
                </div>

                <div className="ins-report-card highlight">
                  <span>Still unpaid</span>
                  <strong>{inr(report.totals.unpaid)}</strong>
                </div>
              </div>
            </div>

            {/* Recorded case information */}
            {report.cases.map((c) => {
              const linkedInspection = inspections.find(
                (i) => String(i.id) === String(c.inspection_id)
              );

              const linkedPolicy = policies.find(
                (p) => String(p.id) === String(c.policy_id)
              );

              const outstanding =
                toNum(c.actual_expense) === null
                  ? null
                  : Math.max(
                      0,
                      (toNum(c.actual_expense) || 0) -
                        (toNum(c.insurer_paid) || 0) -
                        (toNum(c.company_paid) || 0)
                    );

              return (
                <div key={c.id} className="ins-report-section">
                  <div className="ins-report-section-heading">
                    <div>
                      <h3>Recorded case details</h3>
                      <p>Information entered in the insurance case record</p>
                    </div>

                    <Badge tone={claimTone(c.claim_status)}>
                      {labelOf(CLAIM_STATUS, c.claim_status, "Unknown claim status")}
                    </Badge>
                  </div>

                  <div className="ins-report-details">
                    <div>
                      <span>Case name</span>
                      <strong>{c.case_name || "Not provided"}</strong>
                    </div>

                    <div>
                      <span>Case type</span>
                      <strong>{labelOf(CASE_TYPES, c.case_type)}</strong>
                    </div>

                    <div>
                      <span>Project</span>
                      <strong>{projectName(c)}</strong>
                    </div>

                    <div>
                      <span>Incident date</span>
                      <strong>{formatDate(c.incident_date)}</strong>
                    </div>

                    <div className="full">
                      <span>Description</span>
                      <p>{c.description || "No description was recorded."}</p>
                    </div>
                  </div>

                  {/* Injury details */}
                  {c.case_type === "injury" && (
                    <div className="ins-report-subsection">
                      <h4>Injury information</h4>

                      <div className="ins-report-details">
                        <div>
                          <span>Employee reference</span>
                          <strong>{c.employee_ref || "Not provided"}</strong>
                        </div>

                        <div>
                          <span>Injury type</span>
                          <strong>{c.injury_type || "Not provided"}</strong>
                        </div>

                        <div>
                          <span>Severity</span>
                          <strong>{labelOf(SEVERITIES, c.severity)}</strong>
                        </div>

                        <div>
                          <span>Workdays lost</span>
                          <strong>{c.workdays_lost || "Not provided"}</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Claim information */}
                  <div className="ins-report-subsection">
                    <h4>Claim and payment details</h4>

                    <div className="ins-report-details">
                      <div>
                        <span>Claim reference</span>
                        <strong>{c.claim_reference || "Not provided"}</strong>
                      </div>

                      <div>
                        <span>Estimated claim</span>
                        <strong>{inr(toNum(c.estimated_claim))}</strong>
                      </div>

                      <div>
                        <span>Actual expense</span>
                        <strong>{inr(toNum(c.actual_expense))}</strong>
                      </div>

                      <div>
                        <span>Outstanding amount</span>
                        <strong>
                          {outstanding === null ? "Not provided" : inr(outstanding)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Inspection information */}
                  <div className="ins-report-subsection">
                    <h4>
                      <ShieldCheck size={15} />
                      Linked safety inspection
                    </h4>

                    {linkedInspection ? (
                      <div className="ins-report-details">
                        <div>
                          <span>Inspection</span>
                          <strong>{inspectionName(linkedInspection)}</strong>
                        </div>

                        <div>
                          <span>Inspection date</span>
                          <strong>{formatDate(inspectionDate(linkedInspection))}</strong>
                        </div>

                        <div>
                          <span>Risk level</span>
                          <strong>
                            {cap(inspectionRisk(linkedInspection))}
                          </strong>
                        </div>

                        <div>
                          <span>Risk score</span>
                          <strong>
                            {inspectionScore(linkedInspection) ?? "Not available"}
                          </strong>
                        </div>

                        <div>
                          <span>Recorded hazards</span>
                          <strong>{inspectionHazards(linkedInspection)}</strong>
                        </div>
                      </div>
                    ) : (
                      <p className="ins-report-empty">
                        No safety inspection is linked to this case.
                      </p>
                    )}
                  </div>

                  {/* Insurance policy information */}
                  <div className="ins-report-subsection">
                    <h4>
                      <Building2 size={15} />
                      Linked insurance policy
                    </h4>

                    {linkedPolicy ? (
                      <div className="ins-report-details">
                        <div>
                          <span>Policy name</span>
                          <strong>{policyDisplayName(linkedPolicy)}</strong>
                        </div>

                        <div>
                          <span>Insurer</span>
                          <strong>{linkedPolicy.insurer || "Not provided"}</strong>
                        </div>

                        <div>
                          <span>Policy number</span>
                          <strong>{linkedPolicy.policy_number || "Not provided"}</strong>
                        </div>

                        <div>
                          <span>Coverage type</span>
                          <strong>{linkedPolicy.coverage_type || "Not provided"}</strong>
                        </div>

                        <div>
                          <span>Coverage amount</span>
                          <strong>{inr(toNum(linkedPolicy.coverage_amount))}</strong>
                        </div>

                        <div>
                          <span>Expiry date</span>
                          <strong>{formatDate(linkedPolicy.expiry_date)}</strong>
                        </div>
                      </div>
                    ) : (
                      <p className="ins-report-empty">
                        No insurance policy is linked to this case.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Missing information */}
            <div className="ins-report-section">
              <h3>Information requiring attention</h3>

              {report.gaps.length > 0 ? (
                <ul className="ins-report-list">
                  {report.gaps.map((gap, index) => (
                    <li key={index}>{gap}</li>
                  ))}
                </ul>
              ) : (
                <p className="ins-report-empty">
                  No missing information was identified in these records.
                </p>
              )}
            </div>

            {/* Generated guidance */}
            <div className="ins-report-section">
              <h3>Suggested follow-up actions</h3>

              <ul className="ins-report-list recommendations">
                {report.recs.map((recommendation, index) => (
                  <li key={index}>{recommendation}</li>
                ))}
              </ul>

              <p className="ins-report-disclaimer">
                These suggestions are generated from the recorded information.
                They are not an insurer assessment, an approved claim, or a
                confirmation of insurance coverage.
              </p>
            </div>

            {/* Footer actions */}
            <div className="ins-modal-foot ins-report-actions">
              <button
                type="button"
                className="ins-btn"
                onClick={() => setReport(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="ins-btn primary"
                onClick={download}
              >
                <Download size={15} />
                Print / Save as PDF
              </button>
            </div>
          </section>
        </div>
      )}

      {/* CASE FORM */}
      {caseForm && (
        <div className="ins-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) setCaseForm(null); }}>
          <section className="ins-modal" role="dialog" aria-modal="true" aria-label={caseForm.id ? "Edit insurance case" : "New insurance case"}>
            <div className="ins-modal-head">
              <h2>{caseForm.id ? "Edit insurance case" : "New insurance case"}</h2>
              <button type="button" className="ins-close" onClick={() => setCaseForm(null)} aria-label="Close" disabled={saving}><X size={16} /></button>
            </div>

            <div className="ins-steps">
              {steps.map((s, i) => <span key={s} className={i === step ? "on" : i < step ? "done" : ""}>{s}</span>)}
            </div>

            {stepName === "Case" && (
              <div className="ins-grid">
                <Field label="What kind of case is this?" full required>
                  <div className="ins-chips">
                    {CASE_TYPES.map((t) => (
                      <button key={t.value} type="button" className={caseForm.case_type === t.value ? "on" : ""} onClick={() => setC("case_type", t.value)}>{t.label}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Project" required>
                  <select className="ins-input" value={caseForm.project_id} onChange={(e) => setCaseForm((f) => ({ ...f, project_id: e.target.value, inspection_id: "", inspection_name: "", site_risk: "", hazard_count: "" }))}>
                    <option value="">Select a project</option>
                    {projects.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Date" required>
                  <input className="ins-input" type="date" max={today()} value={caseForm.incident_date} onChange={(e) => setC("incident_date", e.target.value)} />
                </Field>
                <Field label="Case name" required full>
                  <input className="ins-input" maxLength={180} value={caseForm.case_name} onChange={(e) => setC("case_name", e.target.value)} placeholder="e.g. Worker fall at north scaffold" />
                </Field>
                <Field label="Linked safety inspection" hint="Fills in site risk and hazards for you." full>
                  <select className="ins-input" value={caseForm.inspection_id} onChange={(e) => pickInspection(e.target.value)}>
                    <option value="">None</option>
                    {formInspections.map((i, idx) => <option key={i.id ?? idx} value={String(i.id)}>{inspectionName(i, idx)}</option>)}
                  </select>
                </Field>
                {caseForm.inspection_id && (
                  <div className="ins-linked ins-field full">
                    Site risk <Badge tone={caseForm.site_risk || "unknown"}>{caseForm.site_risk || "unknown"}</Badge>
                    {caseForm.hazard_count !== "" && <>· {caseForm.hazard_count} hazards recorded</>}
                  </div>
                )}
                <Field label="What happened? (optional)" full>
                  <textarea className="ins-input" maxLength={5000} value={caseForm.description} onChange={(e) => setC("description", e.target.value)} placeholder="One or two sentences" />
                </Field>
              </div>
            )}

            {stepName === "Injury" && (
              <div className="ins-grid">
                <Field label="Employee ID or role" hint="No full name needed.">
                  <input className="ins-input" value={caseForm.employee_ref} onChange={(e) => setC("employee_ref", e.target.value)} placeholder="e.g. EMP-014 or Mason" />
                </Field>
                <Field label="Injury type">
                  <select className="ins-input" value={caseForm.injury_type} onChange={(e) => setC("injury_type", e.target.value)}>
                    <option value="">Select</option>
                    {INJURY_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Severity">
                  <select className="ins-input" value={caseForm.severity} onChange={(e) => setC("severity", e.target.value)}>
                    <option value="">Select</option>
                    {SEVERITIES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </Field>
                <Field label="Workdays lost">
                  <input className="ins-input" type="number" min="0" step="1" value={caseForm.workdays_lost} onChange={(e) => setC("workdays_lost", e.target.value)} />
                </Field>
              </div>
            )}

            {stepName === "Costs" && (
              <div className="ins-grid">
                <Field
                  label={
                    <div className="ins-policy-heading">
                      <span>Linked safety policies</span>
                      <span className="ins-policy-selected-count">
                        Selected policies:{" "}
                        {(caseForm.selected_safety_policy_codes || []).length}
                      </span>
                    </div>
                  }
                  hint="Select the construction safety policies associated with this insurance case."
                  full
                >
                  <div className="ins-safety-policy-list" ref={safetyPolicyPickerRef}>
                    {[0, 1].map((columnIndex) => {
                      const columnCategories = safetyPolicyCategories.filter(
                        (_, index) => index % 2 === columnIndex
                      );

                      return (
                        <div className="ins-policy-column" key={columnIndex}>
                          {columnCategories.map((category) => (
                            <details
                              key={category.category}
                              className="ins-policy-category"
                              open={openSafetyPolicyCategory === category.category}
                            >
                              <summary
                                className="ins-policy-category-header"
                                onClick={(e) => {
                                  e.preventDefault();
                                  setOpenSafetyPolicyCategory((current) =>
                                    current === category.category
                                      ? null
                                      : category.category
                                  );
                                }}
                              >
                                <span className="ins-policy-category-name">
                                  {category.category}
                                </span>

                                <span className="ins-policy-category-meta">
                                  {(() => {
                                    const selected =
                                      caseForm.selected_safety_policy_codes || [];

                                    const selectedCount = category.policies.filter(
                                      (policy) => selected.includes(policy.policy_code)
                                    ).length;

                                    return selectedCount > 0 ? (
                                      <span className="ins-policy-count">
                                        {selectedCount} selected
                                      </span>
                                    ) : null;
                                  })()}

                                  <span className="ins-policy-chevron">⌄</span>
                                </span>
                              </summary>

                              <div className="ins-policy-options">
                                {category.policies.map((policy) => {
                                  const selected =
                                    caseForm.selected_safety_policy_codes || [];

                                  const isSelected = selected.includes(
                                    policy.policy_code
                                  );

                                  return (
                                    <label
                                      key={policy.policy_code}
                                      className={`ins-policy-option ${
                                        isSelected ? "selected" : ""
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={(e) => {
                                          setC(
                                            "selected_safety_policy_codes",
                                            e.target.checked
                                              ? [...selected, policy.policy_code]
                                              : selected.filter(
                                                  (code) => code !== policy.policy_code
                                                )
                                          );
                                        }}
                                      />

                                      <span className="ins-policy-option-content">
                                        <span className="ins-policy-option-title">
                                          {policy.policy_name}
                                        </span>
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </details>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </Field>

                <div className="ins-claim-row">
                  <Field label="Claim status">
                    <select
                      className="ins-input"
                      value={caseForm.claim_status}
                      onChange={(e) =>
                        setC("claim_status", e.target.value)
                      }
                    >
                      <option value="">Select</option>

                      {CLAIM_STATUS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field
                    label="Claim reference"
                    hint="The insurer's claim number, if one has been issued."
                  >
                    <input
                      className="ins-input"
                      type="text"
                      maxLength={120}
                      value={caseForm.claim_reference}
                      onChange={(e) =>
                        setC("claim_reference", e.target.value)
                      }
                      placeholder="Enter claim reference"
                    />
                  </Field>
                </div>
                <div className="ins-grid ins-field full">
                  <Field label="Claim estimate (INR)">
                    <input className="ins-input" type="number" min="0" step="0.01" value={caseForm.estimated_claim} onChange={(e) => setC("estimated_claim", e.target.value)} />
                  </Field>
                  <Field label="Actual expense (INR)">
                    <input className="ins-input" type="number" min="0" step="0.01" value={caseForm.actual_expense} onChange={(e) => setC("actual_expense", e.target.value)} />
                  </Field>
                  <Field label="Paid by insurer (INR)">
                    <input className="ins-input" type="number" min="0" step="0.01" value={caseForm.insurer_paid} onChange={(e) => setC("insurer_paid", e.target.value)} />
                  </Field>
                  <Field label="Paid by project (INR)">
                    <input className="ins-input" type="number" min="0" step="0.01" value={caseForm.company_paid} onChange={(e) => setC("company_paid", e.target.value)} />
                  </Field>
                </div>
                <div className="ins-linked ins-field full">
                  Still unpaid: <strong>{toNum(caseForm.actual_expense) === null ? "Enter the expense" : inr(Math.max(0, (toNum(caseForm.actual_expense) || 0) - (toNum(caseForm.insurer_paid) || 0) - (toNum(caseForm.company_paid) || 0)))}</strong>
                </div>
              </div>
            )}

            {formError && <p className="ins-form-error" role="alert">{formError}</p>}

            <div className="ins-modal-foot">
              {step > 0 && <button type="button" className="ins-btn" onClick={() => { setFormError(""); setStep((s) => s - 1); }} disabled={saving}>Back</button>}
              {step < steps.length - 1 ? (
                <button type="button" className="ins-btn primary" onClick={next}>Next</button>
              ) : (
                <button type="button" className="ins-btn primary" onClick={saveCase} disabled={saving}>{saving ? "Saving..." : caseForm.id ? "Save changes" : "Save case"}</button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* POLICY FORM */}
      {policyForm && (
        <div className="ins-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) setPolicyForm(null); }}>
          <section className="ins-modal" role="dialog" aria-modal="true" aria-label={policyForm.id ? "Edit policy" : "Add policy"}>
            <div className="ins-modal-head">
              <h2>{policyForm.id ? "Edit insurance policy" : "Add insurance policy"}</h2>
              <button type="button" className="ins-close" onClick={() => setPolicyForm(null)} aria-label="Close" disabled={saving}><X size={16} /></button>
            </div>
            <div className="ins-grid">
              <Field label="Policy name" required>
                <input className="ins-input" value={policyForm.name} onChange={(e) => setP("name", e.target.value)} placeholder="e.g. Site workers cover" />
              </Field>
              <Field label="Applies to">
                <select className="ins-input" value={policyForm.project_id} onChange={(e) => setP("project_id", e.target.value)}>
                  <option value="">All projects</option>
                  {projects.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Insurer">
                <input className="ins-input" value={policyForm.insurer} onChange={(e) => setP("insurer", e.target.value)} />
              </Field>
              <Field label="Policy number">
                <input className="ins-input" value={policyForm.policy_number} onChange={(e) => setP("policy_number", e.target.value)} />
              </Field>
              <Field label="Coverage type">
                <select className="ins-input" value={policyForm.coverage_type} onChange={(e) => setP("coverage_type", e.target.value)}>
                  <option value="">Select</option>
                  {COVERAGE_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Expiry date">
                <input className="ins-input" type="date" value={policyForm.expiry_date} onChange={(e) => setP("expiry_date", e.target.value)} />
              </Field>
              <Field label="Coverage amount (INR)">
                <input className="ins-input" type="number" min="0" step="0.01" value={policyForm.coverage_amount} onChange={(e) => setP("coverage_amount", e.target.value)} />
              </Field>
              <Field label="Premium (INR)">
                <input className="ins-input" type="number" min="0" step="0.01" value={policyForm.premium} onChange={(e) => setP("premium", e.target.value)} />
              </Field>
            </div>
            {formError && <p className="ins-form-error" role="alert">{formError}</p>}
            <div className="ins-modal-foot">
              <button type="button" className="ins-btn" onClick={() => setPolicyForm(null)} disabled={saving}>Cancel</button>
              <button type="button" className="ins-btn primary" onClick={savePolicy} disabled={saving}>{saving ? "Saving..." : policyForm.id ? "Save changes" : "Save policy"}</button>
            </div>
          </section>
        </div>
      )}
      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmation && (
        <div
          className="ins-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setDeleteConfirmation(null);
            }
          }}
        >
          <section
            className="ins-modal ins-delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-confirmation-title"
            aria-describedby="delete-confirmation-description"
          >
            <div className="ins-delete-icon">
              <Trash2 size={23} />
            </div>

            <div className="ins-delete-content">
              <h2 id="delete-confirmation-title">
                Delete {deleteConfirmation.kind === "cases" ? "case" : "policy"}?
              </h2>

              <p id="delete-confirmation-description">
                Are you sure you want to permanently delete{" "}
                <strong>
                  {deleteConfirmation.kind === "cases"
                    ? deleteConfirmation.item.case_name || "this case"
                    : policyDisplayName(deleteConfirmation.item)}
                </strong>
                ?
              </p>

              <span className="ins-delete-warning">
                This action cannot be undone.
              </span>
            </div>

            <div className="ins-modal-foot">
              <button
                type="button"
                className="ins-btn"
                onClick={() => setDeleteConfirmation(null)}
              >
                No, cancel
              </button>

              <button
                type="button"
                className="ins-btn ins-delete-confirm"
                onClick={confirmDelete}
              >
                <Trash2 size={14} />
                Yes, delete
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}