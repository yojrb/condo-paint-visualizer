import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Combination } from '../types'
import type { RenderConfig } from '../data/renderConfig'
import { loadAssets, AssetError, create2dCanvas, type LoadedAssets } from '../utils/assetLoader'
import { prepareScene, renderCombination, type Scene } from '../utils/recolorImage'
import { MaskError, detectOverlap, toGray, type OverlapReport } from '../utils/maskUtils'
import { comboKey } from '../utils/urlState'

export type RendererStatus = 'loading' | 'ready' | 'error'

export interface RendererError {
  message: string
  detail: string
}

export interface PaintRenderer {
  status: RendererStatus
  error: RendererError | null
  scene: Scene | null
  assets: LoadedAssets | null
  overlap: OverlapReport | null
  /** Full-resolution render (cached). */
  render: (combo: Combination) => ImageData | null
  /** Small JPEG data-URL preview (cached). */
  thumbnail: (combo: Combination) => string | null
  /** Bumps whenever renders may have changed (config edits). */
  version: number
}

const MAX_RENDER_CACHE = 6
let storeCounter = 0

export function usePaintRenderer(config: RenderConfig): PaintRenderer {
  const [assets, setAssets] = useState<LoadedAssets | null>(null)
  const [error, setError] = useState<RendererError | null>(null)

  useEffect(() => {
    let alive = true
    loadAssets()
      .then((a) => alive && setAssets(a))
      .catch((e: unknown) => {
        if (!alive) return
        if (e instanceof AssetError) setError({ message: e.message, detail: e.detail })
        else setError({ message: 'The building photographs could not be loaded.', detail: String(e) })
      })
    return () => {
      alive = false
    }
  }, [])

  // Scene preparation only depends on geometry settings, not on calibration.
  const geometryKey = JSON.stringify({ r: config.lightingRadius, p: config.panels })
  const prepared = useMemo((): { scene: Scene | null; overlap: OverlapReport | null; err: RendererError | null } => {
    if (!assets) return { scene: null, overlap: null, err: null }
    try {
      const geo = JSON.parse(geometryKey) as { r: number; p: RenderConfig['panels'] }
      const scene = prepareScene(assets.photo, assets.walls, assets.siding, { ...config, lightingRadius: geo.r, panels: geo.p })
      const overlap = detectOverlap(toGray(assets.walls), toGray(assets.siding))
      return { scene, overlap, err: null }
    } catch (e) {
      if (e instanceof MaskError) return { scene: null, overlap: null, err: { message: e.message, detail: e.detail } }
      return { scene: null, overlap: null, err: { message: 'The paint preview could not be prepared.', detail: String(e) } }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, geometryKey])

  // A fresh cache (and version number) for every scene / calibration change,
  // so stale renders can never be shown after a debug calibration edit.
  const calibrationKey = JSON.stringify(config.calibration)
  const store = useMemo(
    () => ({
      version: ++storeCounter,
      config: { ...config, calibration: JSON.parse(calibrationKey) as RenderConfig['calibration'] },
      renders: new Map<string, ImageData>(),
      thumbs: new Map<string, string>(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prepared.scene, calibrationKey],
  )
  const version = store.version

  const render = useCallback(
    (combo: Combination): ImageData | null => {
      const scene = prepared.scene
      if (!scene) return null
      const key = comboKey(combo)
      const hit = store.renders.get(key)
      if (hit) {
        store.renders.delete(key)
        store.renders.set(key, hit)
        return hit
      }
      const data = renderCombination(scene, combo, store.config)
      const img = new ImageData(data as Uint8ClampedArray<ArrayBuffer>, scene.width, scene.height)
      store.renders.set(key, img)
      while (store.renders.size > MAX_RENDER_CACHE) store.renders.delete(store.renders.keys().next().value as string)
      return img
    },
    [prepared.scene, store],
  )

  const thumbnail = useCallback(
    (combo: Combination): string | null => {
      const key = comboKey(combo)
      const hit = store.thumbs.get(key)
      if (hit) return hit
      const img = render(combo)
      if (!img) return null
      try {
        const { canvas: full, ctx: fctx } = create2dCanvas(img.width, img.height)
        fctx.putImageData(img, 0, 0)
        const tw = 480
        const th = Math.round((img.height / img.width) * tw)
        const { canvas, ctx } = create2dCanvas(tw, th)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(full, 0, 0, tw, th)
        const url = canvas.toDataURL('image/jpeg', 0.82)
        store.thumbs.set(key, url)
        return url
      } catch {
        return null
      }
    },
    [render, store],
  )

  const err = error ?? prepared.err
  return {
    status: err ? 'error' : prepared.scene ? 'ready' : 'loading',
    error: err,
    scene: prepared.scene,
    assets,
    overlap: prepared.overlap,
    render,
    thumbnail,
    version,
  }
}
