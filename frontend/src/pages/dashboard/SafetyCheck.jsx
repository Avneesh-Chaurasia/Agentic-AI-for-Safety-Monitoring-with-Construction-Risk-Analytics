import { useEffect, useMemo, useRef, useState } from "react";

import { Link } from "react-router-dom";

import {

  AlertTriangle,

  ArrowLeft,

  Camera,

  CheckCircle2,

  Clock3,

  FileImage,

  ImagePlus,

  LoaderCircle,

  MapPin,

  RefreshCw,

  ShieldAlert,

  ShieldCheck,

  Sparkles,

  Upload,

  X,

} from "lucide-react";

// FastAPI backend — inspection, projects and image endpoints.
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const getAuthToken = () =>

  localStorage.getItem("constructsafe_access_token") ||

  sessionStorage.getItem("constructsafe_access_token");

const fetchProtectedImage = async (imagePath) => {
  if (!imagePath || typeof imagePath !== "string") {
    throw new Error("Image URL was not returned by the backend.");
  }

  const token = getAuthToken();

  if (!token) {
    throw new Error("Authentication token not found.");
  }

  let imageUrl;

  try {
    imageUrl = new URL(imagePath, `${API_BASE_URL}/`);
  } catch {
    throw new Error("The backend returned an invalid image URL.");
  }

  const apiOrigin = new URL(API_BASE_URL).origin;

  // Prevent requests to unexpected external origins.
  if (imageUrl.origin !== apiOrigin) {
    throw new Error(
      "The image URL does not belong to the configured API."
    );
  }

  const response = await fetch(imageUrl.href, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "image/*",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Unable to load inspection image (${response.status}).`
    );
  }

  const imageBlob = await response.blob();

  if (!imageBlob.type.startsWith("image/")) {
    throw new Error(
      "The backend response is not a valid image."
    );
  }

  return URL.createObjectURL(imageBlob);
};

export default function SafetyCheck() {

  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);

  const [previewUrl, setPreviewUrl] = useState("");

  const [inspectionName, setInspectionName] = useState("");

  const [siteLocation, setSiteLocation] = useState("");

  const [projects, setProjects] = useState([]);

  const [selectedProjectId, setSelectedProjectId] = useState("");

  const [projectsLoading, setProjectsLoading] = useState(true);

  const [projectError, setProjectError] = useState("");

  const [notes, setNotes] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [error, setError] = useState("");

  const [result, setResult] = useState(null);

  const [dragActive, setDragActive] = useState(false);


  const [annotatedImageUrl, setAnnotatedImageUrl] = useState(null);
  const [ppeImageUrl, setPpeImageUrl] = useState(null);

  const [annotatedImageError, setAnnotatedImageError] = useState("");
  const [ppeImageError, setPpeImageError] = useState("");

  // Create and clean up the local image preview.

  useEffect(() => {

    if (!file) {

      setPreviewUrl("");

      return undefined;

    }

    const objectUrl = URL.createObjectURL(file);

    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);

  }, [file]);

  // Release authenticated image URLs when they are replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (annotatedImageUrl) {
        URL.revokeObjectURL(annotatedImageUrl);
      }

      if (ppeImageUrl) {
        URL.revokeObjectURL(ppeImageUrl);
      }
    };
  }, [annotatedImageUrl, ppeImageUrl]);

  // Load the signed-in user's projects.

  useEffect(() => {

    let isMounted = true;

    async function fetchProjects() {

      try {

        setProjectsLoading(true);

        setProjectError("");

        const token = getAuthToken();

        if (!token) {

          throw new Error("Please sign in to load your projects.");

        }

        const response = await fetch(`${API_BASE_URL}/api/projects/`, {

          method: "GET",

          headers: {

            Authorization: `Bearer ${token}`,

            Accept: "application/json",

          },

        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {

          throw new Error(

            data.detail || data.message || "Unable to load your projects."

          );

        }

        const projectList = Array.isArray(data)

          ? data

          : Array.isArray(data.projects)

            ? data.projects

            : Array.isArray(data.items)

              ? data.items

              : [];

        if (isMounted) {

          setProjects(projectList);

        }

      } catch (err) {

        if (isMounted) {

          setProjectError(err.message || "Unable to load projects.");

        }

      } finally {

        if (isMounted) {

          setProjectsLoading(false);

        }

      }

    }

    fetchProjects();

    return () => {

      isMounted = false;

    };

  }, []);

  const findings = useMemo(

    () => normalizeFindings(result),

    [result]

  );

  const summary = useMemo(() => {

    const counts = {

      Critical: 0,

      High: 0,

      Medium: 0,

      Low: 0,

    };

    findings.forEach((finding) => {

      counts[finding.severity] += 1;

    });

    return counts;

  }, [findings]);

  function selectFile(selectedFile) {

    if (!selectedFile) return;
    setError("");
    setAnnotatedImageError("");
    setPpeImageError("");
    setResult(null);
    setAnnotatedImageUrl(null);
    setPpeImageUrl(null);

    if (!selectedFile.type.startsWith("image/")) {

      setError("Please select a valid image file, such as JPG, PNG, or WEBP.");

      return;

    }

    if (selectedFile.size > MAX_FILE_SIZE) {

      setError("The image exceeds 10 MB. Please choose a smaller image.");

      return;

    }

    setFile(selectedFile);

    if (!inspectionName.trim()) {

      setInspectionName(

        selectedFile.name

          .replace(/\.[^/.]+$/, "")

          .replace(/[_-]+/g, " ")

      );

    }

  }

  function clearImage() {
    setFile(null);
    setResult(null);

    setAnnotatedImageUrl(null);
    setPpeImageUrl(null);

    setAnnotatedImageError("");
    setPpeImageError("");

    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function runInspection(event) {
    event.preventDefault();

    if (!file) {
      setError("Upload a site image before starting the inspection.");
      return;
    }

    setIsAnalyzing(true);
    setError("");
    setAnnotatedImageError("");
    setPpeImageError("");

    setResult(null);
    setAnnotatedImageUrl(null);
    setPpeImageUrl(null);

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Please sign in before running an inspection.");
      }

      const formData = new FormData();

      // IMPORTANT: Backend expects the field name "files".
      formData.append("files", file);

      formData.append(
        "inspection_name",
        inspectionName.trim() || "Safety Inspection"
      );

      if (siteLocation.trim()) {
        formData.append("location", siteLocation.trim());
      }

      if (notes.trim()) {
        formData.append("notes", notes.trim());
      }

      if (selectedProjectId) {
        formData.append("project_id", selectedProjectId);
      }

      console.log("Submitting inspection:", {
        endpoint: `${API_BASE_URL}/api/inspections/upload`,
        filename: file.name,
        size: file.size,
        contentType: file.type,
        formFields: [...formData.keys()],
      });

      const response = await fetch(
        `${API_BASE_URL}/api/inspections/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            // Do not manually set Content-Type.
            // The browser adds the multipart boundary.
          },
          body: formData,
        }
      );

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = responseData.detail || responseData.message;

        throw new Error(
          typeof detail === "string"
            ? detail
            : detail
              ? JSON.stringify(detail)
              : `Inspection failed with status ${response.status}.`
        );
      }

      console.log("Inspection response:", responseData);

      // Display the returned inspection data.
      setResult(responseData);

      // Retrieve the annotated image URLs.
      const annotatedUrl = responseData.annotated_image_url;

      const ppeUrl =
        responseData.ppe_annotated_image_url ||
        responseData.ppe_image_url;

      const imageRequests = [];

      if (annotatedUrl) {
        imageRequests.push({
          type: "annotated",
          promise: fetchProtectedImage(annotatedUrl),
        });
      } else {
        setAnnotatedImageError(
          "The backend did not return an annotated image URL."
        );
      }

      if (ppeUrl) {
        imageRequests.push({
          type: "ppe",
          promise: fetchProtectedImage(ppeUrl),
        });
      } else {
        setPpeImageError(
          "The backend did not return a PPE annotated image URL."
        );
      }

      // Load both images independently.
      const imageResults = await Promise.allSettled(
        imageRequests.map((request) => request.promise)
      );

      imageResults.forEach((imageResult, index) => {
        const imageType = imageRequests[index].type;

        if (imageResult.status === "fulfilled") {
          if (imageType === "annotated") {
            setAnnotatedImageUrl(imageResult.value);
          }

          if (imageType === "ppe") {
            setPpeImageUrl(imageResult.value);
          }
        } else {
          const message =
            imageResult.reason?.message ||
            "Unable to retrieve the image.";

          if (imageType === "annotated") {
            setAnnotatedImageError(message);
          }

          if (imageType === "ppe") {
            setPpeImageError(message);
          }
        }
      });
    } catch (inspectionError) {
      console.error("Safety inspection error:", inspectionError);

      setError(
        inspectionError.message ||
          "Unable to connect to the inspection service. Check that FastAPI is running."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function resetInspection() {

    clearImage();

    setInspectionName("");

    setSiteLocation("");

    setSelectedProjectId("");

    setNotes("");

    setProjectError("");

  }

  const totalFindings = findings.length;

  // YOLO detections represent individual detected objects.

  const detectedObjects = Array.isArray(result?.detection_summary?.detections)

    ? result.detection_summary.detections

    : Array.isArray(result?.detections)

      ? result.detections

      : [];

  const totalDetections = detectedObjects.length;

  const objectCounts = detectedObjects.reduce((counts, item) => {

    const name = String(

      item.class_name || item.class || "Unknown"

    )

      .toLowerCase()

      .replace(/[\s-]+/g, "_");

    counts[name] = (counts[name] || 0) + 1;

    return counts;

  }, {});

  const totalWorkers = objectCounts.person || 0;

  const helmetCount = objectCounts.helmet || 0;

  const vestCount = objectCounts.vest || 0;

  const noHelmetCount = objectCounts.no_helmet || 0;

  const noVestCount = objectCounts.no_vest || 0;

  // Only display worker-level PPE statistics when the backend provides matching data.

  const workerPPEAvailable = Array.isArray(result?.worker_summaries);

  const workerSummaries = workerPPEAvailable

    ? result.worker_summaries

    : [];

  const workersWithHelmet = workerSummaries.filter(

    (worker) => worker.has_helmet === true

  ).length;

  const workersWithVest = workerSummaries.filter(

    (worker) => worker.has_vest === true

  ).length;

  const workersWithoutHelmet = workerSummaries.filter(

    (worker) => worker.has_helmet === false

  ).length;

  const workersWithoutVest = workerSummaries.filter(

    (worker) => worker.has_vest === false

  ).length;

  const riskLevel =

    result?.risk_assessment?.risk_level || getOverallRisk(findings);

  return (

    <div className="sc-page">

      <style>{`

        .sc-page{--sc-bg:#0b1220;--sc-panel:#111c2e;--sc-panel-2:#152238;--sc-border:rgba(148,163,184,.18);--sc-text:#edf3fb;--sc-muted:#93a4ba;--sc-orange:#ff8a3d;--sc-orange-soft:rgba(255,138,61,.12);color:var(--sc-text);width:100%;min-width:0;padding:0;background:radial-gradient(ellipse at 85% 0%,rgba(255,138,61,.07),transparent 32%),transparent;box-sizing:border-box}

        .sc-page *{box-sizing:border-box}

        .sc-page button,.sc-page input,.sc-page textarea{font:inherit}

        .sc-page button{cursor:pointer}

        .sc-page button:disabled{opacity:.55;cursor:not-allowed}

        .sc-page-header{display:flex;align-items:flex-end;justify-content:space-between;gap:22px;margin-bottom:20px;padding:2px 0 4px}

        .sc-page-header h1{font-size:clamp(28px,3vw,34px);letter-spacing:-1.1px;line-height:1.15;margin:9px 0 7px;color:#f8fafc}

        .sc-page-header p{margin:0;max-width:690px;color:var(--sc-muted);font-size:14px;line-height:1.7}

        .sc-eyebrow{display:flex;align-items:center;gap:8px;color:var(--sc-orange);font-size:11px;font-weight:800;letter-spacing:1.5px}

        .sc-eyebrow svg{flex-shrink:0}

        .sc-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;border:1px solid transparent;border-radius:10px;padding:11px 15px;font-size:13px;font-weight:750;text-decoration:none;transition:transform .18s,border-color .18s,background .18s;white-space:nowrap}

        .sc-btn:hover:not(:disabled){transform:translateY(-1px)}

        .sc-btn-primary{background:linear-gradient(135deg,#ff9a50,#f97316);color:#1b120b;box-shadow:0 8px 22px rgba(249,115,22,.16)}

        .sc-btn-primary:hover:not(:disabled){background:linear-gradient(135deg,#ffad70,#fb7c20)}

        .sc-btn-secondary{background:rgba(148,163,184,.07);color:#dce6f3;border-color:var(--sc-border)}

        .sc-btn-secondary:hover:not(:disabled){background:rgba(148,163,184,.13);border-color:rgba(148,163,184,.32)}

        .sc-alert{display:flex;align-items:center;gap:11px;padding:13px 15px;border-radius:12px;margin:0 0 20px;font-size:13px;line-height:1.5}

        .sc-alert-error{background:rgba(239,68,68,.1);border:1px solid rgba(248,113,113,.3);color:#fecaca}

        .sc-alert>svg{flex-shrink:0}

        .sc-alert span{flex:1}

        .sc-alert button{display:grid;place-items:center;background:transparent;color:inherit;border:0;padding:4px}

        .sc-process-strip{display:flex;align-items:center;gap:13px;padding:15px 18px;margin-bottom:18px;border:1px solid var(--sc-border);border-radius:14px;background:linear-gradient(145deg,rgba(17,28,46,.98),rgba(13,23,39,.98));box-shadow:0 10px 25px rgba(0,0,0,.10)}

        .sc-process-step{display:flex;align-items:center;gap:11px;min-width:0}

        .sc-process-step>span{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;flex-shrink:0;background:rgba(148,163,184,.1);border:1px solid var(--sc-border);color:#a8b6c9;font-size:12px;font-weight:800}

        .sc-process-step.active>span{background:var(--sc-orange-soft);border-color:rgba(255,138,61,.4);color:var(--sc-orange)}

        .sc-process-step.complete>span{background:rgba(34,197,94,.12);border-color:rgba(34,197,94,.3);color:#4ade80}

        .sc-process-step strong,.sc-process-step small{display:block}

        .sc-process-step strong{font-size:12px;color:#e6edf7}

        .sc-process-step small{font-size:11px;color:var(--sc-muted);margin-top:4px}

        .sc-process-line{height:1px;flex:1;min-width:12px;background:var(--sc-border)}

        .sc-workspace-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(280px,.8fr);align-items:start;gap:18px}

        .sc-card{min-width:0;border:1px solid var(--sc-border);border-radius:15px;background:linear-gradient(145deg,rgba(17,28,46,.98),rgba(13,23,39,.98));box-shadow:0 10px 26px rgba(0,0,0,.12)}

        .sc-upload-card{padding:20px}

        .sc-section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:18px}

        .sc-section-heading h2,.sc-model-card h2,.sc-tips-card h2{font-size:16px;letter-spacing:-.25px;color:#f1f5f9;margin:0 0 6px}

        .sc-section-heading p,.sc-model-card>p,.sc-tips-card>p{font-size:12px;line-height:1.6;color:var(--sc-muted);margin:0}

        .sc-step-tag{padding:6px 8px;border-radius:7px;background:var(--sc-orange-soft);color:var(--sc-orange);font-size:10px;letter-spacing:.8px;font-weight:800;white-space:nowrap}

        .sc-dropzone{width:100%;min-height:255px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:9px;padding:25px;border-radius:14px;border:1px dashed rgba(148,163,184,.38);background:rgba(7,15,28,.42);color:#dce6f3;transition:border-color .2s,background .2s}

        .sc-dropzone:hover,.sc-dropzone.drag-active{border-color:var(--sc-orange);background:rgba(255,138,61,.055)}

        .sc-upload-icon{display:grid;place-items:center;width:58px;height:58px;border-radius:17px;background:var(--sc-orange-soft);color:var(--sc-orange);margin-bottom:4px}

        .sc-dropzone>strong{font-size:14px}

        .sc-dropzone>span:not(.sc-upload-icon):not(.sc-browse-button){font-size:12px;color:var(--sc-muted)}

        .sc-dropzone .sc-file-types{font-size:10px!important;color:#71839b!important;margin-top:2px}

        .sc-browse-button{display:inline-flex;align-items:center;gap:7px;padding:9px 13px;margin-top:7px;border:1px solid rgba(255,138,61,.35);border-radius:9px;background:var(--sc-orange-soft);color:#ffad70;font-size:12px;font-weight:750}

        .sc-hidden-input{display:none}

        .sc-preview-container{overflow:hidden;border:1px solid var(--sc-border);border-radius:13px;background:rgba(7,15,28,.4)}

        .sc-preview-toolbar{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid var(--sc-border);font-size:11px;color:#bdc9d9}

        .sc-preview-toolbar>span{display:flex;align-items:center;gap:7px}

        .sc-icon-button{display:grid;place-items:center;width:30px;height:30px;border:1px solid var(--sc-border);border-radius:8px;background:rgba(148,163,184,.07);color:#cbd5e1}

        .sc-image-preview{display:grid;place-items:center;min-height:220px;max-height:390px;padding:12px;background:#080f1b}

        .sc-image-preview img{display:block;max-width:100%;max-height:365px;object-fit:contain;border-radius:8px}

        .sc-file-info{display:flex;align-items:center;gap:10px;padding:12px;border-top:1px solid var(--sc-border)}

        .sc-file-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;background:rgba(148,163,184,.1);color:#b9c8dc;flex-shrink:0}

        .sc-file-info>div{min-width:0;flex:1}

        .sc-file-info strong,.sc-file-info small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

        .sc-file-info strong{font-size:12px;color:#e5edf8}

        .sc-file-info small{font-size:10px;color:var(--sc-muted);margin-top:4px}

        .sc-file-valid{color:#4ade80;flex-shrink:0}

        .sc-image-guidance{display:flex;align-items:flex-start;gap:11px;padding:13px;margin-top:15px;border:1px solid rgba(34,197,94,.18);border-radius:11px;background:rgba(34,197,94,.045)}

        .sc-image-guidance>svg{color:#4ade80;flex-shrink:0;margin-top:1px}

        .sc-image-guidance strong{font-size:12px;color:#d7fbe3}

        .sc-image-guidance p{font-size:11px;line-height:1.65;color:#9db5a6;margin:5px 0 0}

        .sc-form-divider{height:1px;background:var(--sc-border);margin:23px 0}

        .sc-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin-top:17px}

        .sc-field{display:flex;flex-direction:column;gap:8px;min-width:0}

        .sc-field-full{grid-column:1/-1}

        .sc-field>span{display:flex;align-items:center;gap:6px;color:#c6d2e2;font-size:11px;font-weight:700}

        .sc-field input,.sc-field textarea,.sc-field select{width:100%;min-width:0;border:1px solid rgba(148,163,184,.2);border-radius:9px;padding:11px 12px;outline:none;background:rgba(5,12,23,.5);color:#edf3fb;font-size:12px;transition:border-color .2s,box-shadow .2s}

        .sc-field input::placeholder,.sc-field textarea::placeholder{color:#64758b}

        .sc-field input:focus,.sc-field textarea:focus,.sc-field select:focus{border-color:rgba(255,138,61,.65);box-shadow:0 0 0 3px rgba(255,138,61,.08)}

        .sc-field textarea{resize:vertical;min-height:86px;line-height:1.55}

        .sc-field select{cursor:pointer;appearance:auto;min-height:40px}

        .sc-field select option{background:#111c2e;color:#edf3fb}

        .sc-form-actions{display:flex;justify-content:space-between;gap:12px;margin-top:21px}

        .sc-analyze-button{min-width:185px}

        .sc-loading-panel{display:flex;align-items:flex-start;gap:12px;padding:14px;margin-top:16px;border:1px solid rgba(255,138,61,.25);border-radius:11px;background:var(--sc-orange-soft);color:#ffbd91}

        .sc-loading-panel>svg{flex-shrink:0}

        .sc-loading-panel strong{font-size:12px}

        .sc-loading-panel p{font-size:11px;color:#c9a995;line-height:1.6;margin:5px 0 0}

        .sc-spin{animation:sc-rotate 1s linear infinite}

        @keyframes sc-rotate{to{transform:rotate(360deg)}}

        .sc-side-column{display:flex;flex-direction:column;gap:15px}

        .sc-model-card,.sc-tips-card{padding:19px}

        .sc-model-icon{display:grid;place-items:center;width:43px;height:43px;border-radius:13px;background:var(--sc-orange-soft);color:var(--sc-orange);margin-bottom:14px}

        .sc-model-card h2{margin-bottom:8px}

        .sc-model-card>p{margin-bottom:17px}

        .sc-engine-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid rgba(148,163,184,.12);font-size:11px}

        .sc-engine-row>span:first-child{color:var(--sc-muted)}

        .sc-engine-row>strong{font-size:10px;color:#dce6f3;text-align:right}

        .sc-engine-status{display:flex;align-items:center;gap:6px;color:#86efac;font-size:10px;white-space:nowrap}

        .sc-engine-status i{width:6px;height:6px;border-radius:50%;background:#4ade80;box-shadow:0 0 9px rgba(74,222,128,.5)}

        .sc-engine-note{display:flex;align-items:flex-start;gap:8px;margin-top:11px;padding:10px;border-radius:9px;background:rgba(251,191,36,.07);color:#e8c989;font-size:10px;line-height:1.6}

        .sc-engine-note svg{flex-shrink:0;margin-top:1px}

        .sc-tips-card h2{margin-bottom:6px}

        .sc-tips-card>p{margin-bottom:15px}

        .sc-checklist-item{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-top:1px solid rgba(148,163,184,.12)}

        .sc-checklist-item>span{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:rgba(148,163,184,.09);color:#b7c7da;flex-shrink:0}

        .sc-checklist-item strong,.sc-checklist-item small{display:block}

        .sc-checklist-item strong{font-size:11px;color:#dbe5f2;margin:1px 0 5px}

        .sc-checklist-item small{font-size:10px;line-height:1.55;color:var(--sc-muted)}

        .sc-help-card{display:flex;align-items:flex-start;gap:12px;padding:16px;border:1px solid rgba(255,138,61,.2);border-radius:14px;background:linear-gradient(135deg,rgba(255,138,61,.09),rgba(17,28,46,.8))}

        .sc-help-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--sc-orange-soft);color:var(--sc-orange);flex-shrink:0}

        .sc-help-card strong{font-size:12px;color:#edf3fb}

        .sc-help-card p{font-size:11px;line-height:1.55;color:var(--sc-muted);margin:5px 0 9px}

        .sc-help-card a{display:inline-flex;align-items:center;gap:6px;color:#ffad70;text-decoration:none;font-size:11px;font-weight:750}

        .sc-help-card a svg{transform:rotate(180deg)}

        .sc-results-card{padding:22px;margin-top:22px}

        .sc-results-header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding-bottom:18px;border-bottom:1px solid var(--sc-border)}

        .sc-results-header h2{font-size:21px;letter-spacing:-.5px;margin:9px 0 6px;color:#f8fafc}

        .sc-results-header p{font-size:12px;line-height:1.6;color:var(--sc-muted);margin:0;max-width:660px}

        .sc-overall-badge,.sc-severity-badge{display:inline-flex;align-items:center;justify-content:center;border-radius:999px;padding:7px 10px;font-size:10px;font-weight:800;white-space:nowrap}

        .sc-overall-badge.critical,.sc-severity-badge.critical{background:rgba(239,68,68,.13);color:#fca5a5;border:1px solid rgba(248,113,113,.25)}

        .sc-overall-badge.high,.sc-severity-badge.high{background:rgba(249,115,22,.13);color:#fdba74;border:1px solid rgba(249,115,22,.25)}

        .sc-overall-badge.medium,.sc-severity-badge.medium{background:rgba(234,179,8,.12);color:#fde047;border:1px solid rgba(234,179,8,.25)}

        .sc-overall-badge.low,.sc-severity-badge.low{background:rgba(34,197,94,.12);color:#86efac;border:1px solid rgba(34,197,94,.25)}

        .sc-overall-badge.unassessed{background:rgba(148,163,184,.1);color:#cbd5e1;border:1px solid var(--sc-border)}

        .sc-results-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:18px 0}

        .sc-result-stat{display:flex;align-items:center;gap:11px;padding:14px;border:1px solid var(--sc-border);border-radius:12px;background:rgba(5,12,23,.25);min-width:0}

        .sc-result-stat>span{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--sc-orange-soft);color:var(--sc-orange);flex-shrink:0}

        .sc-result-stat strong,.sc-result-stat small{display:block}

        .sc-result-stat strong{font-size:22px;line-height:1.1;color:#f8fafc}

        .sc-result-stat small{font-size:10px;color:var(--sc-muted);margin-top:5px}

        .sc-findings-list{display:flex;flex-direction:column;gap:10px}

        .sc-finding{display:flex;align-items:flex-start;gap:13px;padding:15px;border:1px solid var(--sc-border);border-radius:12px;background:rgba(5,12,23,.24)}

        .sc-finding-icon{display:grid;place-items:center;width:37px;height:37px;border-radius:10px;background:rgba(249,115,22,.12);color:#fdba74;flex-shrink:0}

        .sc-finding-icon.critical{background:rgba(239,68,68,.13);color:#fca5a5}

        .sc-finding-icon.low{background:rgba(34,197,94,.12);color:#86efac}

        .sc-finding-body{min-width:0;flex:1}

        .sc-finding-title-row{display:flex;align-items:center;justify-content:space-between;gap:12px}

        .sc-finding-title-row h3{font-size:13px;color:#edf3fb;margin:2px 0 0}

        .sc-finding-body>p{font-size:12px;line-height:1.65;color:#a9b8cb;margin:8px 0}

        .sc-finding-body>small{font-size:10px;color:#8092aa}

        .sc-recommendation{display:flex;align-items:flex-start;gap:8px;margin-top:10px;padding:10px;border-radius:9px;background:rgba(34,197,94,.06);color:#a7e8ba;font-size:11px;line-height:1.6}

        .sc-recommendation svg{flex-shrink:0;margin-top:1px}

        .sc-no-findings{display:flex;align-items:center;flex-direction:column;text-align:center;padding:30px 18px;border:1px dashed var(--sc-border);border-radius:12px;color:#86efac}

        .sc-no-findings strong{font-size:13px;color:#e2eaf5;margin-top:10px}

        .sc-no-findings p{max-width:480px;font-size:11px;line-height:1.65;color:var(--sc-muted);margin:7px 0 0}

        .sc-results-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:17px;padding-top:17px;border-top:1px solid var(--sc-border)}

        .sc-results-footer p{font-size:11px;line-height:1.6;color:var(--sc-muted);margin:0;max-width:530px}

        .sc-image-comparison{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin:20px 0}

        .sc-result-image-card{min-width:0;overflow:hidden;border:1px solid var(--sc-border);border-radius:12px;background:#0b1422}

        .sc-result-image-heading{padding:13px 15px;border-bottom:1px solid var(--sc-border)}

        .sc-result-image-heading strong,.sc-result-image-heading small{display:block}

        .sc-result-image-heading strong{font-size:13px;color:#f1f5f9}

        .sc-result-image-heading small{margin-top:5px;color:var(--sc-muted);font-size:10px}

        .sc-result-image-card img{display:block;width:100%;height:300px;object-fit:contain;background:#080f1b}

        .sc-image-unavailable{min-height:300px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;color:var(--sc-muted);text-align:center}

        .sc-image-unavailable strong{color:#e2e8f0;font-size:12px}

        .sc-image-unavailable small{font-size:10px}

        .sc-simple-summary{padding:18px;margin:20px 0;border:1px solid var(--sc-border);border-radius:13px;background:rgba(5,12,23,.25)}

        .sc-simple-summary .sc-results-stats{grid-template-columns:repeat(3,minmax(0,1fr));padding:10px 0 18px}

        .sc-worker-status{padding-top:15px;border-top:1px solid var(--sc-border)}

        .sc-worker-status h3{color:#edf3fb;font-size:13px;margin:0 0 13px}

        .sc-worker-status p{color:var(--sc-muted);font-size:11px;line-height:1.7;margin:0}

        .sc-worker-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}

        .sc-worker-grid>div{padding:13px;border:1px solid var(--sc-border);border-radius:10px;background:rgba(148,163,184,.04)}

        .sc-worker-grid strong,.sc-worker-grid small{display:block}

        .sc-worker-grid strong{font-size:21px;color:#f8fafc}

        .sc-worker-grid small{margin-top:5px;font-size:10px;color:var(--sc-muted)}

        .sc-recommendation-list{display:flex;flex-direction:column;gap:9px;margin-top:14px}
        .sc-alert-list {
          display: flex;
          flex-direction: column;
          gap: 9px;
          margin-top: 14px;
        }
        .sc-alert-list > article {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 14px;
          border: 1px solid rgba(249,115,22,.18);
          border-radius: 10px;
          background: rgba(249,115,22,.045);
          font-size: 11px;
          line-height: 1.6;
        }
        .sc-alert-list > article > svg {
          flex-shrink: 0;
          margin-top: 3px;
          color: #fdba74;
        }
        .sc-alert-content {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
          flex: 1;
        }
        .sc-alert-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .sc-alert-title-row > strong {
          font-size: 13px;
          color: #f1f5f9;
        }
        .sc-alert-content > span {
          color: #a9b8cb;
        }
        .sc-alert-content .sc-affected-workers {
          color: #ffbd91;
          font-weight: 700;
        }
        .sc-alert-content > small {
          font-size: 10px;
          color: #8092aa;
        }
        .sc-alert-title-row .sc-severity-badge {
          flex-shrink: 0;
          align-self: flex-start;
          padding: 5px 9px;
        }
        .sc-alert-list .sc-severity-badge{
          align-self:flex-start;
          padding:5px 8px;
        }
        .sc-alerts-section{
          margin-bottom:20px;
        }
        .sc-recommendation-list>article{display:flex;align-items:flex-start;gap:10px;padding:12px;border:1px solid rgba(34,197,94,.15);border-radius:10px;background:rgba(34,197,94,.045);color:#b8e8c5;font-size:11px;line-height:1.6}

       .sc-recommendation-list>article>svg{flex-shrink:0;margin-top:2px}

       .sc-recommendation-list>article>div{display:flex;flex-direction:column;gap:4px}

       .sc-recommendation-list strong{font-size:12px;color:#d7fbe3}

       .sc-recommendation-list span{color:#a9cdb4}

        .sc-recommendation-list svg{flex-shrink:0;margin-top:1px}

        .sc-image-error{margin-top:10px}

        /* Project page visual alignment. */

        .sc-page{--sc-bg:#0b101a;--sc-panel:#101b2d;--sc-panel-2:#152238;--sc-border:rgba(108,132,164,.24);--sc-text:#edf3fb;--sc-muted:#91a4bf;--sc-orange:#ff7900;--sc-orange-soft:rgba(255,121,0,.12);padding:0;background:transparent}

        .sc-page-header{align-items:flex-start;margin-bottom:26px;padding:0}

        .sc-page-header h1{font-size:clamp(29px,3vw,36px);letter-spacing:-1.2px;margin:10px 0 8px}

        .sc-page-header p{font-size:13px;line-height:1.7}

        .sc-eyebrow{color:#ff7900;letter-spacing:1.25px}

        .sc-btn{border-radius:10px;padding:11px 15px;font-size:12px}

        .sc-btn-primary{background:#ff7900;color:#111827;box-shadow:0 7px 18px rgba(255,121,0,.15)}

        .sc-btn-primary:hover:not(:disabled){background:#ff8b1f}

        .sc-btn-secondary{background:#111b2b;border-color:rgba(108,132,164,.25);color:#dce6f3}

        .sc-process-strip{padding:17px 19px;margin-bottom:20px;border-radius:14px;background:#101b2d;border-color:rgba(108,132,164,.24);box-shadow:none}

        .sc-card{border-radius:16px;background:#101b2d;border-color:rgba(108,132,164,.24);box-shadow:none}

        .sc-upload-card{padding:21px}

        .sc-section-heading h2,.sc-model-card h2,.sc-tips-card h2{font-size:15px}

        .sc-section-heading p,.sc-model-card>p,.sc-tips-card>p{font-size:11px}

        .sc-dropzone{border-radius:12px;background:#0b1422;border-color:rgba(108,132,164,.34)}

        .sc-dropzone:hover,.sc-dropzone.drag-active{border-color:#ff7900;background:rgba(255,121,0,.045)}

        .sc-upload-icon,.sc-model-icon,.sc-help-icon{background:rgba(255,121,0,.12);color:#ff8a1f}

        .sc-browse-button{border-color:rgba(255,121,0,.35);background:rgba(255,121,0,.1);color:#ffad70}

        .sc-field input,.sc-field textarea,.sc-field select{border-color:rgba(108,132,164,.25);border-radius:9px;background:#0b1422}

        .sc-field input:focus,.sc-field textarea:focus,.sc-field select:focus{border-color:rgba(255,121,0,.7);box-shadow:0 0 0 3px rgba(255,121,0,.09)}

        .sc-model-card,.sc-tips-card{padding:19px}

        .sc-help-card{border-color:rgba(255,121,0,.22);background:linear-gradient(135deg,rgba(255,121,0,.08),#101b2d)}

        .sc-results-card{background:#101b2d;border-color:rgba(108,132,164,.24)}

        @media(max-width:1050px){.sc-page{padding:0}.sc-workspace-grid{grid-template-columns:minmax(0,1fr) 280px}.sc-results-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}

        @media(max-width:800px){.sc-workspace-grid{grid-template-columns:1fr}.sc-side-column{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.sc-help-card{grid-column:1/-1}.sc-process-strip{gap:8px;padding:14px}.sc-process-step{gap:7px}.sc-process-step small{display:none}.sc-process-step>span{width:29px;height:29px}.sc-process-step strong{font-size:11px}}

        @media(max-width:700px){.sc-image-comparison{grid-template-columns:1fr}.sc-worker-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sc-simple-summary .sc-results-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}

        @media(max-width:560px){.sc-page{padding:0}.sc-page-header{flex-direction:column;gap:15px}.sc-page-header h1{font-size:29px}.sc-history-link{width:100%}.sc-process-strip{align-items:flex-start;flex-direction:column}.sc-process-step{width:100%}.sc-process-step small{display:block}.sc-process-line{width:1px;height:10px;min-width:1px;flex:0 0 10px;margin-left:14px}.sc-upload-card,.sc-results-card{padding:15px}.sc-side-column{grid-template-columns:1fr}.sc-help-card{grid-column:auto}.sc-form-grid{grid-template-columns:1fr}.sc-field-full{grid-column:auto}.sc-form-actions{flex-direction:column-reverse}.sc-form-actions .sc-btn{width:100%}.sc-analyze-button{min-width:0}.sc-results-header{flex-direction:column}.sc-results-stats{gap:8px}.sc-result-stat{padding:10px;gap:8px}.sc-result-stat>span{width:30px;height:30px}.sc-result-stat strong{font-size:19px}.sc-result-stat small{font-size:9px}.sc-finding{padding:11px;gap:9px}.sc-finding-title-row{align-items:flex-start;flex-direction:column;gap:7px}.sc-results-footer{align-items:stretch;flex-direction:column}.sc-results-footer .sc-btn{width:100%}.sc-dropzone{min-height:220px;padding:18px}}

      `}</style>

      <div className="sc-page-header">

        <div>

          <div className="sc-eyebrow">

            <Sparkles size={15} />

            AI-ASSISTED SITE INSPECTION

          </div>

          <h1>Safety Check</h1>

          <p>

            Upload a construction-site image to inspect visible PPE violations

            and safety hazards using your connected detection API.

          </p>

        </div>

        <Link

          to="/dashboard/history"

          className="sc-btn sc-btn-secondary sc-history-link"

        >

          <Clock3 size={16} />

          Inspection history

        </Link>

      </div>

      {error && (

        <div className="sc-alert sc-alert-error" role="alert">

          <AlertTriangle size={18} />

          <span>{error}</span>

          <button

            type="button"

            onClick={() => setError("")}

            aria-label="Dismiss error"

          >

            <X size={16} />

          </button>

        </div>

      )}

      <div className="sc-process-strip">

        <div className="sc-process-step active">

          <span>1</span>

          <div>

            <strong>Upload image</strong>

            <small>Select site evidence</small>

          </div>

        </div>

        <div className="sc-process-line" />

        <div className={`sc-process-step ${result ? "complete" : ""}`}>

          <span>{result ? <CheckCircle2 size={16} /> : "2"}</span>

          <div>

            <strong>Detect hazards</strong>

            <small>Analyze with YOLO</small>

          </div>

        </div>

        <div className="sc-process-line" />

        <div className={`sc-process-step ${result ? "complete" : ""}`}>

          <span>{result ? <CheckCircle2 size={16} /> : "3"}</span>

          <div>

            <strong>Review findings</strong>

            <small>Verify corrective actions</small>

          </div>

        </div>

      </div>

      <form onSubmit={runInspection}>

        <div className="sc-workspace-grid">

          <section className="sc-card sc-upload-card">

            <div className="sc-section-heading">

              <div>

                <h2>Site image</h2>

                <p>Upload a clear image of the construction area.</p>

              </div>

              <span className="sc-step-tag">STEP 01</span>

            </div>

            {!file ? (

              <button

                type="button"

                className={`sc-dropzone ${dragActive ? "drag-active" : ""}`}

                onClick={() => fileInputRef.current?.click()}

                onDragOver={(event) => {

                  event.preventDefault();

                  setDragActive(true);

                }}

                onDragLeave={() => setDragActive(false)}

                onDrop={(event) => {

                  event.preventDefault();

                  setDragActive(false);

                  selectFile(event.dataTransfer.files?.[0]);

                }}

              >

                <span className="sc-upload-icon">

                  <ImagePlus size={27} />

                </span>

                <strong>Drop your site image here</strong>

                <span>or click to browse files</span>

                <span className="sc-file-types">

                  JPG, PNG, WEBP · Maximum 10 MB

                </span>

                <span className="sc-browse-button">

                  <Upload size={15} />

                  Choose image

                </span>

              </button>

            ) : (

              <div className="sc-preview-container">

                <div className="sc-preview-toolbar">

                  <span>

                    <FileImage size={15} />

                    Image preview

                  </span>

                  <button

                    type="button"

                    className="sc-icon-button"

                    onClick={clearImage}

                    aria-label="Remove image"

                  >

                    <X size={17} />

                  </button>

                </div>

                <div className="sc-image-preview">

                  {previewUrl && (

                    <img

                      src={previewUrl}

                      alt="Selected construction site"

                    />

                  )}

                </div>

                <div className="sc-file-info">

                  <span className="sc-file-icon">

                    <FileImage size={20} />

                  </span>

                  <div>

                    <strong>{file.name}</strong>

                    <small>{formatFileSize(file.size)}</small>

                  </div>

                  <CheckCircle2 size={18} className="sc-file-valid" />

                </div>

              </div>

            )}

            <input

              ref={fileInputRef}

              className="sc-hidden-input"

              type="file"

              accept="image/jpeg,image/png,image/webp"

              onChange={(event) => {

                selectFile(event.target.files?.[0]);

                event.target.value = "";

              }}

            />

            <div className="sc-image-guidance">

              <ShieldCheck size={17} />

              <div>

                <strong>For better detection results</strong>

                <p>

                  Use a well-lit image where workers, PPE, equipment, and the

                  surrounding work area are clearly visible.

                </p>

              </div>

            </div>

            <div className="sc-form-divider" />

            <div className="sc-section-heading">

              <div>

                <h2>Inspection details</h2>

                <p>Add context to help organize the inspection record.</p>

              </div>

            </div>

            <div className="sc-form-grid">

              <label className="sc-field">

                <span>Inspection name</span>

                <input

                  value={inspectionName}

                  onChange={(event) => setInspectionName(event.target.value)}

                  placeholder="e.g. Morning PPE inspection"

                  maxLength={120}

                />

              </label>

              <label className="sc-field">

                <span>Project name</span>

                <select

                  value={selectedProjectId}

                  onChange={(event) => setSelectedProjectId(event.target.value)}

                  disabled={projectsLoading || projects.length === 0}

                >

                  <option value="">

                    {projectsLoading

                      ? "Loading projects..."

                      : projects.length === 0

                        ? "No projects available"

                        : "Select a project"}

                  </option>

                  {projects.map((project) => (

                    <option key={project.id} value={String(project.id)}>

                      {project.name}

                      {project.project_code

                        ? ` (${project.project_code})`

                        : ""}

                    </option>

                  ))}

                </select>

                {projectError && (

                  <small style={{ color: "#fca5a5", lineHeight: 1.5 }}>

                    {projectError}

                  </small>

                )}

              </label>

              <label className="sc-field sc-field-full">

                <span>

                  <MapPin size={14} />

                  Site location

                </span>

                <input

                  value={siteLocation}

                  onChange={(event) => setSiteLocation(event.target.value)}

                  placeholder="e.g. Floor 3, Construction Zone A"

                  maxLength={200}

                />

              </label>

              <label className="sc-field sc-field-full">

                <span>Additional notes</span>

                <textarea

                  value={notes}

                  onChange={(event) => setNotes(event.target.value)}

                  placeholder="Optional observations or context..."

                  rows={3}

                  maxLength={1000}

                />

              </label>

            </div>

            <div className="sc-form-actions">

              <button

                type="button"

                className="sc-btn sc-btn-secondary"

                onClick={resetInspection}

                disabled={isAnalyzing}

              >

                <RefreshCw size={15} />

                Reset

              </button>

              <button

                type="submit"

                className="sc-btn sc-btn-primary sc-analyze-button"

                disabled={!file || isAnalyzing}

              >

                {isAnalyzing ? (

                  <>

                    <LoaderCircle size={17} className="sc-spin" />

                    Analyzing image...

                  </>

                ) : (

                  <>

                    <Sparkles size={17} />

                    Analyze site image

                  </>

                )}

              </button>

            </div>

            {isAnalyzing && (

              <div className="sc-loading-panel" role="status">

                <LoaderCircle size={21} className="sc-spin" />

                <div>

                  <strong>Running safety inspection</strong>

                  <p>

                    Waiting for the detection API to return its results. This

                    may take a moment.

                  </p>

                </div>

              </div>

            )}

          </section>

          <aside className="sc-side-column">

            <section className="sc-card sc-model-card">

              <div className="sc-model-icon">

                <ShieldCheck size={23} />

              </div>

              <h2>AI inspection engine</h2>

              <p>

                The connected backend processes the uploaded image and returns

                the detections it supports.

              </p>

              <div className="sc-engine-row">

                <span>Detection service</span>

                <span className="sc-engine-status">

                  <i />

                  API configured

                </span>

              </div>

              <div className="sc-engine-row">

                <span>Input</span>

                <strong>Site image</strong>

              </div>

              <div className="sc-engine-row">

                <span>Output</span>

                <strong>Detections and findings</strong>

              </div>

              <div className="sc-engine-note">

                <AlertTriangle size={15} />

                AI results require human verification before safety decisions

                are made.

              </div>

            </section>

            <section className="sc-card sc-tips-card">

              <h2>Inspection checklist</h2>

              <p>Review these items when examining the results.</p>

              <div className="sc-checklist-item">

                <span><ShieldCheck size={16} /></span>

                <div>

                  <strong>Personal protective equipment</strong>

                  <small>

                    Helmets, vests, gloves, footwear and eye protection

                  </small>

                </div>

              </div>

              <div className="sc-checklist-item">

                <span><AlertTriangle size={16} /></span>

                <div>

                  <strong>Unsafe site conditions</strong>

                  <small>

                    Access routes, barricades and visible hazards

                  </small>

                </div>

              </div>

              <div className="sc-checklist-item">

                <span><Camera size={16} /></span>

                <div>

                  <strong>Image quality</strong>

                  <small>Confirm that relevant details are visible</small>

                </div>

              </div>

            </section>

            <section className="sc-help-card">

              <div className="sc-help-icon">

                <Clock3 size={19} />

              </div>

              <div>

                <strong>Previous inspections</strong>

                <p>Review previously recorded inspection results.</p>

                <Link to="/dashboard/history">

                  Open history <ArrowLeft size={14} />

                </Link>

              </div>

            </section>

          </aside>

        </div>

      </form>

      {result && (

        <section className="sc-card sc-results-card" aria-live="polite">

          <div className="sc-results-header">

            <div>

              <div className="sc-eyebrow">

                <CheckCircle2 size={15} />

                INSPECTION RESPONSE RECEIVED

              </div>

              <h2>Inspection results</h2>

              <p>

                Review the returned detections and confirm each finding

                against the actual site conditions.

              </p>

            </div>

            <span className={`sc-overall-badge ${riskClass(riskLevel)}`}>

              {riskLevel} risk

            </span>

          </div>

          <div className="sc-image-comparison">

            <div className="sc-result-image-card">
              <div className="sc-result-image-heading">
                <strong>PPE Detection Image</strong>
                <small>
                  Helmet, vest and PPE violation detections
                </small>
              </div>

              {ppeImageUrl ? (
                <img
                  src={ppeImageUrl}
                  alt="PPE annotated construction site showing detected PPE objects and violations"
                />
              ) : (
                <div className="sc-image-unavailable">
                  <FileImage size={25} />

                  <strong>
                    {ppeImageError
                      ? "Unable to load PPE image"
                      : "Loading PPE image..."}
                  </strong>

                  <small>
                    {ppeImageError ||
                      "Retrieving the PPE detection image from the backend."}
                  </small>
                </div>
              )}
            </div>

            <div className="sc-result-image-card">

              <div className="sc-result-image-heading">

                <strong>YOLO Inspection Image</strong>

                <small>Detected objects and bounding boxes</small>

              </div>

              {annotatedImageUrl ? (
                <img
                  src={annotatedImageUrl}
                  alt="YOLO annotated construction site"
                />
              ) : (
                <div className="sc-image-unavailable">
                  <FileImage size={25} />

                  <strong>
                    {annotatedImageError
                      ? "Unable to load annotated image"
                      : "Annotated image unavailable"}
                  </strong>

                  <small>
                    {annotatedImageError ||
                      "The backend has not returned an annotated image yet."}
                  </small>
                </div>
              )}
            </div>
          </div>

          {(annotatedImageError || ppeImageError) && (
            <div
              className="sc-alert sc-alert-error sc-image-error"
              role="alert"
            >
              <AlertTriangle size={17} />

              <span>
                {[
                  annotatedImageError
                    ? `YOLO image: ${annotatedImageError}`
                    : "",
                  ppeImageError
                    ? `PPE image: ${ppeImageError}`
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              </span>
            </div>
          )}

          <div className="sc-simple-summary">

            <div className="sc-section-heading">

              <div>

                <h2>Inspection Summary</h2>

                <p>

                  Quick overview of workers, detected objects and PPE issues.

                </p>

              </div>

            </div>

            <div className="sc-results-stats">

              <ResultStat

                label="Total Persons Detected"

                value={totalWorkers}

                icon={<Camera size={18} />}

              />

              {/* <ResultStat

                label="Objects detected"

                value={totalDetections}

                icon={<Sparkles size={18} />}

              /> */}

              <ResultStat

                label="Helmet detections"

                value={helmetCount}

                icon={<ShieldCheck size={18} />}

              />

              <ResultStat

                label="Vest detections"

                value={vestCount}

                icon={<ShieldCheck size={18} />}

              />

              <ResultStat

                label="No-helmet detections"

                value={noHelmetCount}

                icon={<AlertTriangle size={18} />}

              />

              <ResultStat

                label="No-vest detections"

                value={noVestCount}

                icon={<AlertTriangle size={18} />}

              />

              <ResultStat

                label="Safety findings"

                value={totalFindings}

                icon={<ShieldAlert size={18} />}

              />

            </div>

            <div className="sc-worker-status">

              <h3>Worker PPE Status</h3>

              {workerPPEAvailable ? (

                <div className="sc-worker-grid">

                  <div>

                    <strong>{workersWithHelmet}</strong>

                    <small>Workers with helmet</small>

                  </div>

                  <div>

                    <strong>{workersWithVest}</strong>

                    <small>Workers with vest</small>

                  </div>

                  <div>

                    <strong>{workersWithoutHelmet}</strong>

                    <small>Workers without helmet</small>

                  </div>

                  <div>

                    <strong>{workersWithoutVest}</strong>

                    <small>Workers without vest</small>

                  </div>

                </div>

              ) : (

                <p>

                  Worker-by-worker PPE matching is not included in the current

                  API response. Helmet and vest numbers above are detected

                  object counts, not confirmed worker counts.

                </p>

              )}

            </div>

          </div>

          {/* ALERTS SECTION */}
          <section className="sc-alerts-section">

            <div className="sc-section-heading">
              <div>
                <h2>Alerts</h2>
                <p>
                  AI-identified hazards requiring attention and verification.
                </p>
              </div>

              <span className="sc-step-tag">
                {findings.length} {findings.length === 1 ? "ALERT" : "ALERTS"}
              </span>
            </div>

            {findings.length > 0 ? (

              <div className="sc-alert-list">
                {findings.map((finding, index) => (
                  <article key={`${finding.id}-${index}`}>
                    <AlertTriangle size={16} />

                    <div className="sc-alert-content">
                      <div className="sc-alert-title-row">
                        <strong>{finding.title}</strong>

                        <span
                          className={`sc-severity-badge ${riskClass(
                            finding.severity
                          )}`}
                        >
                          {finding.severity}
                        </span>
                      </div>

                      <span>
                        {finding.description ||
                          "This hazard was identified during the AI-assisted inspection. Verify the finding against actual site conditions."}
                      </span>

                      {finding.affectedWorkers > 0 && (
                        <span className="sc-affected-workers">
                          Affected workers: {finding.affectedWorkers}
                        </span>
                      )}

                      {finding.confidence !== null && (
                        <small>
                          Confidence: {Math.round(finding.confidence * 100)}%
                        </small>
                      )}
                    </div>
                  </article>
                ))}
              </div>

            ) : (

              <div className="sc-no-findings">

                <CheckCircle2 size={26} />

                <strong>No alerts detected</strong>

                <p>
                  No structured hazards were returned by the detection
                  system. This does not guarantee that the site is safe.
                  Review the inspection images and verify the site conditions.
                </p>

              </div>

            )}

          </section>

          <section className="sc-safety-recommendations">
            <div className="sc-section-heading">
              <div>
                <h2>Safety Recommendations</h2>
                <p>Recommended actions to review with the site supervisor.</p>
              </div>
            </div>
            <div className="sc-recommendation-list">
              <article>
                <ShieldCheck size={15} />
                <div>
                  <strong>PPE Compliance</strong>
                  <span>Ensure workers wear approved helmets, high-visibility vests, and task-appropriate protective equipment.</span>
                </div>
              </article>
              <article>
                <ShieldCheck size={15} />
                <div>
                  <strong>Equipment Safety</strong>
                  <span>Maintain separation between workers and moving machinery; verify equipment operating zones and traffic controls.</span>
                </div>
              </article>
              <article>
                <ShieldCheck size={15} />
                <div>
                  <strong>Work Zone Protection</strong>
                  <span>Use barriers and clearly marked restricted areas around hazardous operations, excavations, and open edges.</span>
                </div>
              </article>
              <article>
                <ShieldCheck size={15} />
                <div>
                  <strong>Supervisor Verification</strong>
                  <span>Have a qualified site supervisor confirm each AI-identified hazard and assign corrective actions.</span>
                </div>
              </article>
            </div>
          </section>

<div className="sc-results-footer">

            <p>

              This inspection is an AI-assisted screening result, not a

              certified safety audit.

            </p>

            <button

              className="sc-btn sc-btn-primary"

              type="button"

              onClick={resetInspection}

            >

              <RefreshCw size={15} />

              Start another inspection

            </button>

          </div>

        </section>

      )}

    </div>

  );

}

function ResultStat({ label, value, icon }) {

  return (

    <div className="sc-result-stat">

      <span>{icon}</span>

      <div>

        <strong>{value}</strong>

        <small>{label}</small>

      </div>

    </div>

  );

}


function normalizeFindings(data) {
  if (!data || typeof data !== "object") return [];

  // Prefer consolidated alerts generated by the backend.
  const alerts = Array.isArray(data.alert_generation_agent?.alerts)
    ? data.alert_generation_agent.alerts
    : Array.isArray(
        data.workflow_results?.alert_generation_agent?.alerts
      )
      ? data.workflow_results.alert_generation_agent.alerts
      : [];

  if (alerts.length > 0) {
    return alerts.map((item, index) => {
      const hazardName =
        item.hazard ||
        item.title ||
        `Alert ${index + 1}`;

      const confidence =
        item.confidence == null
          ? null
          : Number(item.confidence);

      return {
        id: item.alert_id || index,
        title: hazardName,
        description: item.description || "",
        severity: normalizeSeverity(
          item.priority || item.severity || "Medium"
        ),
        confidence: Number.isFinite(confidence)
          ? confidence
          : null,
        recommendation:
          item.recommendation ||
          getSafetyRecommendation(hazardName),

        // New consolidated alert information.
        affectedWorkers: Number(item.affected_workers) || 0,
        isGrouped: item.is_grouped === true,
      };
    });
  }

  // Fallback for older inspection records without alert data.
  const hazards = Array.isArray(data.hazard_analysis?.hazards)
    ? data.hazard_analysis.hazards
    : [];

  return hazards.map((item, index) => {
    const hazardName =
      item.hazard ||
      item.detected_class ||
      `Finding ${index + 1}`;

    const confidence =
      item.confidence == null
        ? null
        : Number(item.confidence);

    return {
      id: index,
      title: hazardName,
      description: item.description || "",
      severity: normalizeSeverity(item.severity || "Medium"),
      confidence: Number.isFinite(confidence)
        ? confidence
        : null,
      recommendation:
        item.recommendation ||
        getSafetyRecommendation(hazardName),
      affectedWorkers: 0,
      isGrouped: false,
    };
  });
}

function getSafetyRecommendation(hazard) {

  const name = String(hazard).toLowerCase();

  if (name.includes("helmet")) {

    return "Wear a safety helmet at all times.";

  }

  if (name.includes("vest")) {

    return "Wear a high-visibility safety vest.";

  }

  if (name.includes("glove")) {

    return "Wear suitable protective gloves.";

  }

  if (name.includes("boot") || name.includes("shoe")) {

    return "Wear approved safety footwear.";

  }

  if (name.includes("mask")) {

    return "Use suitable respiratory protection.";

  }

  if (name.includes("goggle") || name.includes("eye")) {

    return "Wear protective safety goggles.";

  }

  if (name.includes("barricade")) {

    return "Install proper safety barriers.";

  }

  if (

    name.includes("excavator") ||

    name.includes("truck") ||

    name.includes("loader")

  ) {

    return "Keep workers away from moving heavy equipment.";

  }

  return "Review this hazard and take corrective action.";

}

function normalizeSeverity(value) {

  const severity = String(value).toLowerCase();

  if (severity.includes("critical") || severity.includes("fatal")) {

    return "Critical";

  }

  if (severity.includes("high") || severity.includes("severe")) {

    return "High";

  }

  if (severity.includes("low") || severity.includes("minor")) {

    return "Low";

  }

  return "Medium";

}

function getOverallRisk(findings) {

  if (!findings.length) return "Unassessed";

  if (findings.some((item) => item.severity === "Critical")) {

    return "Critical";

  }

  if (findings.some((item) => item.severity === "High")) {

    return "High";

  }

  if (findings.some((item) => item.severity === "Medium")) {

    return "Medium";

  }

  return "Low";

}

function riskClass(level) {

  return String(level).toLowerCase().replace(/\s+/g, "-");

}

function formatFileSize(bytes) {

  if (bytes < 1024 * 1024) {

    return `${(bytes / 1024).toFixed(1)} KB`;

  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

}
