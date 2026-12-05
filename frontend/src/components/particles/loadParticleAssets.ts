import { type EffectsFile, parseEffectsFile } from './effects.ts'

export interface ParticleAssets {
  effects: EffectsFile['effects']
  textures: Record<string, CanvasImageSource>
}

export interface LoadOptions {
  baseUrl?: string
  fetchFile?: (url: string) => Promise<Response>
  loadImage?: (url: string) => Promise<CanvasImageSource>
}

function loadImageElement(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${url}`))
    image.src = url
  })
}

export async function loadParticleAssets({
  baseUrl = `${import.meta.env.BASE_URL}assets/particles/`,
  fetchFile = (url) => fetch(url),
  loadImage = loadImageElement,
}: LoadOptions = {}): Promise<ParticleAssets> {
  const response = await fetchFile(`${baseUrl}effects.json`)
  if (!response.ok) throw new Error(`Could not load particle effects: HTTP ${response.status}`)
  const file = parseEffectsFile(await response.json())

  const textures: ParticleAssets['textures'] = {}
  await Promise.all(
    Object.entries(file.textures).map(async ([name, path]) => {
      try {
        textures[name] = await loadImage(baseUrl + path)
      } catch (error) {
        // The renderer draws a square in its place.
        console.warn(error)
      }
    }),
  )

  return { effects: file.effects, textures }
}
