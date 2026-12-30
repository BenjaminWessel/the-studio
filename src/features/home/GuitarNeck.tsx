/** Decoration: a rosewood neck with six strings, drawn low string (thickest) at the top. */
export function GuitarNeck() {
  const frets = [90, 250, 402, 545, 680, 808, 928, 1042, 1150]
  return (
    <svg aria-hidden viewBox="0 0 1200 180" preserveAspectRatio="xMinYMid slice" className="h-32 w-full sm:h-40">
      <defs>
        <linearGradient id="neck" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#4a2b18" /><stop offset="0.5" stopColor="#633a20" /><stop offset="1" stopColor="#3a2113" />
        </linearGradient>
      </defs>
      <rect width="1200" height="180" fill="url(#neck)" />
      <rect x="0" width="14" height="180" fill="#eee3cd" />
      {frets.map((x) => <rect key={x} x={x} width="5" height="180" fill="#c9b48e" />)}
      {[476, 744, 985].map((x) => <circle key={x} cx={x} cy="90" r="12" fill="#eee3cd" />)}
      {[4.5, 3.8, 3.1, 2.5, 1.9, 1.5].map((w, i) => (
        <rect key={w} y={18 + i * 28.8 - w / 2} width="1200" height={w} fill={i < 4 ? '#e2a75c' : '#ece6da'} />
      ))}
    </svg>
  )
}
