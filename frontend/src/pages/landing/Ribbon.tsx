import { useLayoutEffect, useRef } from "react";
import type { Layout } from "./passportModel";
import { loadPassportArt } from "./passportArt";

// Measure only on layout changes, keeping DOM reads out of scroll frames.
export default function Ribbon() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const story = canvas.parentElement!;
    const get = (selector: string) => story.querySelector<HTMLElement>(selector)!;
    const tray = get(".paper-art"),
      reader = get(".unfold-stage"),
      board = get(".board"),
      end = get(".bound-stage");
    const name = get(".cover-name");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    function fallback() {
      cleanup?.();
      cleanup = undefined;
      story.removeAttribute("data-scene");
    }
    async function init() {
      const [{ createScene }, { gsap }, { ScrollTrigger }, [cover, spread]] = await Promise.all([
        import("./passportModel"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
        loadPassportArt(),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const scene = createScene(canvas, cover, spread);
      const pose = { progress: 0 };
      const hover = matchMedia("(hover:hover) and (pointer:fine)");
      const effects = { x: 0, y: 0, stamp: 1 };
      let animation: gsap.core.Tween | undefined;
      let scheduled = 0;
      let fits = false;
      function paint() {
        scene.draw(reduced.matches || fits ? 1 : pose.progress, effects);
      }
      function tilt(x: number, y: number) {
        gsap.to(effects, { x, y, duration: 0.4, ease: "power2.out", overwrite: "auto", onUpdate: paint });
      }
      function follow(event: PointerEvent) {
        if (!hover.matches || event.pointerType === "touch" || reduced.matches || (!fits && pose.progress < 0.94))
          return;
        const bounds = reader.getBoundingClientRect();
        tilt(
          (2 * (event.clientX - bounds.left)) / bounds.width - 1,
          (2 * (event.clientY - bounds.top)) / bounds.height - 1,
        );
      }
      function center() {
        if (!reduced.matches && (effects.x || effects.y)) tilt(0, 0);
      }
      function stamp() {
        updateName();
        if (!reduced.matches)
          gsap.fromTo(
            effects,
            { stamp: 0 },
            { stamp: 1, overwrite: "auto", duration: 0.53, ease: "sine.inOut", onUpdate: paint },
          );
      }
      function updateName() {
        scene.setName(name.textContent || "Meera Foods");
        paint();
      }
      function measure() {
        scheduled = 0;
        const parent = story.getBoundingClientRect();
        fits = document.documentElement.scrollHeight <= innerHeight;
        const top = tray.getBoundingClientRect().top;
        function bounds(el: HTMLElement) {
          const rect = el.getBoundingClientRect();
          return { x: rect.left - parent.left, y: rect.top - top, w: rect.width, h: rect.height };
        }
        const layout: Layout = {
          width: parent.width,
          height: end.getBoundingClientRect().bottom - top + end.clientWidth * 0.18,
          tray: bounds(tray),
          reader: bounds(reader),
          board: bounds(board),
          end: bounds(end),
          mobile: innerWidth <= 740,
        };
        canvas.style.top = `${top - parent.top}px`;
        canvas.style.height = `${layout.height}px`;
        scene.setLayout(layout);
        animation?.scrollTrigger?.refresh();
        paint();
      }
      function schedule() {
        if (!scheduled) scheduled = requestAnimationFrame(measure);
      }
      function setMotion() {
        animation?.scrollTrigger?.kill();
        animation?.kill();
        animation = undefined;
        gsap.killTweensOf(effects);
        Object.assign(effects, { x: 0, y: 0, stamp: 1 });
        pose.progress = 0;
        if (!reduced.matches) {
          animation = gsap.to(pose, {
            progress: 1,
            ease: "none",
            onUpdate: paint,
            scrollTrigger: {
              trigger: reader,
              start: "clamp(top 64%)",
              end: () => {
                const offset =
                  reader.getBoundingClientRect().top - get("#how-it-works").getBoundingClientRect().top;
                // Following a demo link should leave the book fully open, even
                // with the introduction stacked above it on a phone.
                const anchor = Math.min(offset, innerHeight * 0.43);
                return "clamp(top " + Math.max(anchor, innerHeight * 0.42 - reader.offsetHeight / 2) + "px)";
              },
              scrub: 0.56,
            },
          });
          animation.progress(animation.scrollTrigger!.progress);
        }
        paint();
      }
      const resize = new ResizeObserver(schedule);
      const changes = new MutationObserver(stamp);
      reader.addEventListener("pointermove", follow);
      reader.addEventListener("pointerleave", center);
      cleanup = () => {
        cancelAnimationFrame(scheduled);
        changes.disconnect();
        resize.disconnect();
        reduced.removeEventListener("change", setMotion);
        animation?.scrollTrigger?.kill();
        animation?.kill();
        gsap.killTweensOf(effects);
        reader.removeEventListener("pointermove", follow);
        reader.removeEventListener("pointerleave", center);
        scene.dispose();
      };
      measure();
      updateName();
      setMotion();
      story.setAttribute("data-scene", "");
      [story, tray, reader, board, end].forEach((el) => resize.observe(el));
      reduced.addEventListener("change", setMotion);
      changes.observe(name, { childList: true, characterData: true, subtree: true });
      document.fonts.ready.then(() => {
        if (!cancelled && cleanup) updateName();
      });
    }
    canvas.addEventListener("webglcontextlost", fallback);
    init().catch(() => {
      if (!cancelled) fallback();
    });
    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", fallback);
      fallback();
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="story-thread" />;
}
