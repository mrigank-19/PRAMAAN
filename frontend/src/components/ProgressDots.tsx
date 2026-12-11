interface ProgressDotsProps {
  total: number;
  current: number; // 0-indexed
}

export default function ProgressDots({ total, current }: ProgressDotsProps) {
  return (
    <div className="cb-progress-dots" aria-label={`Step ${current + 1} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={`cb-dot ${i === current ? "cb-dot-active" : ""}`} />
      ))}
    </div>
  );
}
