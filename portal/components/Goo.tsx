/**
 * Liquid background: soft blobs drift and merge through an SVG "goo" filter.
 * `palette` recolors the blobs, so a step change makes the whole screen shift like poured paint.
 */
const SPOTS = [
  { x: '-8%', y: '-10%', s: '46vmax', dx: '8vw', dy: '6vh', t: '19s' },
  { x: '62%', y: '-14%', s: '40vmax', dx: '-6vw', dy: '8vh', t: '23s' },
  { x: '70%', y: '58%', s: '44vmax', dx: '-9vw', dy: '-5vh', t: '21s' },
  { x: '-12%', y: '60%', s: '38vmax', dx: '7vw', dy: '-7vh', t: '25s' },
  { x: '34%', y: '30%', s: '26vmax', dx: '10vw', dy: '9vh', t: '17s' },
]

export const PALETTES = {
  navy: ['#12336f', '#1d4fa8', '#173f86', '#0f2c63', '#2a6fd6'],
  blue: ['#1d4fa8', '#3f7fd9', '#2563c9', '#173f86', '#63a4ff'],
  money: ['#17563a', '#1f7a43', '#12336f', '#2f9a57', '#c9a23a'],
  gold: ['#173f86', '#b8860b', '#12336f', '#f2c14e', '#1f7a43'],
} as const
export type Palette = keyof typeof PALETTES

export function Goo({ palette = 'navy' }: { palette?: Palette }) {
  const colors = PALETTES[palette]
  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="28" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -12" />
        </filter>
      </svg>
      <div className="goo" aria-hidden="true">
        {SPOTS.map((s, i) => (
          <i key={i} style={{ ['--x' as string]: s.x, ['--y' as string]: s.y, ['--s' as string]: s.s, ['--dx' as string]: s.dx, ['--dy' as string]: s.dy, ['--t' as string]: s.t, ['--c' as string]: colors[i] }} />
        ))}
      </div>
    </>
  )
}
