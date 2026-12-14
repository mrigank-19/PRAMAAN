import { useEffect, useId, useRef } from "react";

// Route the bookmark through the margins, behind the clipboard and both covers.
// Only changes to the layout need a new path (including a change to shared rows).
export default function Ribbon() {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();

  useEffect(() => {
    const svg = ref.current!;
    const board = document.querySelector<HTMLElement>(".board")!;
    const source = document.querySelector<HTMLElement>(".unfold-stage")!;
    const end = document.querySelector<HTMLElement>(".bound-stage")!;
    const section = svg.parentElement!;

    function place() {
      if (!svg.clientWidth) return;
      const { top, bottom } = section.getBoundingClientRect();
      const start = source.getBoundingClientRect();
      const finish = end.getBoundingClientRect();
      const clip = board.getBoundingClientRect();
      const w = start.width;
      const x = start.left + w * 0.34;
      const y = start.bottom - top - w * 0.165;
      const left = clip.left * 0.53;
      const target = finish.left + finish.width * 0.55;
      const padding = bottom - clip.bottom;
      const join = clip.left + clip.width * 0.61;
      // Two tapered folds meet underneath the opaque report.
      const paths = svg.querySelectorAll("path");
      if (innerWidth <= 740) {
        // The report sits above the controls on a phone. Keep the ribbon within
        // the side gutters so it never crosses a switch or the name field.
        const right = innerWidth - left;
        const mid = clip.top - top + 95;
        const exit = clip.bottom - top - 45;
        const tail = finish.top - top;
        paths[0].setAttribute(
          "d",
          `
          M ${x} ${y} C ${x - 8} 56 ${left + 6} -48 ${left + 6} 92
          V ${mid - 74} Q ${left + 6} ${mid - 18} ${clip.left + 75} ${mid - 18}
          V ${mid} Q ${left - 5} ${mid} ${left - 5} ${mid - 74}
          V 92 C ${left - 5} -64 ${x - 40} 54 ${x - 22} ${y} Z`,
        );
        paths[1].setAttribute(
          "d",
          `
          M ${clip.right - 45} ${exit - 22} Q ${right + 5} ${exit - 20} ${right + 5} ${exit + 46}
          V ${tail - 65} Q ${right + 5} ${tail + 53} ${target} ${tail + 124}
          L ${target - 16} ${tail + 95} Q ${right - 5} ${tail + 46} ${right - 5} ${tail - 65}
          V ${exit + 46} Q ${right - 5} ${exit} ${clip.right - 45} ${exit} Z`,
        );
        return;
      }

      paths[0].setAttribute(
        "d",
        `
        M ${x} ${y}
        C ${x - w * 0.12} ${y + w * 0.31}, ${x - w * 0.24} -70, ${x - w * 0.36} 0
        C ${x - w * 0.63} 135, ${left} -100, ${left} ${(clip.top - top) * 0.52}
        Q ${left} ${clip.top - top} ${clip.left + 115} ${clip.top - top + 110}
        L ${clip.left + 115} ${clip.top - top + 148}
        Q ${left - 17} ${clip.top - top} ${left - 17} ${(clip.top - top) * 0.52}
        C ${left - 17} -125, ${x - w * 0.63} 108, ${x - w * 0.41} 0
        C ${x - w * 0.23} -104, ${x - w * 0.16} ${y + w * 0.26}, ${x - w * 0.071} ${y} Z`,
      );
      paths[1].setAttribute(
        "d",
        `
        M ${join} ${clip.bottom - top - 64}
        C ${join - 54} ${bottom - top + padding * 0.25}, ${target - 48} ${bottom - top - padding * 0.65}, ${target} ${finish.top - top + 180}
        L ${target + 40} ${finish.top - top + 180}
        C ${target - 18} ${bottom - top - padding * 0.8}, ${join - 24} ${bottom - top + padding * 0.1}, ${join + 38} ${clip.bottom - top - 64} Z`,
      );
    }

    const resize = new ResizeObserver(place);
    [source, board, end, section].forEach((el) => resize.observe(el));
    window.addEventListener("resize", place);
    place();
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  return (
    <svg ref={ref} className="story-thread" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          {["#ff8532", "#ff6605", "#b33707", "#ff942e", "#ff6004", "#c24004", "#ff7912", "#eb4403"].map(
            (color, i) => (
              <stop key={color} offset={i / 7} stopColor={color} />
            ),
          )}
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>
        <path />
        <path />
      </g>
    </svg>
  );
}
