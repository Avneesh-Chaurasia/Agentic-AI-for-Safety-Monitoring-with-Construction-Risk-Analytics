import { Outlet } from "react-router-dom";
import LandingNavbar from "../pages/landing/components/LandingNavbar.jsx";
import LandingFooter from "../pages/landing/components/LandingFooter.jsx";
import "../styles/landing.css";

export default function LandingLayout() {
  return (
    <div className="landing-layout">
      <LandingNavbar />

      <main>
        <Outlet />
      </main>

      <LandingFooter />
    </div>
  );
}
