import { barreOf, type Shape } from '../music/shapes'

/** A chord box: strings run up and down with the thickest on the left, and the nut is at the top. */
export function ChordDiagram({ shape, size = 'normal' }: { shape: Shape; size?: 'normal' | 'small' }) {
  const pressed = shape.frets.filter((f): f is number => !!f)
  const first = Math.max(...pressed, 0) <= 4 ? 1 : Math.min(...pressed)
  const rows = 4
  const barre = barreOf(shape)
  const x = (i: number) => 26 + i * 16
  const y = (fret: number) => 30 + (fret - first + 0.5) * 22
  return (
    <svg viewBox="0 0 122 128" role="img" aria-label={describe(shape)} className={size === 'small' ? 'w-20' : 'w-40'}>
      {first === 1
        ? <rect x={x(0) - 1} y={26} width={82} height={4} className="fill-cream" />
        : <text x={14} y={y(first) + 4} textAnchor="middle" className="fill-dust text-[11px]">{first}</text>}
      {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={x(0)} x2={x(5)} y1={30 + i * 22} y2={30 + i * 22} className="stroke-edge" />)}
      {shape.frets.map((_, i) => <line key={i} x1={x(i)} x2={x(i)} y1={30} y2={30 + rows * 22} className="stroke-edge" strokeWidth={2.2 - i * 0.28} />)}
      {barre && <rect x={x(barre.from) - 6.5} y={y(barre.fret) - 6.5} width={(barre.to - barre.from) * 16 + 13} height={13} rx={6.5} className="fill-amber" />}
      {shape.frets.map((f, i) => {
        if (f === null || f === 0) {
          return f === null
            ? <path key={i} d={`M${x(i) - 4} 13l8 8m0-8l-8 8`} className="stroke-dust" strokeWidth={1.6} fill="none" />
            : <circle key={i} cx={x(i)} cy={17} r={4} className="stroke-cream" strokeWidth={1.6} fill="none" />
        }
        return (
          <g key={i}>
            <circle cx={x(i)} cy={y(f)} r={6.5} className="fill-amber" />
            {shape.fingers[i] && <text x={x(i)} y={y(f) + 3.6} textAnchor="middle" className="fill-room text-[10px] font-bold">{shape.fingers[i]}</text>}
          </g>
        )
      })}
    </svg>
  )
}

const ORDER = ['6th (thickest)', '5th', '4th', '3rd', '2nd', '1st (thinnest)']
const FINGERS = ['', 'index', 'middle', 'ring', 'little']

/** The diagram in words, string by string. */
export const describeStrings = (shape: Shape) =>
  shape.frets.map((f, i) => ({
    string: ORDER[i]!,
    what: f === null ? 'don’t play it' : f === 0 ? 'open' : `fret ${f}${shape.fingers[i] ? `, ${FINGERS[shape.fingers[i]]} finger` : ''}`,
  }))
const describe = (shape: Shape) => `${shape.chord} chord. ${describeStrings(shape).map((s) => `${s.string} string: ${s.what}`).join('. ')}.`
