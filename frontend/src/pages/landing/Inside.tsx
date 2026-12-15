import spreadUrl from "./art/spread.webp";

export default function Inside() {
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
          <figcaption className="sr-only">
            Sample business passport for Sunrise Textiles, a manufacturer in Surat, Gujarat. Annual inflows of
            ₹48.2 lakh, 12 of 12 GST returns filed, and 148 invoices.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
