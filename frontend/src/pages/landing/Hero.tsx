import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, PauseIcon, PlayIcon } from "@radix-ui/react-icons";
import "@fontsource-variable/dm-sans";
import "./paperwork.css";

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
    if (paused) return;
    let cancelled = false;
    Promise.all([import("./machine"), image.decode()])
      .then(([{ createMachine }]) => {
        if (cancelled) return;
        player.current = createMachine(canvas, image);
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
      <img ref={poster} src="/paperwork.webp" alt="" width="1487" height="604" />
      <canvas ref={surface} aria-hidden="true" data-ready={ready} />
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

export default function Hero({ onSandbox }: { onSandbox: () => void }) {
  return (
    <section className="paper-hero">
      <h1>
        Less paperwork. <span>More business.</span>
      </h1>
      <p>Turn bank statements, GST filings and invoices into one reusable lender profile.</p>
      <button type="button" className="paper-demo" onClick={onSandbox}>
        Try the demo <ArrowRightIcon aria-hidden />
      </button>
      <small>No documents needed</small>
      <PaperworkMachine />
    </section>
  );
}
