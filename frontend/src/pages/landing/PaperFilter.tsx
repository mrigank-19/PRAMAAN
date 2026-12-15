/** Shift cool tones to teal while preserving paper and orange. */
export default function PaperFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <filter id="paper-teal" colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
          <feColorMatrix
            in="SourceGraphic"
            values=".632 .55 -.17 0 0
                     -.011 .55 .46 0 0
                      .041 .55 .40 0 0
                      0 0 0 1 0"
            result="teal"
          />
          <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -12 0 12 0 0" result="cool" />
          <feComposite in="teal" in2="cool" operator="in" />
          <feComposite in2="SourceGraphic" operator="over" />
        </filter>
      </defs>
    </svg>
  );
}
