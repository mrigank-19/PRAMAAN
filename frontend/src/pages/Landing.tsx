import { useEffect, useState } from "react";
import Navbar from "./landing/Navbar";
import Hero from "./landing/Hero";
import Inside from "./landing/Inside";
import LenderPreview from "./landing/LenderPreview";
import Closing from "./landing/Closing";
import Sandbox from "./landing/Sandbox";
import Ribbon from "./landing/Ribbon";
import { ToastProvider } from "./landing/shared";
import "@fontsource-variable/manrope";
import "@fontsource-variable/dm-sans";
import "./landing/paperwork.css";
import "./landing/passport.css";
import "./landing/story.css";

export default function Landing() {
  const [sandboxOpen, setSandboxOpen] = useState(false);

  useEffect(() => {
    const prevBg = document.body.style.background;
    const prevTitle = document.title;
    const root = document.documentElement;
    const prevScroll = root.style.scrollBehavior;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      root.style.scrollBehavior = media.matches ? "auto" : "smooth";
    };
    media.addEventListener("change", update);
    update();
    document.body.style.background = "#e4f2ee";
    document.title = "PRAMAAN — Business passport for MSMEs";
    if (window.location.hash && !window.scrollY)
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    return () => {
      media.removeEventListener("change", update);
      document.body.style.background = prevBg;
      document.title = prevTitle;
      root.style.scrollBehavior = prevScroll;
    };
  }, []);

  return (
    <div className="pm-root paper-landing min-h-screen overflow-x-clip" data-testid="landing">
      <ToastProvider>
        <Navbar />
        <main className="landing-story">
          <Ribbon />
          <Hero />
          <Inside />
          <LenderPreview />
          <Closing onSandbox={() => setSandboxOpen(true)} />
        </main>
        <Sandbox open={sandboxOpen} onClose={() => setSandboxOpen(false)} />
      </ToastProvider>
    </div>
  );
}
