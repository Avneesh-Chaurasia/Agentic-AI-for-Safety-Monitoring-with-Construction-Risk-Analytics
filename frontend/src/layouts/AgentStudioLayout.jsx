import { useState, useEffect, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  LayoutDashboard,
  Camera,
  Activity,
  History,
  MessageSquare,
  ShieldCheck,
  ChevronRight,
  Menu,
  X,
  Sparkles,
  Settings,
  UserRound,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [
  {
    label: "WORKSPACE",
    items: [
      {
        label: "Overview",
        path: "/agent-studio",
        icon: LayoutDashboard,
        end: true,
      },
      {
        label: "New Inspection",
        path: "/agent-studio/new-inspection",
        icon: Camera,
      },
      // {
      //   label: "Workflow Monitor",
      //   path: "/agent-studio/workflow-monitor",
      //   icon: Activity,
      // },
      {
        label: "Execution History",
        path: "/agent-studio/history",
        icon: History,
      },
      {
        label: "Agent Chat",
        path: "/agent-studio/chat",
        icon: MessageSquare,
      },
    ],
  },
];

export default function AgentStudioLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const profileRef = useRef(null);
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const displayName =
    user?.name ||
    user?.fullName ||
    user?.email ||
    "Workspace Member";

  const displayEmail = user?.email || "Workspace member";

  const initials =
    displayName
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "CS";

  const openSettings = () => {
    setProfileOpen(false);
    setMobileOpen(false);
    navigate("/dashboard/settings");
  };

  const handleSignOut = async () => {
    setProfileOpen(false);

    try {
      await signOut();
    } finally {
      navigate("/signin", { replace: true });
    }
  };

  return (
    <div className="agent-studio-shell">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .agent-studio-shell {
          width: 100%;
          height: 100vh;
          min-height: 100vh;
          display: flex;
          overflow: hidden;
          background: #0b1020;
          color: #e8edf7;
          font-family: inherit;
        }

        /* SIDEBAR */

        .agent-studio-sidebar {
          width: 258px;
          min-width: 258px;
          height: 100vh;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          padding: 22px 16px 18px;
          background: #10182a;
          border-right: 1px solid #253047;
          overflow-y: auto;
          overflow-x: hidden;
          z-index: 50;
        }

        .agent-studio-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 4px 8px 28px;
          flex-shrink: 0;
        }

        .agent-studio-brand-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 12px;
          color: #a5b4fc;
          background: #27345a;
        }

        .agent-studio-brand strong {
          display: block;
          font-size: 16px;
          font-weight: 800;
          color: #f1f5f9;
          white-space: nowrap;
        }

        .agent-studio-brand small {
          display: block;
          margin-top: 4px;
          color: #8290aa;
          font-size: 9px;
          letter-spacing: 1.4px;
        }

        .agent-studio-nav {
          flex: 1;
          min-height: 0;
        }

        .agent-studio-nav-group {
          margin-bottom: 28px;
        }

        .agent-studio-nav-heading {
          margin: 0 0 12px 10px;
          color: #71809b;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .agent-studio-nav-link {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          margin: 4px 0;
          color: #aab6ca;
          text-decoration: none;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 500;
          transition: background 0.2s, color 0.2s;
        }

        .agent-studio-nav-link:hover {
          color: white;
          background: #1b2942;
        }

        .agent-studio-nav-link.active {
          color: #c7d2fe;
          background: #27345a;
          box-shadow: inset 3px 0 #818cf8;
        }

        /* SIDEBAR BOTTOM */

        .agent-studio-sidebar-bottom {
          margin-top: auto;
          padding-top: 18px;
          flex-shrink: 0;
        }

        .agent-studio-back,
        .agent-studio-settings-link {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px 12px;
          margin-bottom: 9px;
          color: #b9c5d9;
          background: #182238;
          border: 1px solid #293750;
          border-radius: 9px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 600;
          text-align: left;
          transition: background 0.2s, color 0.2s;
        }

        .agent-studio-back:hover,
        .agent-studio-settings-link:hover {
          color: white;
          background: #24314b;
        }

        .agent-studio-settings-link {
          margin-bottom: 16px;
        }

        .agent-studio-sidebar-footer {
          padding: 15px 10px 0;
          border-top: 1px solid #253047;
          color: #8190a9;
          font-size: 11px;
          line-height: 1.6;
        }

        .agent-studio-footer-title {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-bottom: 5px;
          color: #c7d2fe;
          font-weight: 600;
        }

        /* MAIN AREA */

        .agent-studio-main {
          flex: 1;
          min-width: 0;
          height: 100vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .agent-studio-header {
          height: 70px;
          min-height: 70px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 0 30px;
          background: #10182a;
          border-bottom: 1px solid #253047;
          flex-shrink: 0;
          z-index: 10;
        }

        .agent-studio-header-left {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #8795ad;
          font-size: 12px;
        }

        .agent-studio-header-left strong {
          color: #e8edf7;
          font-weight: 600;
        }

        /* ACCOUNT BUTTON */

        .agent-studio-account-wrap {
          position: relative;
        }

        .agent-studio-account-button {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 5px 8px;
          border: 1px solid transparent;
          border-radius: 10px;
          background: transparent;
          color: #cbd5e1;
          cursor: pointer;
          transition: background .2s, border-color .2s;
        }

        .agent-studio-account-button:hover,
        .agent-studio-account-button.open {
          background: #1b2942;
          border-color: #34445f;
        }

        .agent-studio-user-name {
          max-width: 220px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 12px;
        }

        .agent-studio-avatar {
          width: 35px;
          height: 35px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 50%;
          background: #29375a;
          color: #c7d2fe;
          font-size: 12px;
          font-weight: 700;
        }

        .agent-studio-account-chevron {
          color: #8290a9;
          transition: transform .2s;
        }

        .agent-studio-account-button.open
        .agent-studio-account-chevron {
          transform: rotate(180deg);
        }

        /* ACCOUNT DROPDOWN */

        .agent-studio-account-dropdown {
          position: absolute;
          top: calc(100% + 12px);
          right: 0;
          width: 255px;
          padding: 9px;
          border: 1px solid #30415a;
          border-radius: 12px;
          background: #172337;
          box-shadow: 0 14px 40px rgba(0,0,0,.35);
          z-index: 100;
        }

        .agent-studio-account-info {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 11px 9px 14px;
          border-bottom: 1px solid #2b3a50;
          margin-bottom: 7px;
        }

        .agent-studio-account-info .agent-studio-avatar {
          width: 39px;
          height: 39px;
        }

        .agent-studio-account-text {
          min-width: 0;
        }

        .agent-studio-account-text strong {
          display: block;
          overflow: hidden;
          color: #edf3fb;
          font-size: 12px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .agent-studio-account-text span {
          display: block;
          margin-top: 4px;
          overflow: hidden;
          color: #8d9db3;
          font-size: 10px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .agent-studio-dropdown-action {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 11px 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #c2cede;
          font-size: 12px;
          text-align: left;
          cursor: pointer;
          transition: background .2s, color .2s;
        }

        .agent-studio-dropdown-action:hover {
          background: #26364e;
          color: white;
        }

        .agent-studio-dropdown-action.logout {
          color: #f19b9b;
        }

        .agent-studio-dropdown-action.logout:hover {
          background: #40252e;
          color: #ffaaaa;
        }

        /* CONTENT */

        .agent-studio-content {
          flex: 1;
          min-width: 0;
          min-height: 0;
          padding: 28px;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: #35425c #0b1020;
        }

        .agent-studio-content::-webkit-scrollbar {
          width: 7px;
        }

        .agent-studio-content::-webkit-scrollbar-track {
          background: #0b1020;
        }

        .agent-studio-content::-webkit-scrollbar-thumb {
          background: #35425c;
          border-radius: 10px;
        }

        /* MOBILE */

        .agent-studio-mobile-menu {
          display: none;
          border: 0;
          background: transparent;
          color: #e8edf7;
          cursor: pointer;
          padding: 5px;
        }

        .agent-studio-mobile-backdrop {
          display: none;
        }

        @media (max-width: 800px) {
          .agent-studio-sidebar {
            position: fixed;
            inset: 0 auto 0 0;
            width: 270px;
            min-width: 270px;
            height: 100dvh;
            transform: translateX(-100%);
            transition: transform 0.25s ease;
            box-shadow: 10px 0 35px rgba(0,0,0,0.25);
          }

          .agent-studio-sidebar.mobile-open {
            transform: translateX(0);
          }

          .agent-studio-mobile-backdrop {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 40;
            border: 0;
            background: rgba(0,0,0,0.65);
          }

          .agent-studio-mobile-menu {
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }

          .agent-studio-header {
            height: 64px;
            min-height: 64px;
            padding: 0 16px;
          }

          .agent-studio-content {
            padding: 20px 16px;
          }
        }

        @media (max-width: 480px) {
          .agent-studio-header-left {
            gap: 7px;
            font-size: 11px;
          }

          .agent-studio-user-name,
          .agent-studio-account-chevron {
            display: none;
          }

          .agent-studio-account-dropdown {
            right: -5px;
          }
        }
        /* ========================================
          PRINT FIX — AGENT STUDIO REPORT
        ======================================== */
        @media print {
          html,
          body,
          #root {
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
          }
          .agent-studio-shell {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
          }
          .agent-studio-sidebar,
          .agent-studio-header,
          .agent-studio-mobile-backdrop {
            display: none !important;
          }
          .agent-studio-main {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
          }
          .agent-studio-content {
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            overscroll-behavior: auto !important;
          }
          .report-shell,
          .report-page,
          .report-content {
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
          }
        }
      `}</style>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          className="agent-studio-mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Fixed sidebar */}
      <aside
        className={`agent-studio-sidebar ${
          mobileOpen ? "mobile-open" : ""
        }`}
      >
        <div className="agent-studio-brand">
          <div className="agent-studio-brand-icon">
            <ShieldCheck size={23} />
          </div>

          <div>
            <strong>ConstructSafe AI</strong>
            <small>AGENTS STUDIO</small>
          </div>

          <button
            type="button"
            className="agent-studio-mobile-menu"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav
          className="agent-studio-nav"
          aria-label="Agent Studio navigation"
        >
          {navigation.map((group) => (
            <div className="agent-studio-nav-group" key={group.label}>
              <p className="agent-studio-nav-heading">
                {group.label}
              </p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `agent-studio-nav-link ${
                        isActive ? "active" : ""
                      }`
                    }
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar bottom actions */}
        <div className="agent-studio-sidebar-bottom">
          <button
            type="button"
            className="agent-studio-back"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={16} />
            Back to Admin Dashboard
          </button>

          <button
            type="button"
            className="agent-studio-back"
            onClick={() => navigate("/agent-studio/settings")}
          >
            <Settings size={16} />
            Settings
          </button>

          <div className="agent-studio-sidebar-footer">
            <div className="agent-studio-footer-title">
              <Sparkles size={15} />
              Intelligent safety workflows
            </div>

            <div>Manage and monitor your AI agents.</div>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="agent-studio-main">
        <header className="agent-studio-header">
          <div className="agent-studio-header-left">
            <button
              type="button"
              className="agent-studio-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>

            <span>ConstructSafe AI</span>
            <ChevronRight size={14} />
            <strong>Agent Studio</strong>
          </div>

          {/* Account details and dropdown */}
          <div 
            className="agent-studio-account-wrap" 
            ref={profileRef}
          >
            <button
              type="button"
              className={`agent-studio-account-button ${
                profileOpen ? "open" : ""
              }`}
              onClick={() => setProfileOpen((previous) => !previous)}
              aria-expanded={profileOpen}
              aria-label="Open account menu"
            >
              <span className="agent-studio-user-name">
                {displayName}
              </span>

              <span className="agent-studio-avatar">
                {initials}
              </span>

              <ChevronDown
                className="agent-studio-account-chevron"
                size={15}
              />
            </button>

            {profileOpen && (
              <div className="agent-studio-account-dropdown">
                <div className="agent-studio-account-info">
                  <span className="agent-studio-avatar">
                    {initials}
                  </span>

                  <div className="agent-studio-account-text">
                    <strong>{displayName}</strong>
                    <span>{displayEmail}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="agent-studio-dropdown-action"
                  onClick={openSettings}
                >
                  <UserRound size={16} />
                  Profile &amp; account
                </button>

                <button
                  type="button"
                  className="agent-studio-dropdown-action logout"
                  onClick={handleSignOut}
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="agent-studio-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
