import { inr } from "../lib/format";

/** Horizontal bars with a label and a value on each row. No chart library needed. */
export function BarRows({
  rows,
  color = "var(--cb-accent)",
}: {
  rows: { label: string; value: number; text: string; sub?: string }[];
  color?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {rows.map((r) => (
        <div key={r.label}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", marginBottom: 3 }}>
            <span>{r.label}</span>
            <span>
              <strong>{r.text}</strong>
              {r.sub && <span style={{ color: "var(--cb-text-dim)" }}> · {r.sub}</span>}
            </span>
          </div>
          <div style={{ background: "var(--cb-bg)", border: "1px solid var(--cb-border)", borderRadius: 6, height: 10 }}>
            <div style={{ width: `${(r.value / max) * 100}%`, background: color, height: "100%", borderRadius: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** One bar per day. */
export function TrendBars({ rows }: { rows: { day: string; amount: number }[] }) {
  const max = Math.max(...rows.map((r) => r.amount), 1);
  const W = 640;
  const H = 150;
  const gap = 3;
  const bw = (W - gap * (rows.length - 1)) / rows.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" role="img" aria-label="Amount disbursed per day">
        {rows.map((r, i) => {
          const h = (r.amount / max) * H;
          return (
            <g key={r.day}>
              <title>{`${r.day}: ${inr(r.amount)}`}</title>
              <rect x={i * (bw + gap)} y={H - h} width={bw} height={Math.max(h, 1)} rx={2} fill="var(--cb-accent)" />
            </g>
          );
        })}
        <text x={0} y={H + 15} fontSize={11} fill="var(--cb-text-dim)">{rows[0]?.day}</text>
        <text x={W} y={H + 15} fontSize={11} fill="var(--cb-text-dim)" textAnchor="end">{rows[rows.length - 1]?.day}</text>
      </svg>
    </div>
  );
}
