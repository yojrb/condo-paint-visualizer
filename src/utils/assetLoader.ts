/** Browser-side loading of the bundled photo and masks. */

export const ASSET_BASE = `${import.meta.env.BASE_URL}assets/`

export const ASSETS = {
  photo: `${ASSET_BASE}mockup-template.png`,
  walls: `${ASSET_BASE}walls-mask.png`,
  siding: `${ASSET_BASE}siding-mask.png`,
} as const

export class AssetError extends Error {
  readonly detail: string
  constructor(message: string, detail: string) {
    super(message)
    this.name = 'AssetError'
    this.detail = detail
  }
}

export function create2dCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new AssetError('Your browser could not create an image canvas.', 'canvas.getContext("2d") returned null')
  return { canvas, ctx }
}

async function decode(url: string, label: string): Promise<ImageData> {
  let res: Response
  try {
    res = await fetch(url)
  } catch (e) {
    throw new AssetError(`The ${label} could not be downloaded.`, `${url}: ${String(e)}`)
  }
  if (!res.ok) throw new AssetError(`The ${label} could not be found.`, `${url}: HTTP ${res.status}`)
  const blob = await res.blob()
  let source: ImageBitmap | HTMLImageElement
  try {
    source = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  } catch {
    // older Safari: fall back to an <img>
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new AssetError(`The ${label} could not be decoded.`, `${url}: image decode failed`))
      img.src = URL.createObjectURL(blob)
    })
  }
  const w = source.width
  const h = source.height
  const { ctx } = create2dCanvas(w, h)
  ctx.drawImage(source, 0, 0)
  try {
    return ctx.getImageData(0, 0, w, h)
  } catch (e) {
    throw new AssetError(`The ${label} could not be read.`, `${url}: getImageData failed: ${String(e)}`)
  }
}

export interface LoadedAssets {
  photo: ImageData
  walls: ImageData
  siding: ImageData
}

let cache: Promise<LoadedAssets> | null = null

/** Downloads and decodes each asset once per page load. */
export function loadAssets(): Promise<LoadedAssets> {
  if (!cache) {
    cache = Promise.all([
      decode(ASSETS.photo, 'building photograph'),
      decode(ASSETS.walls, 'wall surface map'),
      decode(ASSETS.siding, 'siding surface map'),
    ]).then(([photo, walls, siding]) => ({ photo, walls, siding }))
    cache.catch(() => {
      cache = null
    })
  }
  return cache
}
