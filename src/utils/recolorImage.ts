/**
 * Photographic recolouring engine.
 *
 * Model: every masked pixel of the original photo is decomposed (in linear
 * light) into
 *
 *     pixel = albedo(existing paint) × lighting × detail × light-colour
 *
 * - lighting  : large-scale illumination, the luminance low-passed within
 *               the surface (normalised convolution), divided by the surface's
 *               calibrated reference luminance
 *  - detail   : fine texture = luminance / low-passed luminance (siding
 *               grooves, stucco grain, small shadows)
 *  - light colour: the pixel's chromaticity relative to the surface's average
 *               chromaticity (e.g. blue skylight in shade). The average paint
 *               hue itself is divided out, so the old blue-gray never leaks
 *               into a new beige.
 *
 * The new paint then replaces the albedo:
 *
 *     result = paint(linear) × lighting × detail × light-colour^k
 *
 * followed by a soft highlight roll-off and blending with the untouched
 * original by mask coverage. Only luminance *ratios* are used, so a dark paint
 * on the bright white walls really becomes dark, and a light paint on the
 * mid-gray siding really becomes light. Pixels with zero coverage are copied
 * byte-for-byte from the original photo.
 *
 * The same function renders the on-screen preview, thumbnails and exports.
 */
import type { Combination, Surface } from '../types'
import type { RenderConfig, SurfaceCalibration } from '../data/renderConfig'
import { findPaint } from '../data/paintColors'
import { SRGB_TO_LINEAR, encodeLinear } from './colorUtils'
import { normaliseMasks, toGray, validateDimensions, type MaskInput } from './maskUtils'

const KR = 0.2126
const KG = 0.7152
const KB = 0.0722
const NO_PANEL = 255
const SURFACES: Surface[] = ['walls', 'siding']

export interface SurfaceStats {
  pixels: number
  /** mean linear RGB and luminance of fully covered pixels */
  mean: [number, number, number]
  meanY: number
  p50: number
  p75: number
  p90: number
}

export interface Scene {
  width: number
  height: number
  /** Untouched original RGBA pixels. */
  original: Uint8ClampedArray
  /** Indices of pixels covered by either mask. */
  idx: Uint32Array
  wa: Float32Array
  sa: Float32Array
  panel: Uint8Array
  /** Linear RGB of each masked pixel (3 per pixel). */
  lin: Float32Array
  Y: Float32Array
  lowW: Float32Array
  lowS: Float32Array
  panelIds: string[]
  /** stats[panelIndex][surface] */
  stats: Record<Surface, SurfaceStats>[]
}

export interface PhotoInput {
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

/** Separable box blur (applied twice by the caller ≈ Gaussian). */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const d = 2 * r + 1
  for (let y = 0; y < h; y++) {
    const row = y * w
    let acc = 0
    for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))]
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / d
      const add = Math.min(w - 1, x + r + 1)
      const sub = Math.max(0, x - r)
      acc += src[row + add] - src[row + sub]
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / d
      const add = Math.min(h - 1, y + r + 1)
      const sub = Math.max(0, y - r)
      acc += tmp[add * w + x] - tmp[sub * w + x]
    }
  }
  return out
}

function percentile(sorted: Float32Array, p: number): number {
  if (sorted.length === 0) return 0
  return sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))]
}

export function prepareScene(photo: PhotoInput, wallsMask: MaskInput, sidingMask: MaskInput, config: RenderConfig): Scene {
  const { width, height } = photo
  validateDimensions(photo, { 'Wall mask': wallsMask, 'Siding mask': sidingMask })
  if (photo.data.length !== width * height * 4) throw new Error('Photo buffer has unexpected length')

  const wallsGray = toGray(wallsMask)
  const sidingGray = toGray(sidingMask)
  const { w: wFull, s: sFull } = normaliseMasks(wallsGray, sidingGray)
  const n = width * height
  const original = new Uint8ClampedArray(photo.data)

  // full-size luminance (needed for the low-pass filter)
  const Yfull = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const o = i * 4
    Yfull[i] = KR * SRGB_TO_LINEAR[original[o]] + KG * SRGB_TO_LINEAR[original[o + 1]] + KB * SRGB_TO_LINEAR[original[o + 2]]
  }

  // panel lookup
  const panelOf = new Uint8Array(n).fill(NO_PANEL)
  config.panels.forEach((p, pi) => {
    for (let y = Math.max(0, p.y0); y < Math.min(height, p.y1); y++)
      for (let x = Math.max(0, p.x0); x < Math.min(width, p.x1); x++) panelOf[y * width + x] = pi
  })

  // low-pass lighting per surface via normalised convolution (so lighting is
  // estimated only from pixels of the same surface — windows and trees next
  // to a wall do not darken it).
  const r = Math.max(1, Math.round(config.lightingRadius))
  const lowPass = (m: Float32Array) => {
    const ym = new Float32Array(n)
    for (let i = 0; i < n; i++) ym[i] = Yfull[i] * m[i]
    const num = boxBlur(boxBlur(ym, width, height, r), width, height, r)
    const den = boxBlur(boxBlur(m, width, height, r), width, height, r)
    for (let i = 0; i < n; i++) num[i] = den[i] > 1e-4 ? num[i] / den[i] : Yfull[i]
    return num
  }
  const lowWFull = lowPass(wFull)
  const lowSFull = lowPass(sFull)

  let count = 0
  for (let i = 0; i < n; i++) if (wFull[i] > 0 || sFull[i] > 0) count++
  const idx = new Uint32Array(count)
  const wa = new Float32Array(count)
  const sa = new Float32Array(count)
  const panel = new Uint8Array(count)
  const lin = new Float32Array(count * 3)
  const Y = new Float32Array(count)
  const lowW = new Float32Array(count)
  const lowS = new Float32Array(count)

  const P = config.panels.length
  const acc = Array.from({ length: P }, () => ({
    walls: { r: 0, g: 0, b: 0, y: 0, n: 0, ys: [] as number[] },
    siding: { r: 0, g: 0, b: 0, y: 0, n: 0, ys: [] as number[] },
  }))

  let k = 0
  for (let i = 0; i < n; i++) {
    if (!(wFull[i] > 0 || sFull[i] > 0)) continue
    const o = i * 4
    const lr = SRGB_TO_LINEAR[original[o]]
    const lg = SRGB_TO_LINEAR[original[o + 1]]
    const lb = SRGB_TO_LINEAR[original[o + 2]]
    idx[k] = i
    wa[k] = wFull[i]
    sa[k] = sFull[i]
    panel[k] = panelOf[i]
    lin[k * 3] = lr
    lin[k * 3 + 1] = lg
    lin[k * 3 + 2] = lb
    Y[k] = Yfull[i]
    lowW[k] = lowWFull[i]
    lowS[k] = lowSFull[i]
    const pi = panelOf[i]
    if (pi !== NO_PANEL) {
      for (const surf of SURFACES) {
        const a = surf === 'walls' ? wFull[i] : sFull[i]
        if (a >= 0.99) {
          const t = acc[pi][surf]
          t.r += lr
          t.g += lg
          t.b += lb
          t.y += Yfull[i]
          t.n++
          t.ys.push(Yfull[i])
        }
      }
    }
    k++
  }

  const stats = acc.map((pa) => {
    const out = {} as Record<Surface, SurfaceStats>
    for (const surf of SURFACES) {
      const t = pa[surf]
      const sorted = Float32Array.from(t.ys).sort()
      const nn = Math.max(1, t.n)
      out[surf] = {
        pixels: t.n,
        mean: [t.r / nn, t.g / nn, t.b / nn],
        meanY: t.y / nn,
        p50: percentile(sorted, 0.5),
        p75: percentile(sorted, 0.75),
        p90: percentile(sorted, 0.9),
      }
    }
    return out
  })

  return {
    width,
    height,
    original,
    idx,
    wa,
    sa,
    panel,
    lin,
    Y,
    lowW,
    lowS,
    panelIds: config.panels.map((p) => p.id),
    stats,
  }
}

interface PreparedSurface {
  cal: SurfaceCalibration
  /** target paint in linear RGB after colour-intensity adjustment */
  t: [number, number, number]
  /** inverse of the surface's mean chromaticity (to divide out the old paint hue) */
  inv: [number, number, number]
}

function targetLinear(hex: string, intensity: number): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const r = SRGB_TO_LINEAR[(n >> 16) & 255]
  const g = SRGB_TO_LINEAR[(n >> 8) & 255]
  const b = SRGB_TO_LINEAR[n & 255]
  if (intensity === 1) return [r, g, b]
  const y = KR * r + KG * g + KB * b
  return [y + (r - y) * intensity, y + (g - y) * intensity, y + (b - y) * intensity].map((v) => Math.max(0, v)) as [
    number,
    number,
    number,
  ]
}

function knee(v: number, k: number): number {
  if (v <= k) return v
  if (k >= 1) return Math.min(1, v)
  const span = 1 - k
  return k + span * (1 - Math.exp(-(v - k) / span))
}

/**
 * Render a combination into `out` (RGBA, same size as the scene).
 * "original" selections leave that surface's pixels untouched.
 */
export function renderCombination(
  scene: Scene,
  combo: Combination,
  config: RenderConfig,
  out: Uint8ClampedArray = new Uint8ClampedArray(scene.original.length),
): Uint8ClampedArray {
  out.set(scene.original)
  const wallPaint = combo.walls === 'original' ? undefined : findPaint(combo.walls)
  const sidingPaint = combo.siding === 'original' ? undefined : findPaint(combo.siding)
  if (!wallPaint && !sidingPaint) return out

  // per panel, per surface prepared parameters
  const prep: (Record<Surface, PreparedSurface | null>)[] = scene.panelIds.map((pid, pi) => {
    const res = {} as Record<Surface, PreparedSurface | null>
    for (const surf of SURFACES) {
      const paint = surf === 'walls' ? wallPaint : sidingPaint
      const cal = config.calibration[pid]?.[surf]
      if (!paint || !cal) {
        res[surf] = null
        continue
      }
      const st = scene.stats[pi][surf]
      const my = Math.max(1e-4, st.meanY)
      // chromaticity of the existing paint (relative to its luminance)
      const cr = st.mean[0] / my || 1
      const cg = st.mean[1] / my || 1
      const cb = st.mean[2] / my || 1
      res[surf] = { cal, t: targetLinear(paint.hex, cal.colorIntensity), inv: [1 / cr, 1 / cg, 1 / cb] }
    }
    return res
  })

  const { idx, wa, sa, panel, lin, Y, lowW, lowS } = scene
  for (let k = 0; k < idx.length; k++) {
    const pi = panel[k]
    if (pi === NO_PANEL) continue
    const pp = prep[pi]
    const aW = pp.walls ? wa[k] : 0
    const aS = pp.siding ? sa[k] : 0
    if (aW === 0 && aS === 0) continue

    const lr = lin[k * 3]
    const lg = lin[k * 3 + 1]
    const lb = lin[k * 3 + 2]
    const keep = 1 - aW - aS
    let R = lr * keep
    let G = lg * keep
    let B = lb * keep
    const y = Math.max(1e-5, Y[k])

    for (let s = 0; s < 2; s++) {
      const a = s === 0 ? aW : aS
      if (a === 0) continue
      const ps = (s === 0 ? pp.walls : pp.siding) as PreparedSurface
      const c = ps.cal
      const low = Math.max(1e-5, s === 0 ? lowW[k] : lowS[k])
      const sl = low / c.referenceLuminance
      const lighting = Math.pow(sl, c.contrast * (sl < 1 ? c.shadowPreservation : c.highlightPreservation))
      const detail = c.textureStrength === 1 ? y / low : Math.pow(y / low, c.textureStrength)
      const shade = lighting * detail * c.brightness

      // local light colour relative to the surface's average (old paint hue removed)
      let tr = 1
      let tg = 1
      let tb = 1
      if (c.tintPreservation > 0) {
        tr = Math.pow(Math.max(1e-3, (lr / y) * ps.inv[0]), c.tintPreservation)
        tg = Math.pow(Math.max(1e-3, (lg / y) * ps.inv[1]), c.tintPreservation)
        tb = Math.pow(Math.max(1e-3, (lb / y) * ps.inv[2]), c.tintPreservation)
        const tl = KR * tr + KG * tg + KB * tb
        tr /= tl
        tg /= tl
        tb /= tl
      }
      const kn = c.highlightCompression
      R += a * knee(ps.t[0] * shade * tr, kn)
      G += a * knee(ps.t[1] * shade * tg, kn)
      B += a * knee(ps.t[2] * shade * tb, kn)
    }

    const o = idx[k] * 4
    out[o] = encodeLinear(R)
    out[o + 1] = encodeLinear(G)
    out[o + 2] = encodeLinear(B)
  }
  return out
}
