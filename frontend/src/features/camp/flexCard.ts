/**
 * The Flex card: a picture of the player's trophies to save or share, drawn on a canvas after the
 * Camp mockup's "Your flex card". Everything is drawn at twice the mockup's size, so it stays sharp.
 */
import { bossSheetUrl, loadSheet, sheetImageUrl } from '../battle/sprites.ts'
import type { Trophy } from './campView.ts'

export const CARD_WIDTH = 428 * 2
export const CARD_HEIGHT = 600 * 2

export interface FlexCardData {
  username: string
  rank: number
  /** How many players are on the leaderboard, or null before it arrives. */
  players: number | null
  score: number
  trophies: Trophy[]
  bossesSlain: number
  flagsCaptured: number
  accuracy: string
}

/** "Rank #5 of 7 · 1,520 pts". */
export function cardRankLine(data: Pick<FlexCardData, 'rank' | 'players' | 'score'>): string {
  const of = data.players !== null && data.players >= data.rank ? ` of ${data.players}` : ''
  return `Rank #${data.rank}${of} · ${data.score.toLocaleString('en-US')} pts`
}

/** "2 / 5 heads taken". */
export const headsLine = (trophies: Trophy[]) => `${trophies.filter((trophy) => trophy.slain > 0).length} / ${trophies.length} heads taken`

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

/** The first idle frame of a boss's sheet, and where it sits in the sheet. */
async function bossFrame(bossId: string) {
  try {
    const url = bossSheetUrl(bossId)
    const sheet = await loadSheet(url)
    const image = await loadImage(sheetImageUrl(sheet, url))
    if (!image) return null
    const row = sheet.animations.idle?.row ?? 0
    return { image, sx: 0, sy: row * sheet.frameHeight, size: sheet.frameWidth }
  } catch {
    return null
  }
}

const INK = '#3a2414'
const INK_SOFT = '#5e4024'
const RED = '#9e2b25'
const HEAD_FONT = '"Jacquard 24", serif'
const FONT = '"Pixelify Sans", monospace'
/** Numbers: Jacquard's old-style figures hang below the line, and Pixelify's 5 reads as an S. */
const NUMBER_FONT = '"JetBrains Mono", monospace'

function nail(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#1a0f07'
  ctx.fillRect(x - 4, y - 4, 28, 28)
  ctx.fillStyle = '#6f6a74'
  ctx.fillRect(x, y, 20, 20)
  ctx.fillStyle = '#cfc9d2'
  ctx.fillRect(x, y, 20, 4)
  ctx.fillRect(x, y, 4, 20)
  ctx.fillStyle = '#34303a'
  ctx.fillRect(x, y + 16, 20, 4)
  ctx.fillRect(x + 16, y, 4, 20)
}

function seal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, text: string) {
  const c = size * 0.3
  ctx.beginPath()
  ctx.moveTo(x + c, y)
  ctx.lineTo(x + size - c, y)
  ctx.lineTo(x + size, y + c)
  ctx.lineTo(x + size, y + size - c)
  ctx.lineTo(x + size - c, y + size)
  ctx.lineTo(x + c, y + size)
  ctx.lineTo(x, y + size - c)
  ctx.lineTo(x, y + c)
  ctx.closePath()
  ctx.fillStyle = RED
  ctx.fill()
  ctx.strokeStyle = '#c2453a'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.fillStyle = '#f6cdb0'
  ctx.font = `700 ${size * 0.42}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + size / 2, y + size / 2 + 2)
}

/** Draws the card onto `canvas`, which it sizes. Fonts and pictures that fail to load are left out, never the card. */
export async function drawFlexCard(canvas: HTMLCanvasElement, data: FlexCardData): Promise<void> {
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  await Promise.all([document.fonts?.load(`80px ${HEAD_FONT}`), document.fonts?.load(`700 30px ${FONT}`), document.fonts?.load(`700 30px ${NUMBER_FONT}`)]).catch(() => {})
  const [paper, ...heads] = await Promise.all([
    loadImage('/assets/ui/wood/parchment.png'),
    ...data.trophies.filter((trophy) => trophy.slain > 0).map((trophy) => bossFrame(trophy.bossId)),
  ])
  ctx.imageSmoothingEnabled = false

  // The parchment, with a dark frame.
  ctx.fillStyle = '#e9d3a4'
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  if (paper) {
    for (let y = 0; y < CARD_HEIGHT; y += paper.height * 2) {
      for (let x = 0; x < CARD_WIDTH; x += paper.width * 2) ctx.drawImage(paper, x, y, paper.width * 2, paper.height * 2)
    }
  }
  ctx.strokeStyle = '#8a6232'
  ctx.lineWidth = 8
  ctx.strokeRect(12, 12, CARD_WIDTH - 24, CARD_HEIGHT - 24)
  ctx.strokeStyle = '#24140a'
  ctx.lineWidth = 8
  ctx.strokeRect(4, 4, CARD_WIDTH - 8, CARD_HEIGHT - 8)
  for (const [x, y] of [
    [24, 24],
    [CARD_WIDTH - 44, 24],
    [24, CARD_HEIGHT - 44],
    [CARD_WIDTH - 44, CARD_HEIGHT - 44],
  ] as const)
    nail(ctx, x, y)

  const mid = CARD_WIDTH / 2
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = RED
  ctx.font = `700 26px ${FONT}`
  ctx.fillText('HALL OF SLAYERS', mid, 96)

  ctx.fillStyle = INK
  let nameSize = 120
  ctx.font = `${nameSize}px ${HEAD_FONT}`
  while (ctx.measureText(data.username).width > CARD_WIDTH - 120 && nameSize > 48) {
    nameSize -= 6
    ctx.font = `${nameSize}px ${HEAD_FONT}`
  }
  ctx.fillText(data.username, mid, 200)

  ctx.font = `700 34px ${FONT}`
  ctx.fillText(cardRankLine(data), mid, 260)

  ctx.fillStyle = '#8a6232'
  ctx.fillRect(48, 292, CARD_WIDTH - 96, 4)

  // The slain bosses' heads, each with how often it fell.
  const slain = data.trophies.filter((trophy) => trophy.slain > 0)
  const shown = slain.slice(0, 5)
  // Each head has a column of its own, wide enough for its name.
  const column = Math.min(240, (CARD_WIDTH - 96) / Math.max(1, shown.length))
  const box = Math.min(140, column - 36)
  const left = mid - (shown.length * column) / 2
  shown.forEach((trophy, index) => {
    const x = left + index * column + (column - box) / 2
    const y = 336
    ctx.fillStyle = '#b8925a'
    ctx.fillRect(x - 10, y - 10, box + 20, box + 20)
    ctx.fillStyle = '#24140a'
    ctx.fillRect(x - 4, y - 4, box + 8, box + 8)
    ctx.fillStyle = '#1a0f07'
    ctx.fillRect(x, y, box, box)
    const head = heads[index]
    if (head) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, box, box)
      ctx.clip()
      // The frame drawn a little larger than the box, so the box frames the head.
      const drawn = box * 1.75
      ctx.drawImage(head.image, head.sx, head.sy, head.size, head.size, x - (drawn - box) / 2, y - drawn * 0.08, drawn, drawn)
      ctx.restore()
    }
    seal(ctx, x + box - 40, y - 20, 60, `x${trophy.slain}`)
    ctx.fillStyle = INK
    ctx.textAlign = 'center'
    let nameSize = 26
    ctx.font = `700 ${nameSize}px ${FONT}`
    while (ctx.measureText(trophy.name).width > column - 12 && nameSize > 14) {
      nameSize -= 2
      ctx.font = `700 ${nameSize}px ${FONT}`
    }
    ctx.fillText(trophy.name, x + box / 2, y + box + 44)
  })
  if (shown.length === 0) {
    ctx.fillStyle = INK_SOFT
    ctx.font = `700 30px ${FONT}`
    ctx.fillText('No boss slain yet. The hunt begins.', mid, 430)
  }

  // Three numbers in a row.
  const numbers = [
    [String(data.bossesSlain), 'bosses slain'],
    [String(data.flagsCaptured), 'flags taken'],
    [data.accuracy, 'quiz accuracy'],
  ]
  const third = (CARD_WIDTH - 96) / 3
  numbers.forEach(([value, label], index) => {
    const x = 48 + third * index + third / 2
    ctx.fillStyle = INK
    ctx.font = `700 76px ${NUMBER_FONT}`
    ctx.fillText(value!, x, 660)
    ctx.fillStyle = INK_SOFT
    ctx.font = `700 26px ${FONT}`
    ctx.fillText(label!, x, 726)
    if (index > 0) {
      ctx.fillStyle = '#8a623266'
      ctx.fillRect(48 + third * index - 2, 596, 4, 144)
    }
  })

  // The stamp, tilted.
  ctx.save()
  ctx.translate(mid, 820)
  ctx.rotate((-7 * Math.PI) / 180)
  ctx.font = `700 40px ${FONT}`
  const stamp = headsLine(data.trophies).toUpperCase()
  const width = ctx.measureText(stamp).width + 40
  ctx.strokeStyle = RED
  ctx.lineWidth = 6
  ctx.strokeRect(-width / 2, -40, width, 64)
  ctx.fillStyle = RED
  ctx.textBaseline = 'middle'
  ctx.fillText(stamp, 0, -6)
  ctx.restore()

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = INK_SOFT
  ctx.font = `700 28px ${FONT}`
  ctx.fillText('DungeonMaster · JetBrains booth quest', mid, CARD_HEIGHT - 72)
}

/** The card as a PNG file. */
export function cardFile(canvas: HTMLCanvasElement, username: string): Promise<File | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? new File([blob], `${username.replace(/[^\w-]+/g, '_') || 'player'}-trophies.png`, { type: 'image/png' }) : null), 'image/png')
  })
}

/** Saves a file through a download link. */
export function download(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Shares the file through the phone's share sheet where it can take files; downloads it otherwise. Says which happened. */
export async function shareOrDownload(file: File): Promise<'shared' | 'saved' | 'cancelled'> {
  const payload = { files: [file], title: 'My trophies' }
  if (typeof navigator.share === 'function' && navigator.canShare?.(payload)) {
    try {
      await navigator.share(payload)
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  download(file)
  return 'saved'
}
