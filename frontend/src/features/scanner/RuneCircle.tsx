/**
 * The ring of runes around the scanner's frame, after the "Scan rune stone" design mockup: two
 * glowing rings, two crossed squares of ley lines, sixteen runes that flare in turn and sparks that
 * rise from the rim. It is drawn on the mockup's 520 by 520 grid and fills its box. Decoration only.
 */

/** The eight runes, each on a 5 by 7 grid. Every third one glows violet instead of teal. */
const RUNES = [
  'M0 0h1v1h-1zM3 0h1v1h-1zM0 1h1v1h-1zM2 1h1v1h-1zM0 2h1v1h-1zM1 2h1v1h-1zM4 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM0 5h1v1h-1zM0 6h1v1h-1z',
  'M0 0h1v1h-1zM4 0h1v1h-1zM1 1h1v1h-1zM3 1h1v1h-1zM2 2h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM0 4h1v1h-1zM4 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM2 6h1v1h-1z',
  'M2 0h1v1h-1zM1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM4 2h1v1h-1zM2 3h1v1h-1zM2 4h1v1h-1zM2 5h1v1h-1zM2 6h1v1h-1z',
  'M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM0 1h1v1h-1zM3 1h1v1h-1zM0 2h1v1h-1zM3 2h1v1h-1zM0 3h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM0 5h1v1h-1zM3 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1z',
  'M2 0h1v1h-1zM1 1h1v1h-1zM3 1h1v1h-1zM0 2h1v1h-1zM4 2h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM2 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1z',
  'M0 0h1v1h-1zM4 0h1v1h-1zM0 1h1v1h-1zM1 1h1v1h-1zM4 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM4 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM0 4h1v1h-1zM4 4h1v1h-1zM0 5h1v1h-1zM4 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1z',
  'M2 0h1v1h-1zM2 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM4 2h1v1h-1zM1 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM2 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1z',
  'M0 0h1v1h-1zM0 1h1v1h-1zM1 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM0 6h1v1h-1z',
]

const SIZE = 520
const MIDDLE = SIZE / 2

/** The sparks: where each starts on the rim, and whether it is violet. */
const SPARKS = [
  [492, 291],
  [450, 408],
  [352, 492],
  [225, 492],
  [108, 450],
  [24, 352],
  [24, 225],
  [66, 108],
  [164, 24],
  [291, 24],
  [408, 66],
  [492, 164],
].map(([x, y], index) => ({ x: x!, y: y!, violet: index % 3 === 1, delay: index * 0.23 }))

const diamond = '466,260 260,466 54,260 260,54'
const square = '405.7,405.7 114.3,405.7 114.3,114.3 405.7,114.3'

export function RuneCircle() {
  return (
    <div className="rune-circle" aria-hidden="true">
      <div className="rune-circle__glow" />
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} shapeRendering="crispEdges">
        <circle cx={MIDDLE} cy={MIDDLE} r="252" fill="none" stroke="#020a0b" strokeWidth="6" />
        <circle className="rune-circle__pulse" cx={MIDDLE} cy={MIDDLE} r="252" fill="none" stroke="#3f9f96" strokeWidth="2" />
        <circle className="rune-circle__flow" cx={MIDDLE} cy={MIDDLE} r="252" fill="none" stroke="#e6fffb" strokeWidth="3" pathLength="100" strokeDasharray="7 43" />
        <circle cx={MIDDLE} cy={MIDDLE} r="218" fill="none" stroke="#020a0b" strokeWidth="6" />
        <circle className="rune-circle__pulse" cx={MIDDLE} cy={MIDDLE} r="218" fill="none" stroke="#7b5cc4" strokeWidth="2" />
        <circle className="rune-circle__flow rune-circle__flow--back" cx={MIDDLE} cy={MIDDLE} r="218" fill="none" stroke="#e7d6ff" strokeWidth="3" pathLength="100" strokeDasharray="5 28" />
        <polygon points={diamond} fill="none" stroke="#8fe3d6" strokeOpacity="0.35" strokeWidth="2" />
        <polygon points={square} fill="none" stroke="#c39bff" strokeOpacity="0.35" strokeWidth="2" />
        <polygon className="rune-circle__ley" points={diamond} fill="none" stroke="#d6fff8" strokeWidth="2" pathLength="100" strokeDasharray="3 9" />
        <polygon className="rune-circle__ley rune-circle__flow--back" points={square} fill="none" stroke="#efe2ff" strokeWidth="2" pathLength="100" strokeDasharray="3 9" />
        {Array.from({ length: 16 }, (_, index) => {
          const rune = RUNES[index % RUNES.length]!
          return (
            <g key={index} transform={`rotate(${11.25 + index * 22.5} ${MIDDLE} ${MIDDLE}) translate(252.5 13.5) scale(3)`}>
              <path d={rune} fill="#020a0b" transform="translate(0.5 0.5)" />
              <path className={index % 4 === 2 ? 'rune-circle__rune rune-circle__rune--violet' : 'rune-circle__rune'} d={rune} style={{ animationDelay: `${index * 0.15}s` }} />
            </g>
          )
        })}
      </svg>
      {SPARKS.map((spark) => (
        <span
          key={`${spark.x},${spark.y}`}
          className={spark.violet ? 'rune-circle__spark rune-circle__spark--violet' : 'rune-circle__spark'}
          style={{ left: `${(spark.x / SIZE) * 100}%`, top: `${(spark.y / SIZE) * 100}%`, animationDelay: `${spark.delay}s` }}
        />
      ))}
    </div>
  )
}
