/** The Fourth Quarter shield: silver rim, navy field, rising bars, waving flag and the 4. */
export function Shield({ size = 40, animated = true, className }: { size?: number; animated?: boolean; className?: string }) {
  const id = 'sh' + size
  return (
    <svg viewBox="0 0 200 230" width={size} height={size * 1.15} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f7fb" /><stop offset=".45" stopColor="#aeb9c8" /><stop offset=".7" stopColor="#e6ebf2" /><stop offset="1" stopColor="#8794a8" />
        </linearGradient>
        <linearGradient id={`${id}n`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#173f86" /><stop offset="1" stopColor="#0a1f4a" /></linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".6" stopColor="#dfe6ef" /><stop offset="1" stopColor="#a9b6c8" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fb0f5" /><stop offset="1" stopColor="#3f7fd9" /></linearGradient>
        <clipPath id={`${id}c`}><path d="M100 18C127 32 153 36 178 35V110C178 162 143 194 100 211C57 194 22 162 22 110V35C47 36 73 32 100 18Z" /></clipPath>
      </defs>
      <path d="M100 4C130 20 162 25 192 23V110C192 172 150 208 100 227C50 208 8 172 8 110V23C38 25 70 20 100 4Z" fill={`url(#${id}s)`} />
      <path d="M100 18C127 32 153 36 178 35V110C178 162 143 194 100 211C57 194 22 162 22 110V35C47 36 73 32 100 18Z" fill={`url(#${id}n)`} />
      <g clipPath={`url(#${id}c)`}>
        <g fill={`url(#${id}b)`} className={animated ? 'bars' : undefined}>
          {[[104, 160, 40], [122, 146, 54], [140, 130, 70], [158, 112, 88]].map(([x, y, h], i) => (
            <rect key={x} x={x} y={y} width="13" height={h} style={{ ['--d' as string]: `${i * 0.15}s` }} />
          ))}
        </g>
        <path d="M30 192C80 204 140 190 182 140" fill="none" stroke={`url(#${id}s)`} strokeWidth="5" strokeLinecap="round" />
      </g>
      <line x1="80" y1="44" x2="72" y2="124" stroke={`url(#${id}s)`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="80" cy="42" r="5" fill="#fff" />
      <path fill="#6ea2ee" d="M80 48C100 40 116 58 140 46L132 64L142 78C118 90 102 70 79 80Z">
        {animated && (
          <animate attributeName="d" dur="2.6s" repeatCount="indefinite"
            values="M80 48C100 40 116 58 140 46L132 64L142 78C118 90 102 70 79 80Z;M80 48C102 58 118 38 142 52L134 68L144 82C120 72 100 92 79 80Z;M80 48C100 40 116 58 140 46L132 64L142 78C118 90 102 70 79 80Z" />
        )}
      </path>
      <text x="104" y="158" textAnchor="middle" fontFamily="var(--display)" fontSize="120" fill={`url(#${id}f)`} stroke="#0a1f4a" strokeWidth="2" transform="skewX(-10) translate(22 0)">4</text>
    </svg>
  )
}
