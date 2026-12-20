import { Routes, Route, Navigate } from "react-router-dom";

// Public pages
import LandingPage from "../pages/landing/LandingPage.jsx";
import { useAuth } from "../context/AuthContext.jsx";

// Authentication pages
import SignIn from "../pages/auth/SignIn.jsx";
import SignUp from "../pages/auth/SignUp.jsx";
import ForgotPassword from "../pages/auth/ForgotPassword.jsx";
import ResetPassword from "../pages/auth/ResetPassword.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import AuthLayout from "../layouts/AuthLayout.jsx";

// Dashboard layout and pages
import DashboardLayout from "../layouts/DashboardLayout.jsx";
import DashboardHome from "../pages/dashboard/DashboardHome.jsx";
import Projects from "../pages/dashboard/Projects.jsx";
import SafetyCheck from "../pages/dashboard/SafetyCheck.jsx";
import SiteRisks from "../pages/dashboard/SiteRisks.jsx";
import InspectionHistory from "../pages/dashboard/InspectionHistory.jsx";
// import Incidents from "../pages/dashboard/Incidents.jsx";
import Insurance from "../pages/dashboard/Insurance.jsx";
import Compliance from "../pages/dashboard/Compliance.jsx";
import SiteWatch from "../pages/dashboard/SiteWatch.jsx";
import AIAgents from "../pages/dashboard/AIAgents.jsx";
import AIChat from "../pages/dashboard/AIChat.jsx";
// import RiskWorkspace from "../pages/dashboard/RiskWorkspace.jsx";
import Settings from "../pages/dashboard/Settings.jsx";

// Agent Studio pages
import AgentStudioLayout from "../layouts/AgentStudioLayout.jsx";
import AgentStudioDashboard from "../pages/agent_studio/AgentStudioDashboard.jsx";
import NewAgentInspection from "../pages/agent_studio/NewAgentInspection.jsx";
// import WorkflowMonitor from "../pages/agent_studio/WorkflowMonitor.jsx";
import AgentExecutionReport from "../pages/agent_studio/AgentExecutionReport.jsx";
import AgentExecutionHistory from "../pages/agent_studio/AgentExecutionHistory.jsx";
import AgentChat from "../pages/agent_studio/AgentChat.jsx";
import AgentDetails from "../pages/agent_studio/AgentDetails.jsx";

// Shared pages
import NotFoundPage from "../pages/NotFoundPage.jsx";

function AuthRedirect() {
  const { user, loading } = useAuth();

  if (loading) return null;

  return user
    ? <Navigate to="/dashboard" replace />
    : <Navigate to="/signin" replace />;
}

function App() {
  return (
    <Routes>
      {/* Public landing page */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/home" element={<AuthRedirect />} />

      {/* Authentication */}
      <Route element={<AuthLayout />}>
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />
        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />
      </Route>

      {/* Dashboard and nested pages */}
      <Route path="/dashboard" element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardHome />} />
        <Route path="projects" element={<Projects />} />
        <Route path="safety-check" element={<SafetyCheck />} />
        <Route path="site-risks" element={<SiteRisks />} />
        <Route path="history" element={<InspectionHistory />} />
        {/* <Route path="incidents" element={<Incidents />} /> */}
        <Route path="insurance" element={<Insurance />} />
        <Route path="compliance" element={<Compliance />} />
        <Route path="site-watch" element={<SiteWatch />} />
        <Route path="ai-chat" element={<AIChat />} />
        {/* <Route
          path="risk-workspace"
          element={<RiskWorkspace />}
        /> */}
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Independent Agent Studio Workspace */}
      <Route
        path="/agent-studio"
        element={
          <ProtectedRoute>
            <AgentStudioLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AgentStudioDashboard />} />
        <Route path="new-inspection" element={<NewAgentInspection />} />
        {/* <Route path="workflow-monitor" element={<WorkflowMonitor />} /> */}
        <Route path="history" element={<AgentExecutionHistory />} />
        <Route path="history/:executionId" element={<AgentExecutionReport />} />
        <Route path="chat" element={<AgentChat />} />
        <Route path="agents/:agentId" element={<AgentDetails />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      {/* Backward compatibility */}
      <Route
        path="/workspace"
        element={<Navigate to="/dashboard" replace />}
      />
      {/* Old Agent Studio links */}
      <Route
        path="/dashboard/ai-agents-studio/*"
        element={<Navigate to="/agent-studio" replace />}
      />
      {/* 404 page */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
