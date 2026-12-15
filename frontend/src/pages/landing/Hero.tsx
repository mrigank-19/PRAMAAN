import { useEffect, useRef, useState } from "react";
import { loadPassportArt } from "./passportArt";
import { PauseIcon, PlayIcon } from "@radix-ui/react-icons";

function PaperworkMachine() {
  const surface = useRef<HTMLCanvasElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const player = useRef<ReturnType<typeof import("./machine").createMachine>>();

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(media.matches);
    const canvas = surface.current;
    const lost = () => {
      setFailed(true);
      setReady(false);
      player.current?.dispose();
      player.current = undefined;
    };
    canvas?.addEventListener("webglcontextlost", lost);
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
      canvas?.removeEventListener("webglcontextlost", lost);
      player.current?.dispose();
      player.current = undefined;
    };
  }, []);

  useEffect(() => {
    const canvas = surface.current;
    const image = poster.current;
    if (!canvas || !image || failed) return;
    if (player.current) {
      player.current.pause(paused);
      return;
    }

    let cancelled = false;
    Promise.all([import("./machine"), image.decode(), loadPassportArt()])
      .then(([{ createMachine }, , [cover, spread]]) => {
        if (cancelled) return;
        player.current = createMachine(canvas, image, cover, spread);
        player.current.pause(paused);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [paused, failed]);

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
      {!failed && (
        <button
          type="button"
          className="paper-control"
          aria-label={paused ? "Play animation" : "Pause animation"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
      )}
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
