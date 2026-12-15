import { useRef } from "react";
import { MagnifyingGlassIcon, Cross1Icon } from "@radix-ui/react-icons";
import { records } from "./sampleRecords";
import spreadUrl from "./art/spread.webp";

export default function Inside() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <section className="story-inside" id="how-it-works" aria-labelledby="inside-title">
      <div className="story-frame">
        <div className="story-copy">
          <h2 id="inside-title">
            Your business. <em>In one passport.</em>
          </h2>
          <p className="story-intro">
            Bring cash flow, GST filings and invoices together in a profile you control.
          </p>
          <a className="lender-link" href="#lenders">
            See the lender view
          </a>
        </div>
        <figure className="unfold-stage">
          <img width="964" height="941" src={spreadUrl} alt="" />
          <button
            className="read-passport"
            type="button"
            aria-label="View passport details"
            aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}
          >
            <MagnifyingGlassIcon aria-hidden />
            <span>
              View <span className="details-noun">passport</span> details
            </span>
          </button>
          <figcaption className="sr-only">
            Sample business passport for Sunrise Textiles, a manufacturer in Surat, Gujarat. Annual inflows of
            ₹48.2 lakh, 12 of 12 GST returns filed, and 148 invoices.
          </figcaption>
        </figure>
        <dialog className="passport-details" ref={dialog} aria-labelledby="sample-title">
          <form method="dialog">
            <span>Sample business passport</span>
            <button aria-label="Close passport details">
              <Cross1Icon aria-hidden />
            </button>
          </form>
          <h3 id="sample-title">Sunrise Textiles</h3>
          <p>Surat, Gujarat · Manufacturing</p>
          <dl>
            {records.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </dialog>
      </div>
    </section>
  );
}
