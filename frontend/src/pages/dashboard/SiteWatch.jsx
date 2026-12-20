import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock3,
  Loader2,
  Radio,
  ShieldCheck,
  Video,
  XCircle,
} from "lucide-react";

export default function SiteWatch() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const analysisInProgressRef = useRef(false);

  const [cameraStream, setCameraStream] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [latestAnalysis, setLatestAnalysis] = useState(null);
  const [annotatedImageUrl, setAnnotatedImageUrl] = useState(null);
  const [ppeImageUrl, setPpeImageUrl] = useState(null);

  const [annotatedImageError, setAnnotatedImageError] = useState("");
  const [ppeImageError, setPpeImageError] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const [capturedBlob, setCapturedBlob] = useState(null);
  const [showInspectionForm, setShowInspectionForm] = useState(false);

  const [inspectionName, setInspectionName] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [siteLocation, setSiteLocation] = useState("");

  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectError, setProjectError] = useState("");

  const API_BASE_URL = (
    import.meta.env.VITE_AUTH_API_BASE_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  useEffect(() => {
    const video = videoRef.current;

    if (video && cameraStream) {
      video.srcObject = cameraStream;
      video.play().catch((error) => {
        console.error("Unable to start webcam preview:", error);
        setCameraError("Webcam connected, but the preview could not start.");
      });
    }
  }, [cameraStream]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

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

  async function startCamera() {
    setCameraError("");
    setAnalysisError("");
    setConnecting(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access is unavailable. Open this application using localhost or HTTPS."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraStream(stream);
    } catch (error) {
      console.error("Webcam error:", error);

      if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
        setCameraError(
          "Camera permission was denied. Allow camera access in your browser and try again."
        );
      } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
        setCameraError("No webcam was found on this device.");
      } else {
        setCameraError(error.message || "Unable to access the webcam.");
      }
    } finally {
      setConnecting(false);
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraStream(null);
    setCameraError("");
  }

  async function capturePhoto() {
    if (!streamRef.current || !videoRef.current) {
      setCameraError("Connect your webcam before capturing a photo.");
      return;
    }

    if (analysisInProgressRef.current) return;

    const video = videoRef.current;

    if (!video.videoWidth || !video.videoHeight) {
      setCameraError("The webcam is still starting. Please try again.");
      return;
    }

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to prepare the captured image.");
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageBlob = await new Promise((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", 0.9);
      });

      if (!imageBlob) {
        throw new Error("Could not capture the webcam image.");
      }

      setCapturedBlob(imageBlob);
      setInspectionName("");
      setSelectedProjectId("");
      setSiteLocation("");
      setAnalysisError("");
      setCameraError("");
      setShowInspectionForm(true);
    } catch (error) {
      setCameraError(error.message || "Unable to capture the photo.");
    }
  }

  const getAuthToken = () =>
    localStorage.getItem("constructsafe_access_token") ||
    sessionStorage.getItem("constructsafe_access_token");

    useEffect(() => {
      async function loadProjects() {
        setProjectsLoading(true);
        setProjectError("");

        try {
          const token = getAuthToken();

          const response = await fetch(`${API_BASE_URL}/api/projects/`, {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          });

          const data = await response.json().catch(() => []);

          if (!response.ok) {
            throw new Error(data.detail || "Unable to load projects.");
          }

          const projectList = Array.isArray(data)
            ? data
            : data.projects || data.items || [];

          setProjects(projectList);
        } catch (error) {
          console.error("Project loading failed:", error);
          setProjectError(error.message || "Unable to load projects.");
        } finally {
          setProjectsLoading(false);
        }
      }

      loadProjects();
    }, []);
  
  async function submitInspection(event) {
    event.preventDefault();

    if (!capturedBlob) {
      setAnalysisError("Please capture a site photograph first.");
      return;
    }
    if (!inspectionName.trim() || !siteLocation.trim()) {
      setAnalysisError("Inspection name and site location are required.");
      return;
    }
    if (analysisInProgressRef.current) return;

    analysisInProgressRef.current = true;
    setAnalyzing(true);
    setAnalysisError("");
    setCameraError("");
    setShowInspectionForm(false);

    try {
      const token = getAuthToken();

      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const formData = new FormData();

      formData.append("file", capturedBlob, "site-watch-capture.jpg");
      formData.append("inspection_name", inspectionName.trim());
      formData.append("location", siteLocation.trim());

      if (selectedProjectId) {
        formData.append("project_id", selectedProjectId);
      }

      const response = await fetch(`${API_BASE_URL}/api/inspections/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = Array.isArray(result.detail)
          ? result.detail.map((item) => item.msg).join(", ")
          : result.detail;

        throw new Error(detail || "The inspection could not be completed.");
      }

      setLatestAnalysis(result);

      setAnnotatedImageUrl(null);
      setPpeImageUrl(null);
      setAnnotatedImageError("");
      setPpeImageError("");

      const annotatedPath = result.annotated_image_url;

      const ppePath =
        result.ppe_annotated_image_url ||
        result.ppe_image_url;

      const [annotatedResult, ppeResult] = await Promise.allSettled([
        annotatedPath
          ? fetchProtectedImage(annotatedPath)
          : Promise.reject(new Error("YOLO inspection image is unavailable.")),

        ppePath
          ? fetchProtectedImage(ppePath)
          : Promise.reject(new Error("PPE detection image is unavailable.")),
      ]);

      if (annotatedResult.status === "fulfilled") {
        setAnnotatedImageUrl(annotatedResult.value);
      } else {
        setAnnotatedImageError(
          annotatedResult.reason?.message || "Unable to load YOLO inspection image."
        );
      }

      if (ppeResult.status === "fulfilled") {
        setPpeImageUrl(ppeResult.value);
      } else {
        setPpeImageError(
          ppeResult.reason?.message || "Unable to load PPE detection image."
        );
      }

      setCapturedBlob(null);

      setTimeout(() => {
        document
          .getElementById("sw-inspection-results")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (error) {
      console.error("Photo inspection error:", error);
      setAnalysisError(error.message || "Photo analysis failed.");
    } finally {
      analysisInProgressRef.current = false;
      setAnalyzing(false);
    }
  }
  async function fetchProtectedImage(imagePath) {
    if (!imagePath) {
      throw new Error("Image URL is not available.");
    }

    const token = getAuthToken();

    if (!token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const imageUrl = new URL(imagePath, `${API_BASE_URL}/`);

    // Only allow images served by your configured backend.
    if (imageUrl.origin !== new URL(API_BASE_URL).origin) {
      throw new Error("Invalid image source.");
    }

    const response = await fetch(imageUrl.href, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "image/*",
      },
    });

    if (!response.ok) {
      throw new Error(`Unable to load image (${response.status}).`);
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.startsWith("image/")) {
      throw new Error("The server did not return a valid image.");
    }

    const blob = await response.blob();

    return URL.createObjectURL(blob);
  }

  function getImageUrl(path) {
    if (!path) return null;
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
  }

  function formatValue(value) {
    if (value === null || value === undefined || value === "") return "Not available";
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
  }

  const riskAssessment = latestAnalysis?.risk_assessment || {};
  const hazardAnalysis = latestAnalysis?.hazard_analysis;
  const agentResult = latestAnalysis?.site_risk_agent;
  const detectionList = latestAnalysis?.detection_summary?.detections || [];
  const recommendations =
    agentResult?.recommendations ||
    hazardAnalysis?.recommendations ||
    latestAnalysis?.recommendations ||
    [];
  const hazardList = Array.isArray(hazardAnalysis?.hazards)
    ? hazardAnalysis.hazards
    : [];
  const ppeDetectionList = detectionList.filter((detection) => {
    const name = String(
      detection.class_name || detection.name || ""
    ).toLowerCase();

    return /(helmet|vest|glove|boot|shoe|goggle|mask|harness|ear.?protection)/.test(
      name
    );
  });
  return (
    <div className="dh-page sw-page">
      <style>{`
        .sw-page {
          --sw-bg: #080e18;
          --sw-panel: #101a29;
          --sw-border: #26354a;
          --sw-text: #edf3fb;
          --sw-muted: #8fa2bc;
          width: 100%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 14px;
          color: var(--sw-text);
          font-family: "DM Sans", sans-serif;
        }
        .sw-page, .sw-page * { box-sizing: border-box; }
        .sw-page h1, .sw-page h2, .sw-page h3, .sw-page p { margin-top: 0; }
        .sw-page h1, .sw-page h2, .sw-page h3, .sw-page strong { color: #f3f7fd; }
        .sw-page p { color: var(--sw-muted); }
        .sw-page button { font: inherit; cursor: pointer; }
        .sw-page .sw-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 18px;
        }
        .sw-page .sw-eyebrow {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 9px;
          color: #fb923c;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .65px;
        }
        .sw-page .sw-header h1 {
          margin: 0;
          color: #f5f8fc;
          font-family: "Manrope", sans-serif;
          font-size: clamp(28px, 3vw, 35px);
          font-weight: 800;
          letter-spacing: -1px;
        }
        .sw-page .sw-header p {
          margin: 9px 0 0;
          color: #91a4bd;
          font-size: 12px;
          line-height: 1.8;
        }
        .sw-page .sw-header-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
        }
        .sw-page .sw-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          padding: 10px 15px;
          border: 1px solid #2a3a50;
          border-radius: 9px;
          color: #dce6f4;
          background: #172337;
          font-size: 11px;
          font-weight: 750;
          transition: .18s ease;
        }
        .sw-page .sw-btn:hover { border-color: rgba(249,115,22,.55); background: #202e43; }
        .sw-page .sw-btn-primary {
          color: #fff;
          background: #f97316;
          border-color: #f97316;
        }
        .sw-page .sw-btn-primary:hover { background: #ea690d; border-color: #ea690d; }
        .sw-page .sw-btn:disabled { opacity: .6; cursor: not-allowed; }
        .sw-page .sw-panel {
          min-width: 0;
          padding: 21px;
          background: linear-gradient(145deg,#111b2a,#0d1522);
          border: 1px solid var(--sw-border);
          border-radius: 14px;
        }
        .sw-page .sw-panel-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }
        .sw-page .sw-panel-heading h2 {
          margin: 0;
          color: #eef4fc;
          font-family: "Manrope", sans-serif;
          font-size: 16px;
          font-weight: 800;
        }
        .sw-page .sw-panel-heading p {
          margin: 6px 0 0;
          color: #8fa2bc;
          font-size: 10px;
        }
        .sw-page .sw-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 10px;
          border: 1px solid #2a3a50;
          border-radius: 8px;
          color: #9aacc3;
          background: #172337;
          font-size: 10px;
          font-weight: 750;
          white-space: nowrap;
        }
        .sw-page .sw-status::before {
          content: "";
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #64748b;
        }
        .sw-page .sw-status.online {
          color: #6ee7b7;
          background: rgba(16,185,129,.08);
          border-color: rgba(52,211,153,.2);
        }
        .sw-page .sw-status.online::before { background: #34d399; }
        .sw-page .sw-camera-frame {
          overflow: hidden;
          border: 1px solid #2a3a50;
          border-radius: 11px;
          background: #080e18;
        }
        .sw-page .sw-camera-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 11px 14px;
          color: #a9bad0;
          background: #182538;
          border-bottom: 1px solid #2a3a50;
          font-size: 10px;
        }
        .sw-page .sw-camera-topbar span {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }
        .sw-page .sw-video-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: min(48vh, 470px);
          min-height: 300px;
          max-height: 470px;
          overflow: hidden;
          background: #080e18;
        }
        .sw-page .sw-live-video {
          display: block;
          width: 100%;
          height: 100%;
          max-height: 650px;
          object-fit: contain;
          background: #080e18;
        }
        .sw-page .sw-camera-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 300px;
          padding: 30px;
          text-align: center;
          background: radial-gradient(ellipse at center,rgba(59,130,246,.08),transparent 60%),#080e18;
        }
        .sw-page .sw-placeholder-icon {
          display: grid;
          place-items: center;
          width: 64px;
          height: 64px;
          margin-bottom: 15px;
          color: #8fa2bc;
          background: #172337;
          border: 1px solid #2a3a50;
          border-radius: 17px;
        }
        .sw-page .sw-camera-placeholder strong { color: #edf3fb; font-size: 14px; }
        .sw-page .sw-camera-placeholder p {
          max-width: 420px;
          margin: 8px 0 0;
          font-size: 11px;
          line-height: 1.7;
        }
        .sw-page .sw-error {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 11px 13px;
          color: #fda4af;
          background: rgba(244,63,94,.08);
          border: 1px solid rgba(244,63,94,.2);
          border-radius: 9px;
          font-size: 11px;
          line-height: 1.6;
        }
        .sw-page .sw-error svg { flex: 0 0 auto; margin-top: 1px; }
        .sw-page .sw-processing {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 12px 14px;
          color: #fdba74;
          background: rgba(249,115,22,.08);
          border: 1px solid rgba(249,115,22,.2);
          border-radius: 9px;
          font-size: 11px;
        }
        .sw-page .sw-results {
          scroll-margin-top: 90px;
        }
        .sw-page .sw-results-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 11px;
          margin: 17px 0;
        }
        .sw-page .sw-result-item {
          min-width: 0;
          padding: 13px;
          background: #0b1320;
          border: 1px solid #253449;
          border-radius: 9px;
        }
        .sw-page .sw-result-item span {
          display: block;
          margin-bottom: 7px;
          color: #8fa2bc;
          font-size: 9px;
        }
        .sw-page .sw-result-item strong {
          display: block;
          color: #edf3fb;
          font-size: 13px;
          overflow-wrap: anywhere;
        }
        .sw-page .sw-result-images {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 14px;
          margin: 16px 0;
        }
        .sw-page .sw-result-image {
          min-width: 0;
          overflow: hidden;
          border: 1px solid #29384d;
          border-radius: 10px;
          background: #0b1320;
        }
        .sw-page .sw-result-image h3 {
          margin: 0;
          padding: 11px 13px;
          color: #dce6f4;
          font-size: 11px;
        }
        .sw-page .sw-result-image img {
          display: block;
          width: 100%;
          max-height: 360px;
          object-fit: contain;
          background: #080e18;
        }
        .sw-page .sw-result-block {
          margin-top: 14px;
          padding: 14px;
          background: #0b1320;
          border: 1px solid #253449;
          border-radius: 10px;
        }
        .sw-page .sw-result-block h3 {
          margin: 0 0 10px;
          color: #fdba74;
          font-size: 12px;
        }
        .sw-page .sw-detection-list,
        .sw-page .sw-hazard-list {
          display: grid;
          gap: 9px;
        }
        .sw-page .sw-detection-row,
        .sw-page .sw-hazard-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
          padding: 12px;
          background: #111c2b;
          border: 1px solid #29394f;
          border-radius: 9px;
        }
        .sw-page .sw-detection-row strong,
        .sw-page .sw-hazard-row strong {
          display: block;
          color: #edf3fb;
          font-size: 11px;
          text-transform: capitalize;
        }
        .sw-page .sw-detection-row p,
        .sw-page .sw-hazard-row p {
          margin: 5px 0 0;
          color: #91a4bd;
          font-size: 10px;
          line-height: 1.6;
        }
        .sw-page .sw-confidence {
          flex: 0 0 auto;
          color: #a9bad0;
          font-size: 10px;
        }
        .sw-page .sw-severity {
          display: inline-flex;
          flex: 0 0 auto;
          padding: 5px 8px;
          border-radius: 6px;
          color: #fdba74;
          background: rgba(249,115,22,.1);
          border: 1px solid rgba(249,115,22,.2);
          font-size: 9px;
          font-weight: 800;
        }
        .sw-page .sw-recommendations {
          margin: 0;
          padding-left: 19px;
          color: #d1dbea;
          font-size: 11px;
          line-height: 1.8;
        }
        .sw-page .sw-empty-results {
          padding: 18px;
          color: #8fa2bc;
          background: #0b1320;
          border: 1px dashed #34445a;
          border-radius: 9px;
          font-size: 11px;
        }
        @media (max-width: 900px) {
          .sw-page .sw-results-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .sw-page .sw-result-images { grid-template-columns: minmax(0,1fr); }
        }
        @media (max-width: 600px) {
          .sw-page { gap: 15px; }
          .sw-page .sw-panel { padding: 14px; }
          .sw-page .sw-header-actions { width: 100%; }
          .sw-page .sw-btn { flex: 1; }
          .sw-page .sw-video-wrap,
          .sw-page .sw-camera-placeholder { min-height: 240px; height: 42vh; }
          .sw-page .sw-results-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .sw-page .sw-panel-heading { align-items: flex-start; }
        }
        .sw-page .sw-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .sw-page .sw-form-grid label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #dce6f4;
          font-size: 11px;
          font-weight: 700;
        }
        .sw-page .sw-form-grid label span {
          color: #dce6f4;
        }
        .sw-page .sw-form-grid input,
        .sw-page .sw-form-grid select {
          width: 100%;
          min-height: 42px;
          padding: 10px 12px;
          color: #edf3fb;
          background: #0b1320;
          border: 1px solid #2a3a50;
          border-radius: 8px;
          outline: none;
          font: inherit;
        }
        .sw-page .sw-form-grid input:focus,
        .sw-page .sw-form-grid select:focus {
          border-color: #f97316;
        }
        .sw-page .sw-form-grid select option {
          color: #edf3fb;
          background: #101a29;
        }
        .sw-page .sw-form-grid small {
          color: #fda4af;
          font-size: 10px;
        }
        .sw-page .sw-form-full {
          grid-column: 1 / -1;
        }
        @media (max-width: 600px) {
          .sw-page .sw-form-grid {
            grid-template-columns: 1fr;
          }
          .sw-page .sw-form-full {
            grid-column: auto;
          }
        }
      `}</style>

      <div className="sw-header">
        <div>
          <div className="sw-eyebrow">
            <Radio size={15} />
            SITE MONITORING CENTER
          </div>
          <h1>Site Watch</h1>
          <p>
            Capture site images and analyze construction safety using your AI
            inspection pipeline.
          </p>
        </div>

        <div className="sw-header-actions">
          {!cameraStream ? (
            <button
              type="button"
              className="sw-btn sw-btn-primary"
              onClick={startCamera}
              disabled={connecting}
            >
              <Camera size={16} />
              {connecting ? "Connecting..." : "Connect Webcam"}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="sw-btn sw-btn-primary"
                onClick={capturePhoto}
                disabled={analyzing}
              >
                {analyzing ? (
                  <Loader2 size={16} className="sw-spin" />
                ) : (
                  <Camera size={16} />
                )}
                {analyzing ? "Analyzing..." : "Capture Photo"}
              </button>
              <button
                type="button"
                className="sw-btn"
                onClick={stopCamera}
                disabled={analyzing}
              >
                <XCircle size={16} />
                Disconnect
              </button>
            </>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="sw-error" role="alert">
          <XCircle size={16} />
          {cameraError}
        </div>
      )}

      {analysisError && (
        <div className="sw-error" role="alert">
          <XCircle size={16} />
          {analysisError}
        </div>
      )}

      {showInspectionForm && (
        <section className="sw-panel">
          <div className="sw-panel-heading">
            <div>
              <h2>Inspection Details</h2>
              <p>Enter the site information before starting AI inspection.</p>
            </div>
            <span className="sw-status online">Photo Captured</span>
          </div>

          {capturedBlob && (
            <div className="sw-result-image" style={{ marginBottom: 18 }}>
              <h3>Captured Photograph Preview</h3>
              <img
                src={URL.createObjectURL(capturedBlob)}
                alt="Captured construction site"
              />
            </div>
          )}

          <form onSubmit={submitInspection}>
            <div className="sw-form-grid">
              <label>
                <span>Inspection Name *</span>
                <input
                  type="text"
                  value={inspectionName}
                  onChange={(event) => setInspectionName(event.target.value)}
                  placeholder="e.g. Morning Safety Inspection"
                  required
                />
              </label>

              <label>
                <span>Project Name</span>
                <select
                  value={selectedProjectId}
                  onChange={(event) => setSelectedProjectId(event.target.value)}
                >
                  <option value="">Select a project</option>

                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>

                {projectsLoading && <small>Loading projects...</small>}
                {projectError && <small>{projectError}</small>}
              </label>

              <label className="sw-form-full">
                <span>Site Location *</span>
                <input
                  type="text"
                  value={siteLocation}
                  onChange={(event) => setSiteLocation(event.target.value)}
                  placeholder="Enter construction site location"
                  required
                />
              </label>
            </div>

            <div className="sw-header-actions" style={{ marginTop: 20 }}>
              <button
                type="submit"
                className="sw-btn sw-btn-primary"
                disabled={analyzing || !capturedBlob}
              >
                <ShieldCheck size={16} />
                Submit Inspection
              </button>

              <button
                type="button"
                className="sw-btn"
                onClick={() => {
                  setShowInspectionForm(false);
                  setCapturedBlob(null);
                }}
                disabled={analyzing}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="sw-panel">
        <div className="sw-panel-heading">
          <div>
            <h2>Webcam Preview</h2>
            <p>Live feed from your connected device</p>
          </div>
          <span className={`sw-status ${cameraStream ? "online" : ""}`}>
            {cameraStream ? "Connected" : "Disconnected"}
          </span>
        </div>

        <div className="sw-camera-frame">
          <div className="sw-camera-topbar">
            <span>
              <Video size={15} />
              Local Webcam
            </span>
            <span>
              <Clock3 size={14} />
              {cameraStream ? "Camera active" : "Waiting for connection"}
            </span>
          </div>

          <div className="sw-video-wrap">
            {cameraStream ? (
              <video
                ref={videoRef}
                className="sw-live-video"
                autoPlay
                playsInline
                muted
              />
            ) : (
              <div className="sw-camera-placeholder">
                <span className="sw-placeholder-icon">
                  <Camera size={29} />
                </span>
                <strong>Connect your webcam</strong>
                <p>
                  Select Connect Webcam and allow browser camera permission.
                  Your actual camera feed will appear here.
                </p>
              </div>
            )}
          </div>
        </div>

        {analyzing && (
          <div className="sw-processing" style={{ marginTop: 14 }}>
            <Loader2 size={16} className="sw-spin" />
            Capturing image and running the YOLO safety inspection pipeline...
          </div>
        )}
      </section>

      {latestAnalysis && (
        <section className="sw-panel sw-results" id="sw-inspection-results">
          <div className="sw-panel-heading">
            <div>
              <h2>AI Inspection Results</h2>
              <p>Analysis of your recently captured photograph</p>
            </div>
            <span className="sw-status online">
              <CheckCircle2 size={13} />
              Completed
            </span>
          </div>

          <div className="sw-results-grid">
            <div className="sw-result-item">
              <span>Inspection ID</span>
              <strong>#{latestAnalysis.inspection_id ?? "N/A"}</strong>
            </div>
            <div className="sw-result-item">
              <span>Total detections</span>
              <strong>
                {latestAnalysis.detection_summary?.total_detections ?? 0}
              </strong>
            </div>
            <div className="sw-result-item">
              <span>Risk score</span>
              <strong>{formatValue(riskAssessment.risk_score)}</strong>
            </div>
            <div className="sw-result-item">
              <span>Risk level</span>
              <strong>
                {riskAssessment.risk_level || "Needs Review"}
              </strong>
            </div>
          </div>

          <div className="sw-result-images">
            {/* YOLO Inspection Image */}
            <div className="sw-result-image">
              <h3>YOLO Inspection Image</h3>

              {annotatedImageUrl ? (
                <img
                  src={annotatedImageUrl}
                  alt="YOLO annotated inspection image"
                />
              ) : (
                <div className="sw-empty-results">
                  {annotatedImageError || "Loading YOLO inspection image..."}
                </div>
              )}
            </div>
            {/* PPE Detection Image */}
            <div className="sw-result-image">
              <h3>PPE Detection Image</h3>

              {ppeImageUrl ? (
                <img
                  src={ppeImageUrl}
                  alt="PPE detection annotated image"
                />
              ) : (
                <div className="sw-empty-results">
                  {ppeImageError || "Loading PPE detection image..."}
                </div>
              )}
            </div>
          </div>

          <div className="sw-result-block">
            <h3>
              <Activity
                size={14}
                style={{ verticalAlign: "middle", marginRight: 6 }}
              />
              Detected PPE Objects
            </h3>

            {ppeDetectionList.length > 0 && (
              <div className="sw-detection-list">
                {ppeDetectionList.map((detection, index) => (
                  <div
                    className="sw-detection-row"
                    key={`${detection.class_name || "ppe"}-${index}`}
                  >
                    <div>
                      <strong>
                        {String(
                          detection.class_name || detection.name || "PPE Object"
                        ).replaceAll("_", " ")}
                      </strong>
                      <p>Detected PPE item</p>
                    </div>

                    <span className="sw-confidence">
                      {typeof detection.confidence === "number"
                        ? `${(detection.confidence * 100).toFixed(1)}% confidence`
                        : "Confidence unavailable"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sw-result-block">
            <h3>
              <ShieldCheck size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Hazard Analysis
            </h3>
            {hazardList.length > 0 ? (
              <div className="sw-hazard-list">
                {hazardList.map((hazard, index) => (
                  <div className="sw-hazard-row" key={`${hazard.hazard || "hazard"}-${index}`}>
                    <div>
                      <strong>{hazard.hazard || hazard.title || "Safety hazard"}</strong>
                      <p>{hazard.description || "A safety finding requires review."}</p>
                      {hazard.recommendation && (
                        <p><b>Suggested action:</b> {hazard.recommendation}</p>
                      )}
                    </div>
                    <span className="sw-severity">{hazard.severity || "Review"}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sw-empty-results">
                No hazards were returned by the analysis. This does not guarantee that the site is hazard-free; continue normal safety checks.
              </div>
            )}
          </div>

          <div className="sw-result-block">
            <h3>Site Risk Agent Recommendations</h3>
            {Array.isArray(recommendations) && recommendations.length > 0 ? (
              <ul className="sw-recommendations">
                {recommendations.map((item, index) => (
                  <li key={index}>
                    {typeof item === "string"
                      ? item
                      : item?.recommendation || item?.action || formatValue(item)}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="sw-empty-results">
                No additional recommendations were returned for this inspection.
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
