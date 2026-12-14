import Ribbon from "./Ribbon";
import { useId, useState } from "react";
import { EyeOpenIcon, ResetIcon } from "@radix-ui/react-icons";
import { records } from "./Passport";

const initial = [true, true, false, false];

function Chart() {
  const id = useId();
  const points = [
    [4, 76],
    [65, 54],
    [129, 37],
    [196, 53],
    [259, 33],
    [324, 11],
  ];
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return (
    <svg
      className="report-chart"
      viewBox="0 0 328 90"
      role="img"
      aria-label="Monthly inflows trend upward with a dip in month four"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".34" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + " V90 H4 Z"} fill={`url(#${id})`} />
      <path d={line} strokeWidth="3.5" stroke="currentColor" fill="none" />
      {points.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" stroke="currentColor" strokeWidth="2.5" fill="white" />
      ))}
    </svg>
  );
}

function Clip() {
  const id = useId();
  return (
    <svg className="board-clip" viewBox="0 0 320 172" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          {[
            "#555656",
            "#fefefe",
            "#a7acaa",
            "#f1edeb",
            "#8b868c",
            "#e7e9ea",
            "#fff",
            "#433f46",
            "#fff",
            "#68676a",
          ].map((c, i) => (
            <stop key={i} offset={i / 9} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={id + "pad"} x2="0" y2="1">
          <stop stopColor="#ffba62" />
          <stop offset=".24" stopColor="#ff8416" />
          <stop offset=".67" stopColor="#ff5e00" />
          <stop offset=".94" stopColor="#b83102" />
          <stop offset="1" stopColor="#ff8220" />
        </linearGradient>
      </defs>
      <path
        d="M26 139V108Q26 85 49 85H87Q110 85 111 49A49 47 0 0 1 209 49Q210 85 233 85H271Q294 85 294 108V139Z M141 48A19 19 0 1 0 179 48A19 19 0 1 0 141 48Z"
        fillRule="evenodd"
        stroke="#585652"
        strokeWidth="3"
        fill={`url(#${id})`}
      />
      <circle cx="160" cy="48" r="23" fill="none" stroke={`url(#${id})`} strokeWidth="7" />
      <rect x="16" y="130" width="288" height="29" rx="10" fill={`url(#${id})`} stroke="#524742" strokeWidth="2" />
      {[2, 222].map((x) => (
        <rect
          key={x}
          x={x}
          y="121"
          width="96"
          height="42"
          rx="12"
          stroke="#c23a00"
          strokeWidth="1"
          fill={`url(#${id}pad)`}
        />
      ))}
    </svg>
  );
}

export default function LenderPreview() {
  const [visible, setVisible] = useState(initial);
  return (
    <section id="lenders" className="lender-section" aria-labelledby="lender-title">
      <Ribbon />
      <h2 id="lender-title">
        See what <em>a lender sees.</em>
      </h2>
      <p className="story-intro">Switch a record off to hide it from the sample report.</p>
      <div className="lender-frame">
        <div className="board">
          <Clip />
          <div className="report">
            <img src="/pramaan-mark.png" alt="PRAMAAN" />
            <div className="report-heading">
              <h3>Sunrise Textiles</h3>
              <span>Lender preview</span>
            </div>
            <p>Surat, Gujarat</p>
            <div aria-live="polite" aria-atomic="true" id="sample-report">
              {!visible.some(Boolean) && <p className="report-empty">No financial records shared.</p>}
              {records.map(
                ({ title, value }, i) =>
                  visible[i] && (
                    <div className="report-line" key={title}>
                      {i === 0 ? (
                        <>
                          <div>
                            Monthly inflow<strong>{value}</strong>
                          </div>
                          <Chart />
                        </>
                      ) : (
                        <>
                          {title}
                          <strong>{value}</strong>
                        </>
                      )}
                    </div>
                  ),
              )}
            </div>
          </div>
        </div>
        <div className="sharing" id="protection">
          <h3>Shared records</h3>
          {records.map(({ title }, i) => (
            <button
              type="button"
              key={title}
              role="switch"
              aria-checked={visible[i]}
              aria-controls="sample-report"
              onClick={() => setVisible((prev) => prev.map((v, j) => (j === i ? !v : v)))}
            >
              {title}
              <span aria-hidden="true" />
            </button>
          ))}
          <p>
            <EyeOpenIcon aria-hidden /> Demo only. Nothing is sent.
          </p>
          <button className="reset-preview" type="button" onClick={() => setVisible(initial)}>
            Reset demo <ResetIcon aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}
