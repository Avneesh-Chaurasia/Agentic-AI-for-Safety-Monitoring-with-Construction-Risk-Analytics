import LandingNavbar from "./components/LandingNavbar";
import LandingFooter from "./components/LandingFooter";
import Hero from "./sections/Hero";
import Platform from "./sections/Platform";
import HowItWorks from "./sections/HowItWorks";
import AnalyticsPreview from "./sections/AnalyticsPreview";
import CallToAction from "./sections/CallToAction";
import "../../styles/landing.css";

export default function LandingPage() {
  return (
    <div className="landing-page">
      <LandingNavbar />
      <main>
        <Hero />
        <Platform />
        <HowItWorks />
        <AnalyticsPreview />
        <CallToAction />
      </main>
      <LandingFooter />
    </div>
  );
}
