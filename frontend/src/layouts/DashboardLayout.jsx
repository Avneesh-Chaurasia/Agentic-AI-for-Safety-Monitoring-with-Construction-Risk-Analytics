import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bot,
  Building2,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  // Command,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  // Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Video,
  X,
  Bell,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import "../styles/dashboard.css";

const navigationGroups = [
  {
    label: "OVERVIEW",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard,
        end: true,
      },
      {
        label: "Projects & Sites",
        path: "/dashboard/projects",
        icon: Building2,
      },
    ],
  },
  {
    label: "SITE SAFETY",
    items: [
      {
        label: "Safety Check",
        path: "/dashboard/safety-check",
        icon: Camera,
      },
      {
        label: "Site Risks",
        path: "/dashboard/site-risks",
        icon: AlertTriangle,
        badge: "3",
      },
      {
        label: "Inspection History",
        path: "/dashboard/history",
        icon: ClipboardList,
      },
      // {
      //   label: "Incidents",
      //   path: "/dashboard/incidents",
      //   icon: Activity,
      // },
      {
        label: "Insurance",
        path: "/dashboard/insurance",
        icon: Activity,
      },
      {
        label: "Compliance",
        path: "/dashboard/compliance",
        icon: ClipboardCheck,
      },
      {
        label: "Site Watch",
        path: "/dashboard/site-watch",
        icon: Video,
      },
    ],
  },
  {
    label: "INTELLIGENCE",
    items: [
      {
        label: "AI Agents Studio",
        path: "/agent-studio",
        icon: Bot,
        accent: true,
      },
      {
        label: "AI Chat",
        path: "/dashboard/ai-chat",
        icon: MessageSquare,
      },
      // {
      //   label: "Risk Workspace",
      //   path: "/dashboard/risk-workspace",
      //   icon: ChartNoAxesCombined,
      // },
    ],
  },
];

export default function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [criticalNotifications, setCriticalNotifications] = useState([]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        !event.target.closest(".header-popover-container") &&
        !event.target.closest(".header-profile-container")
      ) {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const dismissNotification = (inspectionId) => {
    setCriticalNotifications((current) =>
      current.filter((item) => item.id !== inspectionId)
    );
    try {
      const dismissed = JSON.parse(
        localStorage.getItem("constructsafe_dismissed_notifications") || "[]"
      );
      if (!dismissed.map(String).includes(String(inspectionId))) {
        dismissed.push(String(inspectionId));
      }
      localStorage.setItem(
        "constructsafe_dismissed_notifications",
        JSON.stringify(dismissed)
      );
    } catch (error) {
      console.error("Unable to save dismissed notification:", error);
    }
  };

  const notificationInitialized = useRef(false);
  const isAIChatPage = location.pathname === "/dashboard/ai-chat";

  const displayName =
    user?.name || user?.fullName || user?.email || "Team Admin";

  const initials =
    displayName
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "CT";

  const closeMobileSidebar = () => setMobileSidebarOpen(false);

  const handleSignOut = () => {
    setProfileOpen(false);
    signOut();
    navigate("/signin", { replace: true });
  };
  
  // Monitor newly uploaded inspections for Critical risk.
  useEffect(() => {
    const API_BASE_URL = (
      import.meta.env.VITE_API_BASE_URL ||
      import.meta.env.VITE_AUTH_API_BASE_URL ||
      "http://127.0.0.1:8000"
    ).replace(/\/+$/, "");

    let isMounted = true;
    let isFetching = false;
    let knownInspectionIds = new Set();

    const getDismissedIds = () => {
      try {
        return JSON.parse(
          localStorage.getItem("constructsafe_dismissed_notifications") || "[]"
        );
      } catch {
        return [];
      }
    };

    const checkInspections = async () => {
      if (isFetching) return;

      const token =
        localStorage.getItem("constructsafe_access_token") ||
        sessionStorage.getItem("constructsafe_access_token");

      if (!token) return;

      isFetching = true;

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/inspections/`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          }
        );

        if (!response.ok) {
          throw new Error("Unable to check inspection notifications.");
        }

        const data = await response.json();

        const inspections = Array.isArray(data)
          ? data
          : data.inspections || [];

        if (!isMounted) return;

        // First request establishes a baseline.
        // Old inspections should not generate new notifications.
        if (!notificationInitialized.current) {
          knownInspectionIds = new Set(
            inspections.map((item) => String(item.id))
          );

          notificationInitialized.current = true;
          return;
        }

        const dismissedIds = getDismissedIds().map(String);

        const newCriticalInspections = inspections.filter((inspection) => {
          const id = String(inspection.id);

          return (
            !knownInspectionIds.has(id) &&
            String(inspection.risk_level || "")
              .trim()
              .toLowerCase() === "critical" &&
            !dismissedIds.includes(id)
          );
        });

        // Remember every newly seen inspection to avoid duplicate alerts.
        inspections.forEach((inspection) => {
          knownInspectionIds.add(String(inspection.id));
        });

        if (newCriticalInspections.length > 0) {
          const newNotifications = newCriticalInspections.map(
            (inspection) => ({
              id: String(inspection.id),
              inspectionLabel: `INS-${inspection.id}`,
              riskLabel: "CRITICAL RISK",
              projectName:
                inspection.project_name || "Construction site",
              createdAt: inspection.created_at || null,
            })
          );

          setCriticalNotifications((current) => {
            const existingIds = new Set(current.map((item) => item.id));

            return [
              ...newNotifications.filter(
                (item) => !existingIds.has(item.id)
              ),
              ...current,
            ];
          });
        }
      } catch (error) {
        console.error("Critical notification error:", error);
      } finally {
        isFetching = false;
      }
    };

    checkInspections();

    const interval = window.setInterval(checkInspections, 15000);

    return () => {
      isMounted = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div className="workspace-shell">
      <style>{`
        /* Sidebar spacing adjustments only; existing commented sections stay untouched. */
        .workspace-sidebar .workspace-navigation {
          display: flex;
          flex-direction: column;
          gap: 25px;
          padding-top: 12px;
          padding-bottom: 18px;
        }
        .workspace-sidebar .navigation-group {
          display: flex;
          flex-direction: column;
          gap: 9px;
          margin: 0;
        }
        .workspace-sidebar .navigation-group-label {
          margin: 0 0 5px;
        }
        .workspace-sidebar .workspace-nav-link {
          margin-top: 0;
          margin-bottom: 0;
        }
        .workspace-sidebar .sidebar-bottom {
          padding-top: 12px;
        }
        @media (max-height: 760px) {
          .workspace-sidebar .workspace-navigation { gap: 17px; }
          .workspace-sidebar .navigation-group { gap: 6px; }
        }
        /* Critical risk notifications */
        .notifications-popover {
          width: 340px;
          max-width: calc(100vw - 24px);
        }

        .notification-count {
          position: absolute;
          top: -6px;
          right: -7px;
          min-width: 17px;
          height: 17px;
          padding: 0 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 20px;
          background: #ef4444;
          color: white;
          font-size: 9px;
          font-weight: 800;
          border: 2px solid #111827;
        }

        .critical-notification-list {
          display: flex;
          flex-direction: column;
          gap: 7px;
          max-height: 300px;
          overflow-y: auto;
        }

        .critical-notification-item {
          position: relative;
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 10px;
          border: 1px solid rgba(239, 68, 68, 0.2);
          border-radius: 9px;
          background: rgba(239, 68, 68, 0.07);
        }

        .critical-notification-content {
          display: flex;
          align-items: center;
          gap: 10px;
          flex: 1;
          min-width: 0;
          padding: 0;
          border: 0;
          background: transparent;
          color: inherit;
          text-align: left;
          cursor: pointer;
        }

        .critical-notification-icon {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 8px;
          background: rgba(239, 68, 68, 0.15);
          color: #fb7185;
        }

        .critical-notification-details {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .critical-notification-details strong {
          color: #f1f5f9;
          font-size: 12px;
        }

        .critical-notification-label {
          color: #fb7185;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.5px;
        }

        .critical-notification-details small {
          color: #94a3b8;
          font-size: 10px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .critical-notification-dismiss {
          display: grid;
          place-items: center;
          width: 25px;
          height: 25px;
          flex-shrink: 0;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: #94a3b8;
          opacity: 0;
          cursor: pointer;
          transition: 0.2s ease;
        }

        .critical-notification-item:hover .critical-notification-dismiss {
          opacity: 1;
        }

        .critical-notification-dismiss:hover {
          background: rgba(239, 68, 68, 0.18);
          color: #fb7185;
        }

        .notification-view-all {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 5px;
          width: 100%;
          margin-top: 12px;
          padding: 10px;
          border: 1px solid rgba(249, 115, 22, 0.2);
          border-radius: 8px;
          background: rgba(249, 115, 22, 0.07);
          color: #fbad70;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }
      `}</style>
      {mobileSidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={closeMobileSidebar}
        />
      )}

      <aside
        className={[
          "workspace-sidebar",
          sidebarCollapsed ? "sidebar-collapsed" : "",
          mobileSidebarOpen ? "mobile-sidebar-open" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="workspace-brand"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => {
              setSidebarCollapsed((current) => !current);
              closeMobileSidebar();
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "13px",
              width: "100%",
              minWidth: 0,
              padding: 0,
              border: 0,
              background: "transparent",
              color: "inherit",
              textAlign: "left",
              cursor: "pointer",
            }}
          >
            <span
              className="workspace-brand-mark"
              style={{
                width: "48px",
                height: "48px",
                minWidth: "48px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "14px",
              }}
            >
              <ShieldCheck size={30} strokeWidth={2.3} />
            </span>

            {!sidebarCollapsed && (
              <span
                className="workspace-brand-copy"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "5px",
                }}
              >
                <strong
                  style={{
                    fontSize: "19px",
                    lineHeight: "1.25",
                    fontWeight: 800,
                    letterSpacing: "-0.5px",
                    whiteSpace: "nowrap",
                  }}
                >
                  ConstructSafe<span> AI</span>
                </strong>
                <small
                  style={{
                    fontSize: "9px",
                    lineHeight: "1.5",
                    letterSpacing: "1.6px",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                  }}
                >
                  SAFETY INTELLIGENCE
                </small>
              </span>
            )}
          </button>

          <button
            type="button"
            className="sidebar-icon-button mobile-close-button"
            onClick={closeMobileSidebar}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav
          className="workspace-navigation"
          aria-label="Workspace navigation"
          style={{ paddingTop: 35}}
        >
          {navigationGroups.map((group) => (
            <div className="navigation-group" key={group.label}>
              {!sidebarCollapsed && (
                <p className="navigation-group-label">{group.label}</p>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={closeMobileSidebar}
                    className={({ isActive }) =>
                      [
                        "workspace-nav-link",
                        isActive ? "nav-link-active" : "",
                        item.accent ? "nav-link-accent" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")
                    }
                  >
                    <Icon size={18} strokeWidth={1.8} />

                    {!sidebarCollapsed && (
                      <>
                        <span className="nav-link-label">
                          {item.label}
                        </span>

                        {item.badge && (
                          <span className="nav-link-badge">
                            {item.badge}
                          </span>
                        )}

                        {item.accent && (
                          <Sparkles
                            className="nav-link-sparkle"
                            size={14}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/dashboard/settings"
            title={sidebarCollapsed ? "Settings" : undefined}
            onClick={closeMobileSidebar}
            className={({ isActive }) =>
              `workspace-nav-link ${isActive ? "nav-link-active" : ""}`
            }
          >
            <Settings size={18} strokeWidth={1.8} />

            {!sidebarCollapsed && (
              <span className="nav-link-label">Settings</span>
            )}
          </NavLink>
        </div>
      </aside>
      <div
        className={`workspace-main ${
          sidebarCollapsed ? "workspace-main-expanded" : ""
        }`}
      >
        <header className="workspace-header">
          <div className="workspace-header-left">
            <button
              type="button"
              className="header-icon-button mobile-menu-button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>

            <div className="workspace-breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>Safety intelligence</strong>
            </div>
          </div>

          <div className="workspace-header-actions">
            <div className="header-popover-container">
              <button
                type="button"
                className={`header-icon-button ${
                  notificationsOpen ? "header-button-active" : ""
                }`}
                onClick={() => {
                  setNotificationsOpen((current) => !current);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell size={18} />
                {criticalNotifications.length > 0 && (
                  <>
                    <span className="notification-dot" />

                    <span className="notification-count">
                      {criticalNotifications.length > 99
                        ? "99+"
                        : criticalNotifications.length}
                    </span>
                  </>
                )}
              </button>

              {notificationsOpen && (
                <div className="header-popover notifications-popover">
                  <div className="popover-heading">
                    <strong>Critical Risk Alerts</strong>

                    <span className="popover-label">
                      {criticalNotifications.length} NEW
                    </span>
                  </div>

                  {criticalNotifications.length > 0 ? (
                    <div className="critical-notification-list">
                      {criticalNotifications.map((notification) => (
                        <div
                          key={notification.id}
                          className="critical-notification-item"
                        >
                          <button
                            type="button"
                            className="critical-notification-content"
                            onClick={() => {
                              setNotificationsOpen(false);

                              navigate(
                                `/dashboard/site-risks?search=${encodeURIComponent(
                                  notification.inspectionLabel
                                )}`
                              );
                            }}
                          >
                            <span className="critical-notification-icon">
                              <AlertTriangle size={17} />
                            </span>

                            <span className="critical-notification-details">
                              <strong>{notification.inspectionLabel}</strong>

                              <span className="critical-notification-label">
                                {notification.riskLabel}
                              </span>

                              <small>{notification.projectName}</small>
                            </span>
                          </button>

                          <button
                            type="button"
                            className="critical-notification-dismiss"
                            title="Dismiss notification"
                            aria-label={`Dismiss ${notification.inspectionLabel}`}
                            onClick={() => dismissNotification(notification.id)}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="notification-empty-icon">
                      <ShieldCheck size={22} />
                    </div>
                  )}

                  {criticalNotifications.length === 0 && (
                    <>
                      <p className="popover-empty-title">
                        No new critical risks
                      </p>

                      <p className="popover-empty-copy">
                        New critical inspection alerts will appear here automatically.
                      </p>
                    </>
                  )}

                  <button
                    type="button"
                    className="notification-view-all"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate("/dashboard/site-risks");
                    }}
                  >
                    View Site Risks
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>

            <div className="header-profile-container">
              <button
                type="button"
                className={`header-profile ${
                  profileOpen ? "header-button-active" : ""
                }`}
                onClick={() => {
                  setProfileOpen((current) => !current);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileOpen}
              >
                <span className="header-avatar">{initials}</span>

                <span className="header-profile-details">
                  <strong>{displayName}</strong>
                  <small>{user?.email || "Workspace member"}</small>
                </span>

                <ChevronDown size={15} />
              </button>

              {profileOpen && (
                <div className="header-popover profile-popover">
                  <div className="profile-popover-user">
                    <span className="header-avatar">{initials}</span>

                    <div>
                      <strong>{displayName}</strong>
                      <small>{user?.email || "Workspace member"}</small>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/dashboard/settings");
                    }}
                  >
                    <UserRound size={16} />
                    Profile &amp; account
                  </button>

                  <button type="button" onClick={handleSignOut}>
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="workspace-content">
          <Outlet />
        </main>

        {!isAIChatPage && (
          <footer className="workspace-footer">
            <span>
              <ShieldCheck size={14} /> ConstructSafe AI
            </span>
            <span>Construction Safety Intelligence</span>
          </footer>
        )}
      </div>
    </div>
  );
}
