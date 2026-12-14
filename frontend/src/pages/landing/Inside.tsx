import { useEffect, useRef, useState } from "react";
import Passport, { records } from "./Passport";

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
};

export default function Inside() {
  const [active, setActive] = useState(0);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = stage.current!;
    const conveyor = document.querySelector<HTMLElement>(".paper-art")!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    // Measure the tray in the same coordinate space as the orthographic camera.
    // Move the bound cover first, then open the individual record planes.
    function update() {
      frame = 0;
      const box = target.getBoundingClientRect();
      const tray = conveyor.getBoundingClientRect();
      const centerY = box.top + box.height / 2;
      const distance = centerY - tray.bottom;
      const progress = media.matches
        ? 1
        : Math.min(window.scrollY, innerHeight - tray.bottom) /
          Math.max(1, Math.min(distance - innerHeight * 0.08, window.scrollY + centerY - innerHeight * 0.62));
      const travel = smooth((progress - 0.035) / 0.8);
      const spread = smooth((progress - 0.32) / 0.64);
      // A narrow layout puts the text between tray and book. Keep the book below it.
      const canTransfer = innerWidth > 740 && conveyor.querySelector("canvas")?.dataset.ready === "true";
      const fromTray = canTransfer && !media.matches ? 1 - travel : 0;
      const unit = tray.height / 604;
      const x = tray.left + tray.width / 2 + 554 * unit - box.left - box.width / 2;
      const y = tray.top + 348 * unit - centerY;
      const scale = (191 * unit) / (box.width * 0.7);
      target.style.setProperty("--travel-x", `${x * fromTray}px`);
      target.style.setProperty("--travel-y", `${y * fromTray}px`);
      target.style.setProperty("--size", String(1 + (scale - 1) * fromTray));
      target.style.setProperty("--spread", String(spread));
      target.style.setProperty("--arrive", String(1 - fromTray));
      const lifted = canTransfer && progress > 0.035 && !media.matches;
      target.style.setProperty("--visible", lifted || !canTransfer || media.matches ? "1" : "0");
      if (conveyor.hasAttribute("data-lifted") !== lifted) {
        conveyor.toggleAttribute("data-lifted", lifted);
        conveyor.dispatchEvent(new Event("passport-transfer"));
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(target);
    resize.observe(conveyor);
    const ready = new MutationObserver(schedule);
    ready.observe(conveyor, { subtree: true, attributes: true, attributeFilter: ["data-ready"] });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      ready.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section className="story-inside" id="how-it-works" aria-labelledby="inside-title">
      <div className="story-frame">
        <div className="story-copy">
          <p className="inside-label">
            <img src="/pramaan-mark.png" alt="" />
            Inside PRAMAAN
          </p>
          <h2 id="inside-title">
            What’s in your <em>passport?</em>
          </h2>
          <p className="story-intro">Explore a sample profile from Sunrise Textiles.</p>
          <div className="record-list">
            {records.map(({ title, description }, i) => (
              <div key={title}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={active === i}
                    aria-controls={`record-${i}`}
                    onClick={() => setActive(active === i ? -1 : i)}
                    data-testid={`record-toggle-${i}`}
                  >
                    <span>0{i + 1}</span>
                    {title}
                    <span aria-hidden="true">{active === i ? "−" : "+"}</span>
                  </button>
                </h3>
                <p id={`record-${i}`} hidden={active !== i}>
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div ref={stage} className="unfold-stage">
          <Passport active={active} />
        </div>
      </div>
    </section>
  );
}
