import { useEffect, useMemo, useRef, useState } from 'react'
import { Bug, Copy, Download, RotateCcw } from 'lucide-react'
import type { Surface } from '../types'
import { DEFAULT_RENDER_CONFIG, cloneConfig, type RenderConfig, type SurfaceCalibration } from '../data/renderConfig'
import type { LoadedAssets } from '../utils/assetLoader'
import { ASSET_BASE } from '../utils/assetLoader'
import type { OverlapReport } from '../utils/maskUtils'
import type { Scene } from '../utils/recolorImage'
import { copyText } from '../utils/share'
import type { RendererError } from '../hooks/usePaintRenderer'

type ViewMode = 'combined' | 'walls' | 'siding' | 'photo' | 'reference'

interface Props {
  assets: LoadedAssets | null
  scene: Scene | null
  overlap: OverlapReport | null
  error: RendererError | null
  config: RenderConfig
  onConfigChange: (c: RenderConfig) => void
}

const FIELDS: { key: keyof SurfaceCalibration; label: string; min: number; max: number; step: number }[] = [
  { key: 'referenceLuminance', label: 'Reference luminance', min: 0.05, max: 1, step: 0.005 },
  { key: 'brightness', label: 'Brightness compensation', min: 0.5, max: 1.5, step: 0.01 },
  { key: 'contrast', label: 'Contrast', min: 0.3, max: 2, step: 0.01 },
  { key: 'shadowPreservation', label: 'Shadow preservation', min: 0.3, max: 2, step: 0.01 },
  { key: 'highlightPreservation', label: 'Highlight preservation', min: 0.3, max: 2, step: 0.01 },
  { key: 'textureStrength', label: 'Texture strength', min: 0, max: 2, step: 0.01 },
  { key: 'colorIntensity', label: 'Color intensity', min: 0, max: 2, step: 0.01 },
  { key: 'tintPreservation', label: 'Light-tint preservation', min: 0, max: 1, step: 0.01 },
  { key: 'highlightCompression', label: 'Highlight compression knee', min: 0.5, max: 1, step: 0.01 },
]

export function MaskDebugView({ assets, scene, overlap, error, config, onConfigChange }: Props) {
  const [mode, setMode] = useState<ViewMode>('combined')
  const [opacity, setOpacity] = useState(0.55)
  const [showWalls, setShowWalls] = useState(true)
  const [showSiding, setShowSiding] = useState(true)
  const [showOverlap, setShowOverlap] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = canvas.current
    if (!c || !assets || mode === 'reference') return
    const { photo, walls, siding } = assets
    c.width = photo.width
    c.height = photo.height
    const out = new ImageData(photo.width, photo.height)
    const d = out.data
    const p = photo.data
    for (let i = 0; i < photo.width * photo.height; i++) {
      const o = i * 4
      const w = walls.data[o] / 255
      const s = siding.data[o] / 255
      let r = p[o]
      let g = p[o + 1]
      let b = p[o + 2]
      if (mode === 'walls' || mode === 'siding') {
        const v = (mode === 'walls' ? w : s) * 255
        r = g = b = v
      } else if (mode === 'combined') {
        if (showWalls && w > 0) {
          const a = w * opacity
          r = r * (1 - a) + 255 * a
          g = g * (1 - a) + 120 * a
          b = b * (1 - a)
        }
        if (showSiding && s > 0) {
          const a = s * opacity
          r = r * (1 - a)
          g = g * (1 - a) + 120 * a
          b = b * (1 - a) + 255 * a
        }
        if (showOverlap && w > 0 && s > 0) {
          r = 255
          g = 0
          b = 255
        }
      }
      d[o] = r
      d[o + 1] = g
      d[o + 2] = b
      d[o + 3] = 255
    }
    c.getContext('2d')?.putImageData(out, 0, 0)
  }, [assets, mode, opacity, showWalls, showSiding, showOverlap])

  const dims = useMemo(() => {
    if (!assets) return null
    const { photo, walls, siding } = assets
    const ok = [walls, siding].every((m) => m.width === photo.width && m.height === photo.height)
    return { ok, text: `photo ${photo.width}×${photo.height}, walls ${walls.width}×${walls.height}, siding ${siding.width}×${siding.height}` }
  }, [assets])

  const json = JSON.stringify(config, null, 2)
  const setCal = (panel: string, surface: Surface, key: keyof SurfaceCalibration, value: number) => {
    const next = cloneConfig(config)
    next.calibration[panel][surface][key] = value
    onConfigChange(next)
  }

  return (
    <section aria-labelledby="debug-heading" className="space-y-4 rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 p-4">
      <h2 id="debug-heading" className="flex items-center gap-2 text-xl font-semibold">
        <Bug className="size-5" aria-hidden /> Developer mask inspection
      </h2>
      <p className="text-sm text-stone-700">Diagnostic view enabled by <code>?debug=true</code>. Calibration edits apply live to the preview above and are not saved.</p>

      {error && (
        <pre className="overflow-auto rounded bg-red-100 p-3 text-xs text-red-900">
          {error.message}
          {'\n'}
          {error.detail}
        </pre>
      )}

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          View
          <select className="select !w-auto" value={mode} onChange={(e) => setMode(e.target.value as ViewMode)}>
            <option value="combined">Combined overlay</option>
            <option value="walls">Wall mask</option>
            <option value="siding">Siding mask</option>
            <option value="photo">Original photograph</option>
            <option value="reference">Supplied mask-preview.png</option>
          </select>
        </label>
        {mode === 'combined' && (
          <>
            <label className="flex items-center gap-2">
              Opacity
              <input type="range" min={0} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(+e.target.value)} />
              <span className="w-10 tabular-nums">{Math.round(opacity * 100)}%</span>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={showWalls} onChange={(e) => setShowWalls(e.target.checked)} /> Walls (orange)
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={showSiding} onChange={(e) => setShowSiding(e.target.checked)} /> Siding (blue)
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={showOverlap} onChange={(e) => setShowOverlap(e.target.checked)} /> Overlap (magenta)
            </label>
          </>
        )}
      </div>

      {mode === 'reference' ? (
        <img src={`${ASSET_BASE}mask-preview.png`} alt="Supplied mask preview (orange walls, blue siding)" className="w-full rounded" />
      ) : (
        <canvas ref={canvas} className="block h-auto w-full rounded bg-stone-200" aria-label="Mask inspection canvas" />
      )}

      <div className="grid gap-3 text-sm md:grid-cols-2">
        <div className="rounded-lg bg-white p-3">
          <h3 className="mb-1 font-semibold">Validation</h3>
          <ul className="space-y-1">
            <li>
              Dimensions: {dims ? (dims.ok ? '✔ match' : '✘ MISMATCH') : '…'} <span className="text-stone-500">{dims?.text}</span>
            </li>
            <li>
              Overlap: {overlap ? `${overlap.overlapping} px share both masks (soft edges), ${overlap.conflicting} px ≥50% in both, ${overlap.oversubscribed} px sum >100% (normalised)` : '…'}
            </li>
            <li>Masked pixels rendered: {scene ? scene.idx.length.toLocaleString() : '…'}</li>
          </ul>
        </div>
        <div className="rounded-lg bg-white p-3">
          <h3 className="mb-1 font-semibold">Measured surface luminance (linear)</h3>
          {scene && (
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-left text-stone-500">
                  <th>Panel / surface</th>
                  <th>px</th>
                  <th>p50</th>
                  <th>p75</th>
                  <th>p90</th>
                </tr>
              </thead>
              <tbody>
                {scene.stats.flatMap((st, i) =>
                  (['walls', 'siding'] as Surface[]).map((s) => (
                    <tr key={`${i}${s}`}>
                      <td>
                        {config.panels[i]?.id} {s}
                      </td>
                      <td>{st[s].pixels}</td>
                      <td>{st[s].p50.toFixed(3)}</td>
                      <td>{st[s].p75.toFixed(3)}</td>
                      <td>{st[s].p90.toFixed(3)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold">Rendering calibration</h3>
        <div className="grid gap-3 lg:grid-cols-3">
          {config.panels.map((panel) => (
            <div key={panel.id} className="rounded-lg bg-white p-3">
              <h4 className="mb-2 text-sm font-semibold">
                {panel.label} ({panel.id})
              </h4>
              {(['walls', 'siding'] as Surface[]).map((s) => (
                <fieldset key={s} className="mb-3">
                  <legend className="text-xs font-bold uppercase text-stone-500">{s}</legend>
                  {FIELDS.map((f) => {
                    const v = config.calibration[panel.id][s][f.key]
                    return (
                      <label key={f.key} className="grid grid-cols-[1fr_6rem_3.5rem] items-center gap-2 text-xs">
                        <span>{f.label}</span>
                        <input type="range" min={f.min} max={f.max} step={f.step} value={v} onChange={(e) => setCal(panel.id, s, f.key, +e.target.value)} />
                        <input
                          type="number"
                          min={f.min}
                          max={f.max}
                          step={f.step}
                          value={v}
                          onChange={(e) => Number.isFinite(+e.target.value) && setCal(panel.id, s, f.key, +e.target.value)}
                          className="w-full rounded border border-stone-300 px-1 tabular-nums"
                        />
                      </label>
                    )
                  })}
                </fieldset>
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => void copyText(json)}>
            <Copy className="size-4" aria-hidden /> Copy JSON
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const a = document.createElement('a')
              a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
              a.download = 'render-config.json'
              a.click()
            }}
          >
            <Download className="size-4" aria-hidden /> Download JSON
          </button>
          <button type="button" className="btn-secondary" onClick={() => onConfigChange(cloneConfig(DEFAULT_RENDER_CONFIG))}>
            <RotateCcw className="size-4" aria-hidden /> Reset to defaults
          </button>
        </div>
        <details className="rounded-lg bg-white p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Current configuration JSON</summary>
          <pre className="mt-2 max-h-80 overflow-auto">{json}</pre>
        </details>
      </div>
    </section>
  )
}
