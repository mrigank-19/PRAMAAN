import { useEffect, useRef, useState } from "react";
import { loadPassportArt } from "./passportArt";

function PaperworkMachine() {
  const surface = useRef<HTMLCanvasElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = surface.current;
    const image = poster.current;
    if (!canvas || !image) return;

    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let player: ReturnType<typeof import("./machine").createMachine> | undefined;
    let cancelled = false;
    const update = () => player?.pause(media.matches);
    const lost = () => {
      cancelled = true;
      player?.dispose();
      player = undefined;
      setReady(false);
    };
    canvas.addEventListener("webglcontextlost", lost);
    media.addEventListener("change", update);
    Promise.all([import("./machine"), image.decode(), loadPassportArt()])
      .then(([{ createMachine }, , [cover, spread]]) => {
        if (cancelled) return;
        player = createMachine(canvas, image, cover, spread);
        update();
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) lost();
      });
    return () => {
      cancelled = true;
      media.removeEventListener("change", update);
      canvas.removeEventListener("webglcontextlost", lost);
      player?.dispose();
    };
  }, []);

  return (
    <figure
      className="paper-scene"
      aria-label="Bank statements, GST filings and invoices enter the rollers and emerge as one business passport."
    >
      {/* Use the same finish on the static and animated versions, including
          the projected texture. Mask cool tones to preserve paper and orange. */}
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <filter id="paper-teal" colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
            <feColorMatrix
              in="SourceGraphic"
              values=".632 .55 -.17 0 0
                     -.011 .55 .46 0 0
                      .041 .55 .40 0 0
                      0 0 0 1 0"
              result="teal"
            />
            <feColorMatrix
              in="SourceGraphic"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -12 0 12 0 0"
              result="cool"
            />
            <feComposite in="teal" in2="cool" operator="in" />
            <feComposite in2="SourceGraphic" operator="over" />
          </filter>
        </defs>
      </svg>
      <div className="paper-art">
        <img ref={poster} src="/paperwork.webp" alt="" width="1487" height="604" />
        <canvas ref={surface} aria-hidden="true" data-ready={ready} />
      </div>
    </figure>
  );
}

export default function Hero() {
  return (
    <section className="paper-hero">
      <h1>
        Less paperwork. <span>More business.</span>
      </h1>
      <p>Turn business records into one reusable lender profile.</p>
      <a className="paper-demo" href="#how-it-works">
        Try the demo
      </a>
      <small className="sr-only">No documents needed</small>
      <PaperworkMachine />
    </section>
  );
}
