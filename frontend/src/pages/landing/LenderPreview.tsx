import { useState } from "react";
import { LockClosedIcon, ResetIcon } from "@radix-ui/react-icons";
import { motion, useReducedMotion } from "framer-motion";
import loom from "./art/loom.webp";
import { records } from "./sampleRecords";

const initial = records.map(() => true);

export default function LenderPreview() {
  const [visible, setVisible] = useState(initial);
  const reduced = useReducedMotion();
  return (
    <section className="lender-section" id="lenders" aria-labelledby="lender-title">
      <div className="lender-frame">
        <div className="board">
          <div className="report">
            <div className="report-heading">
              <strong>
                <img src="/pramaan-mark.png" alt="" /> PRAMAAN
              </strong>
              <span>Lender view</span>
            </div>
            <h3>Sunrise Textiles</h3>
            <p>Business Profile Summary</p>
            <div className="report-content">
              <img src={loom} width="265" height="153" alt="" />
              <div id="sample-report" aria-live="polite" aria-atomic="true">
                {records.map(
                  ({ label, value }, i) =>
                    visible[i] && (
                      <motion.div
                        layout={reduced ? false : "position"}
                        transition={{ duration: 0.25 }}
                        className="report-line"
                        key={label}
                      >
                        {label}
                        <strong>{value}</strong>
                      </motion.div>
                    ),
                )}
                {!visible.some(Boolean) && <p>No financial records shared.</p>}
              </div>
            </div>
            {visible[0] ? (
              <div className="report-chart" role="img" aria-label="Sample monthly inflows trend upward">
                {[26, 43, 65, 61, 84, 97].map((h, index) => (
                  <i key={h} style={{ height: h + "%", animationDelay: index * 35 + "ms" }} />
                ))}
              </div>
            ) : (
              <div aria-hidden className="report-chart-space" />
            )}
          </div>
        </div>
        <div className="sharing" id="protection">
          <h2 id="lender-title">
            See what a <br />
            lender sees.
          </h2>
          {records.map(({ title }, i) => (
            <button
              type="button"
              key={title}
              role="switch"
              aria-checked={visible[i]}
              aria-controls="sample-report"
              onClick={() => setVisible((previous) => previous.map((v, j) => (i === j ? !v : v)))}
            >
              {title}
              <span aria-hidden="true" />
            </button>
          ))}
          <div className="report-options">
            <span className="privacy-title">
              <LockClosedIcon aria-hidden />
              Your data. Your decision.
            </span>
            <button type="button" className="reset-preview" onClick={() => setVisible(initial)}>
              Reset demo <ResetIcon aria-hidden />
            </button>
          </div>
          <p className="privacy-detail">
            Preview what lenders see before you share. Nothing is sent in this demo.
          </p>
        </div>
      </div>
    </section>
  );
}
