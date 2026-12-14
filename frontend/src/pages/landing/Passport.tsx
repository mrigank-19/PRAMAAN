import { CSSProperties, useId } from "react";

export const records = [
  { title: "Cash flow", description: "See how monthly deposits change over time.", value: "₹4.2L avg" },
  { title: "GST filings", description: "Check which returns the business has filed.", value: "12 filed" },
  { title: "Invoices", description: "See which invoices match a bank payment.", value: "47 of 50 matched" },
  { title: "Shipments", description: "Check deliveries against their e-Way bills.", value: "38 confirmed" },
];

// The same folded P is stamped into both covers. Each fold catches a different light.
function FoilMark() {
  const id = useId();
  return (
    <svg className="foil-mark" viewBox="0 0 100 112" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.8" y2="1">
          <stop stopColor="#868e9f" />
          <stop offset=".33" stopColor="#faffff" />
          <stop offset=".58" stopColor="#b7bfcb" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <linearGradient id={id + "b"} x1=".23" y1=".4" x2=".48" y2="1">
          <stop stopColor="#9099ab" />
          <stop offset=".72" stopColor="#f5f8ff" />
          <stop offset="1" stopColor="#b2b9cc" />
        </linearGradient>
      </defs>
      <g stroke="#eff8ff" strokeWidth="1.15" strokeLinejoin="round">
        <path fill={`url(#${id})`} d="M2 34L32 17V92L2 110Z" />
        <path fill={`url(#${id}b)`} d="M32 17L58 2L98 25L72 40Z" />
        <path fill={`url(#${id})`} d="M72 40L98 25V56L58 79L32 64Z" />
        <path fill="#9da6b9" d="M72 40L98 25V56Z" />
      </g>
    </svg>
  );
}

function Bookmark() {
  const id = useId();
  return (
    <svg className="bookmark" viewBox="0 0 340 150" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0.5" y2=".32">
          <stop stopColor="#ff6111" />
          <stop offset=".23" stopColor="#ff8d20" />
          <stop offset=".42" stopColor="#ab2900" />
          <stop offset=".62" stopColor="#f6600b" />
          <stop offset=".85" stopColor="#ff8625" />
          <stop offset="1" stopColor="#bf3200" />
        </linearGradient>
        <pattern id={id + "weave"} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0L3 3L6 0" fill="none" stroke="#ffe597" strokeOpacity=".4" />
        </pattern>
        <path
          id={id + "shape"}
          d="M270 2L327 0C288 81 290 95 222 90C151 85 121 40 71 139L45 127L6 140C105 -5 138 75 220 72C245 71 251 47 270 2Z"
        />
      </defs>
      <use href={`#${id}shape`} fill={`url(#${id})`} />
      <use href={`#${id}shape`} fill={`url(#${id}weave)`} />
    </svg>
  );
}

function RecordSheet({ index, selected }: { index: number; selected: number }) {
  // Bring the selected page above the others without disturbing their order.
  const active = index === selected;
  const layer = active ? 0 : index + Number(selected > index);
  return (
    <div className="record-sheet" data-selected={active} style={{ "--level": layer - 1.5 } as CSSProperties}>
      <span className="sheet-index">0{index + 1}</span>
      <strong>{records[index].title}</strong>
      {index === 0 ? (
        <div className="sheet-chart">
          {[24, 36, 51, 64, 81, 99].map((h) => (
            <i key={h} style={{ height: h + "%" }} />
          ))}
        </div>
      ) : (
        <div className="sheet-lines">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

type Props = { active: number; name?: never } | { name: string; active?: never };

export default function Passport({ active, name }: Props) {
  const personalised = name !== undefined;
  return (
    <div className={personalised ? "book bound" : "book unfolding"} aria-hidden="true">
      <div className="book-shadow" />
      <Bookmark />
      <div className="book-layer book-back" />
      {personalised ? (
        <div className="book-layer page-block" />
      ) : (
        records.map(({ title }, i) => <RecordSheet key={title} index={i} selected={active} />)
      )}
      <div className="book-layer book-cover">
        <FoilMark />
        <span className="cover-label">Business passport</span>
        {personalised && (
          <b
            className="cover-name"
            dir="auto"
            style={{
              fontSize: `${Math.min(7.4, 5.1 - Math.max(0, name.length - 29) * 0.07 + Math.max(0, 23 - name.length) * 0.24)}cqw`,
            }}
          >
            {name}
          </b>
        )}
      </div>
    </div>
  );
}
