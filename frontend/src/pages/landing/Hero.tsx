import PaperFilter from "./PaperFilter";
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
      <PaperFilter />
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
