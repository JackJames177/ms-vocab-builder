const SIZE = 180
const STROKE = 14
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface Props {
  /** Big number in the centre — cards still to do. */
  value: number
  label: string
  /** 0–1 share of today's work already finished. */
  fraction: number
  srLabel: string
}

/**
 * The centre number counts *down* as the ring fills *up*: what's left, and how
 * far you've come, in one glance.
 */
export function ProgressRing({ value, label, fraction, srLabel }: Props) {
  // `fraction` arrives from a division, so a NaN would render the arc as a
  // missing attribute rather than an empty ring. Clamp it to something drawable.
  const filled = Number.isFinite(fraction) ? Math.min(Math.max(fraction, 0), 1) : 0

  return (
    <svg
      className="ring"
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={srLabel}
    >
      <circle
        className="ring__track"
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        strokeWidth={STROKE}
      />
      <circle
        className="ring__fill"
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        strokeWidth={STROKE}
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - filled)}
        // Start the arc at 12 o'clock instead of 3.
        transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
      />
      <text className="ring__value" x="50%" y="48%">
        {value}
      </text>
      <text className="ring__label" x="50%" y="65%">
        {label}
      </text>
    </svg>
  )
}
