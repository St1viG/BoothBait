import { LOGO_GRID, LOGO_NAMES, logoPath, type LogoKind } from './glyphs.ts'
import './logo.css'

export interface LogoProps {
  kind: LogoKind
  /**
   * `engraved` is cut into wood: a dark groove with a light lip. `stamp` is red ink pressed on paper,
   * tilted and worn.
   */
  material: 'engraved' | 'stamp'
  /** Pixels on each side. */
  size?: number
  /** Turns the stamp, in degrees; an engraving stays straight. */
  tilt?: number
  className?: string
  /** Say it to screen readers; most tiles sit next to the name they show, and are left out. */
  labelled?: boolean
}

/** A JetBrains logo tile, drawn in pixels so that it takes the look of the surface it is on. */
export function Logo({ kind, material, size = 48, tilt, className, labelled = false }: LogoProps) {
  const a11y = labelled ? { role: 'img', 'aria-label': `${LOGO_NAMES[kind]} logo` } : { 'aria-hidden': true }
  return (
    <svg
      className={`logo logo--${material}${className ? ` ${className}` : ''}`}
      viewBox={`0 0 ${LOGO_GRID} ${LOGO_GRID}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      style={tilt === undefined ? undefined : { '--logo-tilt': `${tilt}deg` } as React.CSSProperties}
      {...a11y}
    >
      <path d={logoPath(kind)} fillRule="evenodd" fill="currentColor" />
    </svg>
  )
}
