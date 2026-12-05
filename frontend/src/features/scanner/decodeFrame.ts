import jsQR from 'jsqr'

/** The longest side of the picture handed to the decoder. More costs time and reads nothing more. */
const MAX_SIDE = 640

export interface Square {
  x: number
  y: number
  side: number
  /** The side of the picture after scaling. */
  scaled: number
}

/** The middle square of a camera picture, which is what the frame on the screen points at. */
export function middleSquare(width: number, height: number): Square {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side, scaled: Math.min(side, MAX_SIDE) }
}

/**
 * Makes a reader of the video's current picture: the text of the QR code in it, or null.
 * The browser's own `BarcodeDetector` is missing on iPhones, so every phone uses jsQR.
 */
export function frameReader(): (video: HTMLVideoElement) => string | null {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  return (video) => {
    if (!context || !video.videoWidth || !video.videoHeight) return null
    const { x, y, side, scaled } = middleSquare(video.videoWidth, video.videoHeight)
    if (canvas.width !== scaled) canvas.width = canvas.height = scaled
    context.drawImage(video, x, y, side, side, 0, 0, scaled, scaled)
    const picture = context.getImageData(0, 0, scaled, scaled)
    return jsQR(picture.data, scaled, scaled, { inversionAttempts: 'dontInvert' })?.data || null
  }
}
