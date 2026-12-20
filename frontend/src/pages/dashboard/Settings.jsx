
import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Database,
  // Download,
  Eye,
  EyeOff,
  Lock,
  Monitor,
  Moon,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
// import "../../styles/dashboard.css";

const initialSettings = {
  fullName: "Site Administrator",
  email: "admin@constructsafe.ai",
  role: "Safety Administrator",
  company: "ConstructSafe Demo Company",
  timezone: "Asia/Kolkata",
  language: "English",
  emailNotifications: true,
  criticalAlerts: true,
  inspectionUpdates: true,
  weeklyReport: false,
  theme: "system",
  compactMode: false,
  confidenceThreshold: 50,
  autoSaveInspections: true,
};

export default function Settings() {
  const { user, updateUser } = useAuth();

  const [settings, setSettings] = useState(() => {
    let savedSettings = {};

    try {
      savedSettings = JSON.parse(
        localStorage.getItem("constructsafe-demo-settings") || "{}"
      );
    } catch {
      savedSettings = {};
    }

    const currentName =
      user?.name || user?.fullName || user?.displayName || savedSettings.fullName;
    const currentEmail = user?.email || savedSettings.email;

    return {
      ...initialSettings,
      ...savedSettings,
      fullName: currentName || initialSettings.fullName,
      email: currentEmail || initialSettings.email,
    };
  });
  const [activeSection, setActiveSection] = useState("profile");
  const [showEmail, setShowEmail] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  // const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
    setNotice("");
  }

  function saveSettings(event) {
    event.preventDefault();
    setSaving(true);

    try {
      localStorage.setItem(
        "constructsafe-demo-settings",
        JSON.stringify(settings)
      );

      if (activeSection === "profile") {
        updateUser({
          name: settings.fullName.trim(),
          fullName: settings.fullName.trim(),
          email: settings.email.trim(),
        });
      }

      setNotice(
        activeSection === "profile"
          ? "Profile saved. Your dashboard header now uses these details."
          : "Settings saved on this device."
      );
    } catch {
      setNotice("Unable to save settings in this browser.");
    } finally {
      setSaving(false);
    }
  }

  function resetSettings() {
    setSettings((current) => ({
      ...initialSettings,
      fullName: user?.name || user?.fullName || current.fullName,
      email: user?.email || current.email,
    }));
    setNotice("Settings preferences have been reset. Your account details were kept.");
    setShowResetConfirm(false);
  }

  // function exportSettings() {
  //   const exportData = {
  //     exportedAt: new Date().toISOString(),
  //     application: "ConstructSafe AI",
  //     settings,
  //   };

  //   const blob = new Blob([JSON.stringify(exportData, null, 2)], {
  //     type: "application/json",
  //   });

  //   const url = URL.createObjectURL(blob);
  //   const anchor = document.createElement("a");
  //   anchor.href = url;
  //   anchor.download = "constructsafe-settings.json";
  //   anchor.click();
  //   URL.revokeObjectURL(url);

  //   setShowExportConfirm(false);
  //   setNotice("Settings export generated.");
  // }

  const sections = [
    { id: "profile", label: "Profile", icon: User },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "appearance", label: "Appearance", icon: Monitor },
    { id: "security", label: "Security", icon: Shield },
    { id: "ai", label: "AI inspection", icon: Database },
  ];

  return (
    <div className="dh-page st-page">

      <style>{`
        .st-page {
          --st-bg: #0a111c;
          --st-panel: #101a29;
          --st-panel-2: #0c1523;
          --st-border: #26364c;
          --st-text: #edf4ff;
          --st-muted: #8ea4c1;
          --st-orange: #ff7817;
          color: var(--st-text);
          width: 100%;
          min-width: 0;
          padding: 28px;
          background: transparent;
          box-sizing: border-box;
        }
        .st-page * { box-sizing: border-box; }
        .st-page .st-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 24px;
        }
        .st-page .dh-eyebrow {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--st-orange);
          font-size: 11px;
          line-height: 1.4;
          font-weight: 800;
          letter-spacing: .08em;
          margin-bottom: 10px;
        }
        .st-page .st-header h1 {
          color: #f5f8ff;
          font-size: clamp(28px, 3vw, 36px);
          font-weight: 750;
          line-height: 1.12;
          letter-spacing: -.035em;
          margin: 0 0 9px;
        }
        .st-page .st-header p {
          color: var(--st-muted);
          font-size: 13px;
          line-height: 1.7;
          margin: 0;
          max-width: 720px;
        }
        .st-page .st-back-link {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 42px;
          padding: 0 15px;
          border-radius: 10px;
          background: #172438;
          border: 1px solid #2a3b53;
          color: #e2ebf8;
          text-decoration: none;
          font-size: 12px;
          font-weight: 700;
          transition: background .18s ease, border-color .18s ease;
        }
        .st-page .st-back-link:hover { background: #1d2d44; border-color: #435a78; }
        .st-page .st-notice {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0 0 18px;
          padding: 12px 14px;
          border: 1px solid rgba(34, 197, 139, .3);
          border-radius: 11px;
          background: rgba(16, 185, 129, .09);
          color: #5ee5b4;
          font-size: 12px;
        }
        .st-page .st-notice span { flex: 1; }
        .st-page .st-notice button {
          display: grid;
          place-items: center;
          padding: 4px;
          border: 0;
          background: transparent;
          color: inherit;
          cursor: pointer;
        }
        .st-page .st-layout {
          display: grid;
          grid-template-columns: 238px minmax(0, 1fr);
          align-items: start;
          gap: 18px;
        }
        .st-page .st-sidebar,
        .st-page .st-content,
        .st-page .st-export-row {
          min-width: 0;
          border: 1px solid var(--st-border);
          border-radius: 15px;
          background: linear-gradient(145deg, #111c2c 0%, #0e1725 100%);
          box-shadow: 0 8px 24px rgba(0,0,0,.08);
        }
        .st-page .st-sidebar { padding: 17px 12px 12px; position: sticky; top: 18px; }
        .st-page .st-account-summary {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 5px 6px 19px;
          border-bottom: 1px solid rgba(47, 64, 87, .75);
          min-width: 0;
        }
        .st-page .st-avatar {
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          width: 43px;
          height: 43px;
          border-radius: 12px;
          color: #ff9a4a;
          background: rgba(255, 120, 23, .12);
          border: 1px solid rgba(255, 120, 23, .28);
        }
        .st-page .st-account-summary > div:last-child { min-width: 0; }
        .st-page .st-account-summary strong {
          display: block;
          overflow-wrap: anywhere;
          color: #f0f5ff;
          font-size: 12px;
          font-weight: 750;
          line-height: 1.5;
        }
        .st-page .st-account-summary span {
          display: block;
          color: var(--st-muted);
          font-size: 10px;
          line-height: 1.5;
          margin-top: 3px;
        }
        .st-page .st-nav { display: grid; gap: 5px; padding: 15px 0; }
        .st-page .st-nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          min-height: 41px;
          padding: 0 10px;
          text-align: left;
          color: #9db0ca;
          border: 1px solid transparent;
          border-radius: 9px;
          background: transparent;
          font: inherit;
          font-size: 12px;
          cursor: pointer;
          transition: color .16s ease, background .16s ease, border-color .16s ease;
        }
        .st-page .st-nav-item > svg:first-child { flex: 0 0 auto; color: #91a6c1; }
        .st-page .st-nav-item span { flex: 1; }
        .st-page .st-nav-chevron { color: #6f829d; }
        .st-page .st-nav-item:hover { background: #152236; color: #eef4ff; }
        .st-page .st-nav-item.active {
          color: #ff9847;
          background: rgba(255, 120, 23, .10);
          border-color: rgba(255, 120, 23, .25);
          box-shadow: inset 3px 0 0 var(--st-orange);
        }
        .st-page .st-nav-item.active > svg:first-child { color: #ff9847; }
        .st-page .st-sidebar-footer {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 13px 8px 3px;
          border-top: 1px solid rgba(47, 64, 87, .75);
          color: #8fa4bf;
          font-size: 10px;
        }
        .st-page .st-demo-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #f5a623;
          box-shadow: 0 0 0 4px rgba(245,166,35,.1);
        }
        .st-page .st-content { padding: 25px; }
        .st-page .st-section-heading {
          padding-bottom: 19px;
          margin-bottom: 21px;
          border-bottom: 1px solid rgba(47, 64, 87, .8);
        }
        .st-page .st-section-heading h2 {
          color: #f3f7ff;
          margin: 0 0 7px;
          font-size: 19px;
          font-weight: 750;
          letter-spacing: -.02em;
        }
        .st-page .st-section-heading p {
          color: var(--st-muted);
          margin: 0;
          font-size: 12px;
          line-height: 1.65;
        }
        .st-page .st-profile-banner {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 17px;
          margin-bottom: 22px;
          border: 1px solid rgba(255, 120, 23, .22);
          border-radius: 12px;
          background: linear-gradient(105deg, rgba(255,120,23,.09), rgba(17,28,44,.75) 60%);
        }
        .st-page .st-avatar-large { width: 54px; height: 54px; border-radius: 15px; }
        .st-page .st-profile-banner strong { color: #f5f8ff; font-size: 14px; }
        .st-page .st-profile-banner p { color: #c1cee0; font-size: 11px; margin: 4px 0; }
        .st-page .st-profile-banner span { color: var(--st-muted); font-size: 10px; }
        .st-page .st-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 17px 18px; }
        .st-page .st-field { display: grid; gap: 8px; min-width: 0; color: #b9c8dc; font-size: 11px; font-weight: 700; }
        .st-page .st-field input,
        .st-page .st-field select,
        .st-page .st-input-with-action input {
          width: 100%;
          min-width: 0;
          min-height: 43px;
          padding: 0 12px;
          color: #e6eefb;
          background: #0b1421;
          border: 1px solid #2a3a51;
          border-radius: 9px;
          outline: none;
          font: inherit;
          font-size: 12px;
          transition: border-color .15s ease, box-shadow .15s ease;
        }
        .st-page .st-field input::placeholder { color: #657b98; }
        .st-page .st-field input:focus,
        .st-page .st-field select:focus,
        .st-page .st-input-with-action input:focus {
          border-color: #f47a1a;
          box-shadow: 0 0 0 3px rgba(255,120,23,.1);
        }
        .st-page .st-field select option { background: #101a29; color: #e6eefb; }
        .st-page .st-input-with-action { display: flex; position: relative; min-width: 0; }
        .st-page .st-input-with-action input { padding-right: 42px; }
        .st-page .st-input-with-action button {
          position: absolute;
          right: 5px;
          top: 5px;
          display: grid;
          place-items: center;
          width: 33px;
          height: 33px;
          border: 0;
          border-radius: 7px;
          color: #8fa4bf;
          background: transparent;
          cursor: pointer;
        }
        .st-page .st-input-with-action button:hover { background: #19263a; color: #fff; }
        .st-page .st-info-panel,
        .st-page .st-ai-note,
        .st-page .st-privacy-note {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 15px;
          margin-top: 22px;
          border: 1px solid rgba(59,130,246,.22);
          border-radius: 11px;
          color: #8dbaff;
          background: rgba(37,99,235,.07);
        }
        .st-page .st-info-panel > svg,
        .st-page .st-ai-note > svg,
        .st-page .st-privacy-note > svg { flex: 0 0 auto; margin-top: 1px; }
        .st-page .st-info-panel strong,
        .st-page .st-ai-note strong,
        .st-page .st-privacy-note strong { display: block; color: #dceaff; font-size: 12px; margin-bottom: 5px; }
        .st-page .st-info-panel p,
        .st-page .st-ai-note p,
        .st-page .st-privacy-note p { margin: 0; color: #91a8c6; font-size: 11px; line-height: 1.7; }
        .st-page .st-settings-list { display: grid; }
        .st-page .st-toggle-row {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 17px 0;
          border-bottom: 1px solid rgba(47,64,87,.65);
        }
        .st-page .st-toggle-row:first-child { padding-top: 0; }
        .st-page .st-toggle-icon {
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          width: 39px;
          height: 39px;
          border-radius: 11px;
          color: #ff9847;
          border: 1px solid rgba(255,120,23,.2);
          background: rgba(255,120,23,.09);
        }
        .st-page .st-toggle-copy { flex: 1; min-width: 0; }
        .st-page .st-toggle-copy strong { display: block; color: #eaf1fc; font-size: 12px; margin-bottom: 5px; }
        .st-page .st-toggle-copy p { color: var(--st-muted); font-size: 11px; line-height: 1.55; margin: 0; }
        .st-page .st-switch {
          position: relative;
          flex: 0 0 auto;
          width: 42px;
          height: 24px;
          padding: 3px;
          border: 1px solid #3a4a61;
          border-radius: 99px;
          background: #253247;
          cursor: pointer;
          transition: background .18s ease, border-color .18s ease;
        }
        .st-page .st-switch span {
          display: block;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #d4deec;
          transition: transform .18s ease;
        }
        .st-page .st-switch.checked { background: #e96c12; border-color: #ff8b31; }
        .st-page .st-switch.checked span { background: white; transform: translateX(17px); }
        .st-page .st-setting-block {
          padding: 18px;
          border: 1px solid var(--st-border);
          border-radius: 12px;
          background: rgba(8,17,29,.45);
          margin-bottom: 18px;
        }
        .st-page .st-setting-copy strong { display: block; color: #edf4ff; font-size: 12px; margin-bottom: 5px; }
        .st-page .st-setting-copy p { color: var(--st-muted); font-size: 11px; line-height: 1.6; margin: 0; }
        .st-page .st-theme-options { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 11px; margin-top: 17px; }
        .st-page .st-theme-option {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 12px;
          min-height: 100px;
          padding: 15px;
          border: 1px solid #2b3a51;
          border-radius: 11px;
          color: #9fb1c9;
          background: #0b1421;
          cursor: pointer;
          text-align: left;
        }
        .st-page .st-theme-option span { font-size: 12px; font-weight: 700; }
        .st-page .st-theme-option.selected { border-color: #f47a1a; color: #ff9847; background: rgba(255,120,23,.08); box-shadow: inset 0 0 0 1px rgba(255,120,23,.1); }
        .st-page .st-theme-check { position: absolute; top: 12px; right: 12px; }
        .st-page .st-security-card,
        .st-page .st-ai-info {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 17px;
          margin-bottom: 20px;
          border: 1px solid var(--st-border);
          border-radius: 12px;
          background: #0c1523;
        }
        .st-page .st-security-icon,
        .st-page .st-ai-info > span {
          display: grid;
          place-items: center;
          flex: 0 0 auto;
          width: 44px;
          height: 44px;
          border-radius: 12px;
          color: #ff9847;
          background: rgba(255,120,23,.1);
          border: 1px solid rgba(255,120,23,.22);
        }
        .st-page .st-security-card strong,
        .st-page .st-ai-info strong { display: block; color: #edf4ff; font-size: 12px; margin-bottom: 6px; }
        .st-page .st-security-card p,
        .st-page .st-ai-info p { color: var(--st-muted); font-size: 11px; line-height: 1.65; margin: 0 0 10px; }
        .st-page .st-security-status { display: inline-flex; align-items: center; gap: 6px; color: #ffb16e; font-size: 10px; font-weight: 700; }
        .st-page .st-privacy-note { border-color: rgba(16,185,129,.2); background: rgba(16,185,129,.06); color: #4bd9a5; }
        .st-page .st-privacy-note strong { color: #c9f8e8; }
        .st-page .st-privacy-note p { color: #8fb9ae; }
        .st-page .st-danger-zone {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          margin-top: 22px;
          padding: 17px;
          border: 1px solid rgba(248, 113, 113, .25);
          border-radius: 12px;
          background: rgba(127,29,29,.09);
        }
        .st-page .st-danger-zone strong { color: #fecaca; font-size: 12px; }
        .st-page .st-danger-zone p { color: #a88f9a; font-size: 11px; line-height: 1.6; margin: 5px 0 0; }
        .st-page .st-danger-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          gap: 7px;
          min-height: 36px;
          padding: 0 11px;
          border: 1px solid rgba(248,113,113,.35);
          border-radius: 8px;
          background: rgba(220,38,38,.12);
          color: #fca5a5;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }
        .st-page .st-danger-button:hover { background: rgba(220,38,38,.2); }
        .st-page .st-slider-row { display: flex; align-items: center; gap: 17px; margin-top: 18px; }
        .st-page .st-slider-row input { flex: 1; min-width: 0; accent-color: #ff7817; cursor: pointer; }
        .st-page .st-slider-row strong { min-width: 52px; color: #ff9847; font-size: 18px; text-align: right; }
        .st-page .st-slider-labels { display: flex; justify-content: space-between; gap: 12px; color: #758ba7; font-size: 10px; margin-top: 8px; }
        .st-page .st-ai-links { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 18px; }
        .st-page .st-ai-links a {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 9px 11px;
          border: 1px solid #2a3a51;
          border-radius: 8px;
          color: #ff9847;
          background: #111d2d;
          text-decoration: none;
          font-size: 11px;
          font-weight: 700;
        }
        .st-page .st-ai-links a:hover { border-color: #e87924; background: rgba(255,120,23,.08); }
        .st-page .st-save-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-top: 26px;
          padding-top: 20px;
          border-top: 1px solid rgba(47,64,87,.8);
        }
        .st-page .st-save-bar > span { color: #8297b3; font-size: 10px; line-height: 1.5; }
        .st-page .dh-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          padding: 0 15px;
          border-radius: 9px;
          font-size: 11px;
          font-weight: 750;
          text-decoration: none;
          cursor: pointer;
          transition: transform .15s ease, background .15s ease;
        }
        .st-page .dh-btn:disabled { opacity: .65; cursor: wait; }
        .st-page .dh-btn-primary { color: #fff; background: #ff7817; border: 1px solid #ff7817; }
        .st-page .dh-btn-primary:hover { background: #f26a0a; transform: translateY(-1px); }
        .st-page .dh-btn-secondary { color: #dce7f7; background: #172438; border: 1px solid #2b3d55; }
        .st-page .dh-btn-secondary:hover { background: #1d2d44; }
        .st-page .st-export-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          margin-top: 18px;
          padding: 17px 20px;
        }
        .st-page .st-export-row > div { display: flex; align-items: center; gap: 12px; color: #ff9847; }
        .st-page .st-export-row span { display: grid; gap: 4px; }
        .st-page .st-export-row strong { color: #eaf2ff; font-size: 12px; }
        .st-page .st-export-row small { color: var(--st-muted); font-size: 10px; }
        .st-page .st-dialog-backdrop {
          position: fixed;
          z-index: 9999;
          inset: 0;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(2,7,14,.78);
          backdrop-filter: blur(5px);
        }
        .st-page .st-dialog {
          width: min(100%, 430px);
          padding: 25px;
          border: 1px solid #34445d;
          border-radius: 16px;
          background: #111c2c;
          box-shadow: 0 24px 80px rgba(0,0,0,.45);
        }
        .st-page .st-dialog-icon {
          display: grid;
          place-items: center;
          width: 46px;
          height: 46px;
          margin-bottom: 16px;
          border: 1px solid rgba(255,120,23,.25);
          border-radius: 13px;
          color: #ff9847;
          background: rgba(255,120,23,.1);
        }
        .st-page .st-dialog h2 { color: #f2f6ff; font-size: 19px; margin: 0 0 9px; }
        .st-page .st-dialog p { color: #9db0ca; font-size: 12px; line-height: 1.7; margin: 0; }
        .st-page .st-dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 24px; }
        @media (max-width: 1050px) {
          .st-page { padding: 22px; }
          .st-page .st-layout { grid-template-columns: 205px minmax(0,1fr); gap: 14px; }
          .st-page .st-content { padding: 20px; }
        }
        @media (max-width: 760px) {
          .st-page { padding: 16px; }
          .st-page .st-header { flex-direction: column; }
          .st-page .st-back-link { align-self: flex-start; }
          .st-page .st-layout { grid-template-columns: minmax(0,1fr); }
          .st-page .st-sidebar { position: static; }
          .st-page .st-nav { grid-template-columns: repeat(2, minmax(0,1fr)); }
          .st-page .st-nav-item { padding: 0 8px; font-size: 11px; }
          .st-page .st-nav-chevron { display: none; }
          .st-page .st-content { padding: 17px; }
          .st-page .st-form-grid { grid-template-columns: minmax(0,1fr); }
          .st-page .st-save-bar { align-items: stretch; flex-direction: column; }
          .st-page .st-save-bar .dh-btn { width: 100%; }
        }
        @media (max-width: 440px) {
          .st-page .st-nav { grid-template-columns: minmax(0,1fr); }
          .st-page .st-theme-options { grid-template-columns: minmax(0,1fr); }
          .st-page .st-theme-option { min-height: 68px; flex-direction: row; align-items: center; }
          .st-page .st-danger-zone { align-items: stretch; flex-direction: column; }
          .st-page .st-danger-button { align-self: flex-start; }
          .st-page .st-export-row { padding: 14px; }
          .st-page .st-dialog-actions { flex-direction: column-reverse; }
          .st-page .st-dialog-actions .dh-btn { width: 100%; }
        }
      `}</style>
      <div className="dh-page-header st-header">
        <div>
          <div className="dh-eyebrow">
            <ShieldCheck size={15} />
            WORKSPACE CONFIGURATION
          </div>
          <h1>Settings</h1>
          <p>
            Manage your profile, notifications, appearance, and AI inspection
            preferences.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="dh-btn dh-btn-secondary st-back-link"
        >
          <ArrowLeft size={16} />
          Back to dashboard
        </Link>
      </div>

      {notice && (
        <div className="st-notice" role="status">
          <Check size={17} />
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="st-layout">
        <aside className="dh-card st-sidebar">
          <div className="st-account-summary">
            <div className="st-avatar">
              <User size={25} />
            </div>
            <div>
              <strong>{user?.name || user?.fullName || settings.fullName || "Workspace User"}</strong>
              <span>{user?.email || settings.email || "No email available"}</span>
            </div>
          </div>

          <nav className="st-nav" aria-label="Settings sections">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                className={`st-nav-item ${
                  activeSection === id ? "active" : ""
                }`}
                onClick={() => setActiveSection(id)}
                aria-current={activeSection === id ? "page" : undefined}
              >
                <Icon size={17} />
                <span>{label}</span>
                <ChevronRight size={15} className="st-nav-chevron" />
              </button>
            ))}
          </nav>

          <div className="st-sidebar-footer">
            <span className="st-demo-dot" />
            Demo workspace
          </div>
        </aside>

        <form className="dh-card st-content" onSubmit={saveSettings}>
          {activeSection === "profile" && (
            <section>
              <SectionHeading
                title="Profile settings"
                description="Update the details associated with your workspace profile."
              />

              <div className="st-profile-banner">
                <div className="st-avatar st-avatar-large">
                  <User size={30} />
                </div>
                <div>
                  <strong>{user?.name || user?.fullName || settings.fullName || "Workspace User"}</strong>
                  <p>{user?.email || settings.email || "No email available"}</p>
                  <span>{settings.role} · ConstructSafe AI workspace</span>
                </div>
              </div>

              <div className="st-form-grid">
                <Field label="Full name">
                  <input
                    value={settings.fullName}
                    onChange={(event) =>
                      updateSetting("fullName", event.target.value)
                    }
                    placeholder="Enter your full name"
                    maxLength={100}
                  />
                </Field>

                <Field label="Role">
                  <input
                    value={settings.role}
                    onChange={(event) =>
                      updateSetting("role", event.target.value)
                    }
                    placeholder="Your role"
                    maxLength={100}
                  />
                </Field>

                <Field label="Email address">
                  <div className="st-input-with-action">
                    <input
                      type={showEmail ? "text" : "email"}
                      value={settings.email}
                      onChange={(event) =>
                        updateSetting("email", event.target.value)
                      }
                      placeholder="you@company.com"
                      maxLength={150}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmail((current) => !current)}
                      aria-label={showEmail ? "Hide email" : "Show email"}
                    >
                      {showEmail ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </Field>

                <Field label="Company / organization">
                  <input
                    value={settings.company}
                    onChange={(event) =>
                      updateSetting("company", event.target.value)
                    }
                    placeholder="Company name"
                    maxLength={150}
                  />
                </Field>

                <Field label="Language">
                  <select
                    value={settings.language}
                    onChange={(event) =>
                      updateSetting("language", event.target.value)
                    }
                  >
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Marathi</option>
                  </select>
                </Field>

                <Field label="Time zone">
                  <select
                    value={settings.timezone}
                    onChange={(event) =>
                      updateSetting("timezone", event.target.value)
                    }
                  >
                    <option value="Asia/Kolkata">
                      India Standard Time (IST)
                    </option>
                    <option value="UTC">Coordinated Universal Time (UTC)</option>
                    <option value="Asia/Dubai">Gulf Standard Time</option>
                    <option value="Europe/London">United Kingdom</option>
                    <option value="America/New_York">US Eastern Time</option>
                  </select>
                </Field>
              </div>

              <InfoPanel icon={User} title="Profile information">
                Saving your name and email updates the shared frontend account profile,
                including the name and email shown in the dashboard header. Server-side
                account changes require the authentication API to support profile updates.
              </InfoPanel>
            </section>
          )}

          {activeSection === "notifications" && (
            <section>
              <SectionHeading
                title="Notification preferences"
                description="Choose the types of safety updates you want to receive."
              />

              <div className="st-settings-list">
                <ToggleRow
                  icon={Bell}
                  title="Email notifications"
                  description="Master preference for email notification features."
                  checked={settings.emailNotifications}
                  onChange={(value) =>
                    updateSetting("emailNotifications", value)
                  }
                />

                <ToggleRow
                  icon={ShieldAlertIcon}
                  title="Critical safety alerts"
                  description="High-priority hazards and critical PPE violations."
                  checked={settings.criticalAlerts}
                  onChange={(value) => updateSetting("criticalAlerts", value)}
                />

                <ToggleRow
                  icon={Check}
                  title="Inspection updates"
                  description="Updates when inspections or corrective actions change."
                  checked={settings.inspectionUpdates}
                  onChange={(value) =>
                    updateSetting("inspectionUpdates", value)
                  }
                />

                <ToggleRow
                  icon={Database}
                  title="Weekly safety report"
                  description="A weekly summary of inspections, hazards, and risk trends."
                  checked={settings.weeklyReport}
                  onChange={(value) => updateSetting("weeklyReport", value)}
                />
              </div>

              <InfoPanel icon={Bell} title="Notification delivery">
                Notification preferences are stored locally in this prototype.
                Email delivery and real-time alerts require backend integration.
              </InfoPanel>
            </section>
          )}

          {activeSection === "appearance" && (
            <section>
              <SectionHeading
                title="Appearance"
                description="Customize the visual preferences of your workspace."
              />

              <div className="st-setting-block">
                <div className="st-setting-copy">
                  <strong>Workspace theme</strong>
                  <p>Choose how the workspace should appear.</p>
                </div>

                <div className="st-theme-options">
                  {[
                    { value: "light", label: "Light", icon: Sun },
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "system", label: "System", icon: Monitor },
                  ].map(({ value, label, icon: Icon }) => (
                    <button
                      type="button"
                      key={value}
                      className={`st-theme-option ${
                        settings.theme === value ? "selected" : ""
                      }`}
                      onClick={() => updateSetting("theme", value)}
                      aria-pressed={settings.theme === value}
                    >
                      <Icon size={22} />
                      <span>{label}</span>
                      {settings.theme === value && (
                        <Check size={15} className="st-theme-check" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="st-settings-list">
                <ToggleRow
                  icon={Monitor}
                  title="Compact dashboard"
                  description="Prefer a denser layout with less spacing."
                  checked={settings.compactMode}
                  onChange={(value) => updateSetting("compactMode", value)}
                />
              </div>

              <InfoPanel icon={Monitor} title="Theme preview">
                These appearance options are saved as preferences. Applying a
                global dark theme or compact layout requires connecting them to
                your app-wide theme and layout styles.
              </InfoPanel>
            </section>
          )}

          {activeSection === "security" && (
            <section>
              <SectionHeading
                title="Security and privacy"
                description="Review workspace security preferences and data handling."
              />

              <div className="st-security-card">
                <span className="st-security-icon">
                  <Lock size={21} />
                </span>
                <div>
                  <strong>Authentication and access</strong>
                  <p>
                    Account authentication is managed separately from these
                    frontend preferences.
                  </p>
                  <span className="st-security-status">
                    <ShieldCheck size={14} />
                    Backend integration required
                  </span>
                </div>
              </div>

              <div className="st-settings-list">
                <ToggleRow
                  icon={Database}
                  title="Auto-save inspection preferences"
                  description="Keep inspection-related preferences in this browser."
                  checked={settings.autoSaveInspections}
                  onChange={(value) =>
                    updateSetting("autoSaveInspections", value)
                  }
                />
              </div>

              <div className="st-privacy-note">
                <Shield size={19} />
                <div>
                  <strong>Construction data privacy</strong>
                  <p>
                    Site images, inspection records, and company information
                    should remain isolated by organization. Cross-company
                    sharing or model training should only use explicitly
                    approved, privacy-filtered data.
                  </p>
                </div>
              </div>

              <div className="st-danger-zone">
                <div>
                  <strong>Reset demo preferences</strong>
                  <p>
                    Restore the default settings shown in this prototype.
                    This does not delete your account or inspection records.
                  </p>
                </div>
                <button
                  type="button"
                  className="st-danger-button"
                  onClick={() => setShowResetConfirm(true)}
                >
                  <Trash2 size={15} />
                  Reset settings
                </button>
              </div>
            </section>
          )}

          {activeSection === "ai" && (
            <section>
              <SectionHeading
                title="AI inspection preferences"
                description="Configure frontend preferences for the safety detection workflow."
              />

              <div className="st-ai-info">
                <span>
                  <Database size={22} />
                </span>
                <div>
                  <strong>Construction safety detection</strong>
                  <p>
                    These preferences describe desired inspection behavior.
                    Actual detection and risk scoring are controlled by the
                    connected backend and model configuration.
                  </p>
                </div>
              </div>

              <div className="st-setting-block">
                <div className="st-setting-copy">
                  <strong>Confidence threshold</strong>
                  <p>
                    Preferred minimum detection confidence for displaying a
                    result in the interface.
                  </p>
                </div>

                <div className="st-slider-row">
                  <input
                    type="range"
                    min="10"
                    max="95"
                    step="5"
                    value={settings.confidenceThreshold}
                    onChange={(event) =>
                      updateSetting(
                        "confidenceThreshold",
                        Number(event.target.value)
                      )
                    }
                  />
                  <strong>{settings.confidenceThreshold}%</strong>
                </div>
                <div className="st-slider-labels">
                  <span>More detections</span>
                  <span>Higher confidence</span>
                </div>
              </div>

              <div className="st-ai-note">
                <ShieldAlert size={18} />
                <div>
                  <strong>Important model behavior</strong>
                  <p>
                    Changing this slider currently saves a UI preference only.
                    It does not modify YOLO inference confidence unless the
                    frontend and FastAPI backend are explicitly connected to
                    use this value. A higher threshold may reduce false
                    positives but can also hide genuine hazards.
                  </p>
                </div>
              </div>

              <div className="st-ai-links">
                <Link to="/dashboard/safety-check">
                  Open Safety Check <ChevronRight size={15} />
                </Link>
                <Link to="/dashboard/ai-agents">
                  View AI agents <ChevronRight size={15} />
                </Link>
                <Link to="/dashboard/site-risks">
                  Review site risks <ChevronRight size={15} />
                </Link>
              </div>
            </section>
          )}

          <div className="st-save-bar">
            <span>Changes are not saved until you select Save settings.</span>
            <button
              className="dh-btn dh-btn-primary"
              type="submit"
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save settings"}
            </button>
          </div>
        </form>
      </div>

      {showResetConfirm && (
        <ConfirmDialog
          title="Reset settings?"
          description="This restores the default demo preferences. Your account and inspection records are not deleted."
          confirmLabel="Reset settings"
          onCancel={() => setShowResetConfirm(false)}
          onConfirm={resetSettings}
        />
      )}

      {/* {showExportConfirm && (
        <ConfirmDialog
          title="Export settings?"
          description="Download a JSON file containing the current frontend settings."
          confirmLabel="Export JSON"
          onCancel={() => setShowExportConfirm(false)}
          onConfirm={exportSettings}
        />
      )} */}

      {/* <div className="st-export-row">
        <div>
          <Download size={17} />
          <span>
            <strong>Export preferences</strong>
            <small>Download your current settings as a JSON file.</small>
          </span>
        </div>
        <button
          type="button"
          className="dh-btn dh-btn-secondary"
          onClick={() => setShowExportConfirm(true)}
        >
          <Download size={15} />
          Export
        </button>
      </div> */}
    </div>
  );
}

function SectionHeading({ title, description }) {
  return (
    <div className="st-section-heading">
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="st-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}) {
  return (
    <div className="st-toggle-row">
      <span className="st-toggle-icon">
        <Icon size={18} />
      </span>
      <div className="st-toggle-copy">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        className={`st-switch ${checked ? "checked" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

function InfoPanel({ icon: Icon, title, children }) {
  return (
    <div className="st-info-panel">
      <Icon size={18} />
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
    </div>
  );
}

function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}) {
  return (
    <div
      className="st-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className="st-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="st-dialog-title"
      >
        <div className="st-dialog-icon">
          <Shield size={22} />
        </div>
        <h2 id="st-dialog-title">{title}</h2>
        <p>{description}</p>
        <div className="st-dialog-actions">
          <button
            type="button"
            className="dh-btn dh-btn-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="dh-btn dh-btn-primary"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ShieldAlertIcon() {
  return <ShieldAlert size={18} />;
}
