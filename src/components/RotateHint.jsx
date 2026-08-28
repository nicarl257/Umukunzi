export default function RotateHint() {
  return (
    <div className="rotate-hint" role="alert" aria-live="polite">
      <svg className="rotate-icon" viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">
        <path
          className="rotate-arrow"
          d="M76 26 A32 32 0 0 1 82 52"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path className="rotate-arrow" d="M78 16 L84 27 L72 28 Z" fill="currentColor" />
        <g className="rotate-phone-group">
          <rect
            x="32"
            y="16"
            width="34"
            height="58"
            rx="6"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
          />
          <circle cx="49" cy="68" r="2.2" fill="currentColor" />
        </g>
      </svg>
      <p className="rotate-text">
        rotate your device
        <br />
        for the full experience
      </p>
    </div>
  )
}
