
export const publicRoutes = [
  { path: "/", name: "Landing" },
  { path: "/signin", name: "Sign In" },
  { path: "/signup", name: "Sign Up" },
  { path: "/forgot-password", name: "Forgot Password" },
  { path: "/reset-password", name: "Reset Password" },
];

export const dashboardRoutes = [
  { path: "/dashboard", name: "Dashboard" },
  { path: "/dashboard/projects", name: "Projects & Sites" },
  { path: "/dashboard/safety-check", name: "Safety Check" },
  { path: "/dashboard/site-risks", name: "Site Risks" },
  { path: "/dashboard/history", name: "Inspection History" },
  { path: "/dashboard/incidents", name: "Incidents" },
  { path: "/dashboard/compliance", name: "Compliance" },
  { path: "/dashboard/site-watch", name: "Site Watch" },
  { path: "/dashboard/ai-agents", name: "AI Agents" },
  { path: "/dashboard/ai-chat", name: "AI Chat" },
  { path: "/dashboard/risk-workspace", name: "Risk Workspace" },
  { path: "/dashboard/settings", name: "Settings" },
];

export const legacyRoutes = [
  { path: "/workspace", redirectTo: "/dashboard" },
];
