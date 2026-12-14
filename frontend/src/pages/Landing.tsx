import { useCallback, useEffect, useState } from "react";
import Navbar from "./landing/Navbar";
import StartProfile from "./landing/StartProfile";
import Hero from "./landing/Hero";
import Perspectives from "./landing/Perspectives";
import FeatureGrid from "./landing/FeatureGrid";
import Workflow from "./landing/Workflow";
import Protection from "./landing/Protection";
import Closing from "./landing/Closing";
import Sandbox from "./landing/Sandbox";
import { ToastProvider } from "./landing/shared";

/** Public landing page (new PRAMAAN design). */
export default function Landing() {
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const openSandbox = useCallback(() => setSandboxOpen(true), []);
  const closeSandbox = useCallback(() => setSandboxOpen(false), []);

  // The rest of the app still uses a dark page background; use the light one only while this page is shown.
  useEffect(() => {
    const prevBg = document.body.style.background;
    const prevTitle = document.title;
    const prevScroll = document.documentElement.style.scrollBehavior;
    document.body.style.background = "#F6F6F3";
    document.documentElement.style.scrollBehavior = "smooth";
    document.title = "PRAMAAN — Verifiable Credit Passport for MSMEs";
    return () => {
      document.body.style.background = prevBg;
      document.title = prevTitle;
      document.documentElement.style.scrollBehavior = prevScroll;
    };
  }, []);

  const scrollToHow = useCallback(() => {
    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <ToastProvider>
      <div className="pm-root min-h-screen overflow-x-hidden" data-testid="landing">
        <Navbar />
        <main>
          <Hero onSandbox={openSandbox} />
          <StartProfile />
          <Perspectives onLearnMore={scrollToHow} />
          <FeatureGrid />
          <Workflow />
          <Protection />
          <Closing onSandbox={openSandbox} />
        </main>
        <Sandbox open={sandboxOpen} onClose={closeSandbox} />
      </div>
    </ToastProvider>
  );
}
