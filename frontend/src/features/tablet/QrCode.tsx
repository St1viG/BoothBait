import { encode } from 'uqr'
import { qrPath } from './qrPath.ts'

export interface QrCodeProps {
  /** What the code encodes. */
  value: string
  /** What the code is for, for screen readers. */
  label: string
  className?: string
}

const BORDER = 4

/** A QR code drawn as SVG, so it stays sharp at any size. */
export function QrCode({ value, label, className }: QrCodeProps) {
  // Medium error correction survives a little glare on a tablet screen.
  const { data, size } = encode(value, { ecc: 'M', border: 0 })
  const total = size + BORDER * 2

  return (
    <svg
      className={className}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={qrPath(data, BORDER)} fill="#000" />
    </svg>
  )
}
