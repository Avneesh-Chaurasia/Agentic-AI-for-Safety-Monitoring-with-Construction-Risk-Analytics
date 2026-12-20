
import { createBrowserRouter, Navigate } from "react-router-dom";

import LandingPage from "../pages/landing/LandingPage.jsx";

import SignIn from "../pages/auth/SignIn.jsx";
import SignUp from "../pages/auth/SignUp.jsx";
import ForgotPassword from "../pages/auth/ForgotPassword.jsx";
import ResetPassword from "../pages/auth/ResetPassword.jsx";

import DashboardLayout from "../layouts/DashboardLayout.jsx";
import DashboardHome from "../pages/dashboard/DashboardHome.jsx";
import Projects from "../pages/dashboard/Projects.jsx";
import SafetyCheck from "../pages/dashboard/SafetyCheck.jsx";
import SiteRisks from "../pages/dashboard/SiteRisks.jsx";
import InspectionHistory from "../pages/dashboard/InspectionHistory.jsx";
import Incidents from "../pages/dashboard/Incidents.jsx";
import Compliance from "../pages/dashboard/Compliance.jsx";
import SiteWatch from "../pages/dashboard/SiteWatch.jsx";
import AIAgents from "../pages/dashboard/AIAgents.jsx";
import AIChat from "../pages/dashboard/AIChat.jsx";
import RiskWorkspace from "../pages/dashboard/RiskWorkspace.jsx";
import Settings from "../pages/dashboard/Settings.jsx";

import NotFoundPage from "../pages/NotFoundPage.jsx";

const router = createBrowserRouter([
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/signin",
    element: <SignIn />,
  },
  {
    path: "/signup",
    element: <SignUp />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
  },
  {
    path: "/reset-password",
    element: <ResetPassword />,
  },
  {
    path: "/dashboard",
    element: <DashboardLayout />,
    children: [
      { index: true, element: <DashboardHome /> },
      { path: "projects", element: <Projects /> },
      { path: "safety-check", element: <SafetyCheck /> },
      { path: "site-risks", element: <SiteRisks /> },
      { path: "history", element: <InspectionHistory /> },
      { path: "incidents", element: <Incidents /> },
      { path: "compliance", element: <Compliance /> },
      { path: "site-watch", element: <SiteWatch /> },
      { path: "ai-agents", element: <AIAgents /> },
      { path: "ai-chat", element: <AIChat /> },
      { path: "risk-workspace", element: <RiskWorkspace /> },
      { path: "settings", element: <Settings /> },
    ],
  },
  {
    path: "/workspace",
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);

export default router;
