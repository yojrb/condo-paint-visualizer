import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_RENDER_CONFIG, type RenderConfig } from '../../src/data/renderConfig'
import { PAINT_COLORS } from '../../src/data/paintColors'
import { prepareScene, renderCombination, type Scene } from '../../src/utils/recolorImage'
import { MaskError, detectOverlap, normaliseMasks, toGray, validateDimensions } from '../../src/utils/maskUtils'
import { luminance, srgbToLinear } from '../../src/utils/colorUtils'

// ---------------------------------------------------------------- synthetic
function synthetic() {
  const width = 8
  const height = 4
  const photo = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const x = i % width
    // left half "white wall", right half "blue siding", with a darker texture row
    const shade = Math.floor(i / width) === 2 ? 0.7 : 1
    const rgb = x < 4 ? [225, 228, 232] : [140, 160, 185]
    photo.set([rgb[0] * shade, rgb[1] * shade, rgb[2] * shade, 255], i * 4)
  }
  const walls = new Uint8Array(width * height)
  const siding = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const x = i % width
    if (x >= 1 && x <= 2) walls[i] = 255
    if (x >= 5 && x <= 6) siding[i] = 255
    if (x === 3) walls[i] = 128 // antialiased edge
  }
  const config: RenderConfig = {
    ...DEFAULT_RENDER_CONFIG,
    width,
    height,
    lightingRadius: 1,
    panels: [{ id: 'p1', label: 't', x0: 0, y0: 0, x1: width, y1: height }],
    calibration: { p1: DEFAULT_RENDER_CONFIG.calibration.p1 },
  }
  const scene = prepareScene({ width, height, data: photo }, { width, height, data: walls }, { width, height, data: siding }, config)
  return { photo, walls, siding, scene, config, width, height }
}

const L = (d: Uint8ClampedArray, i: number) => luminance(srgbToLinear(d[i * 4]), srgbToLinear(d[i * 4 + 1]), srgbToLinear(d[i * 4 + 2]))

describe('mask utilities', () => {
  it('validates dimensions', () => {
    expect(() => validateDimensions({ width: 10, height: 10 }, { m: { width: 10, height: 10 } })).not.toThrow()
    expect(() => validateDimensions({ width: 10, height: 10 }, { m: { width: 10, height: 9 } })).toThrow(MaskError)
  })
  it('detects overlap and normalises so no pixel is painted twice', () => {
    const w = Uint8Array.from([255, 200, 0, 100])
    const s = Uint8Array.from([255, 100, 50, 0])
    expect(detectOverlap(w, s)).toEqual({ overlapping: 2, oversubscribed: 2, conflicting: 1 })
    const n = normaliseMasks(w, s)
    for (let i = 0; i < 4; i++) expect(n.w[i] + n.s[i]).toBeLessThanOrEqual(1 + 1e-6)
    expect(n.w[0]).toBeCloseTo(0.5)
    expect(n.s[2]).toBeCloseTo(50 / 255)
  })
  it('reads masks from RGBA or gray buffers', () => {
    expect(Array.from(toGray({ width: 2, height: 1, data: Uint8Array.from([9, 0, 0, 255, 7, 0, 0, 255]) }))).toEqual([9, 7])
    expect(Array.from(toGray({ width: 2, height: 1, data: Uint8Array.from([9, 7]) }))).toEqual([9, 7])
  })
})

describe('recoloring (synthetic)', () => {
  it('returns the original exactly when both surfaces are original', () => {
    const { scene, config, photo } = synthetic()
    expect(Array.from(renderCombination(scene, { walls: 'original', siding: 'original' }, config))).toEqual(Array.from(photo))
  })

  it('never touches unmasked pixels', () => {
    const { scene, config, photo, walls, siding, width, height } = synthetic()
    const out = renderCombination(scene, { walls: '6249', siding: '7555' }, config)
    for (let i = 0; i < width * height; i++) {
      if (walls[i] === 0 && siding[i] === 0) expect(Array.from(out.slice(i * 4, i * 4 + 4))).toEqual(Array.from(photo.slice(i * 4, i * 4 + 4)))
    }
  })

  it('changes walls and siding independently', () => {
    const { scene, config, photo } = synthetic()
    const onlyWalls = renderCombination(scene, { walls: '6249', siding: 'original' }, config)
    const wallPx = 1 * 8 + 1
    const sidingPx = 1 * 8 + 5
    expect(onlyWalls[wallPx * 4]).not.toBe(photo[wallPx * 4])
    expect(Array.from(onlyWalls.slice(sidingPx * 4, sidingPx * 4 + 4))).toEqual(Array.from(photo.slice(sidingPx * 4, sidingPx * 4 + 4)))
  })

  it('darkens white walls for a dark paint and lightens siding for a light paint', () => {
    const { scene, config, photo } = synthetic()
    const out = renderCombination(scene, { walls: '6249', siding: '7555' }, config)
    const wallPx = 1 * 8 + 1
    const sidingPx = 1 * 8 + 5
    expect(L(out, wallPx)).toBeLessThan(L(photo, wallPx) * 0.5)
    expect(L(out, sidingPx)).toBeGreaterThan(L(photo, sidingPx) * 1.5)
  })

  it('removes the old blue hue: beige paint on blue siding is warm (R > B)', () => {
    const { scene, config } = synthetic()
    const out = renderCombination(scene, { walls: 'original', siding: '7037' }, config)
    const p = (1 * 8 + 5) * 4
    expect(out[p]).toBeGreaterThan(out[p + 2])
  })

  it('preserves shading/texture: the darker row stays darker after recoloring', () => {
    const { scene, config } = synthetic()
    const out = renderCombination(scene, { walls: '7037', siding: '6185' }, config)
    expect(L(out, 2 * 8 + 1)).toBeLessThan(L(out, 1 * 8 + 1) * 0.85)
    expect(L(out, 2 * 8 + 5)).toBeLessThan(L(out, 1 * 8 + 5) * 0.85)
  })

  it('blends partially covered pixels between original and paint', () => {
    const { scene, config, photo } = synthetic()
    const full = renderCombination(scene, { walls: '6249', siding: 'original' }, config)
    const edge = 1 * 8 + 3
    const inner = 1 * 8 + 2
    expect(L(full, edge)).toBeLessThan(L(photo, edge))
    expect(L(full, edge)).toBeGreaterThan(L(full, inner))
  })

  it('always renders from the original (repeat renders are identical)', () => {
    const { scene, config } = synthetic()
    const a = renderCombination(scene, { walls: '6249', siding: '7555' }, config)
    renderCombination(scene, { walls: '6127', siding: '6241' }, config)
    const b = renderCombination(scene, { walls: '6249', siding: '7555' }, config)
    expect(Array.from(a)).toEqual(Array.from(b))
  })
})

// ---------------------------------------------------------------- real assets
describe('recoloring the supplied photographs', () => {
  const read = (f: string) => PNG.sync.read(readFileSync(join(__dirname, '../../public/assets', f)))
  let photo: PNG
  let walls: PNG
  let siding: PNG
  let scene: Scene
  let masked: Uint8Array

  beforeAll(() => {
    photo = read('mockup-template.png')
    walls = read('walls-mask.png')
    siding = read('siding-mask.png')
    scene = prepareScene(photo, walls, siding, DEFAULT_RENDER_CONFIG)
    masked = new Uint8Array(photo.width * photo.height)
    for (let i = 0; i < masked.length; i++) masked[i] = walls.data[i * 4] > 0 || siding.data[i * 4] > 0 ? 1 : 0
  })

  it('has assets of the expected size with no conflicting overlap', () => {
    expect([photo.width, photo.height]).toEqual([1280, 960])
    expect([walls.width, walls.height, siding.width, siding.height]).toEqual([1280, 960, 1280, 960])
    const o = detectOverlap(toGray(walls), toGray(siding))
    expect(o.conflicting).toBe(0)
    expect(o.oversubscribed).toBe(0)
  })

  it('renders all 225 paint combinations (plus original options) leaving unmasked pixels byte-identical', () => {
    const ids = ['original', ...PAINT_COLORS.map((p) => p.id)]
    const out = new Uint8ClampedArray(photo.data.length)
    let combos = 0
    for (const w of ids) {
      for (const s of ids) {
        renderCombination(scene, { walls: w, siding: s }, DEFAULT_RENDER_CONFIG, out)
        combos++
        // full unmasked-pixel check on a sample of combinations, spot check on the rest
        const full = (w === ids[1] && s === ids[13]) || (w === 'original' && s === ids[5])
        const step = full ? 1 : 997
        for (let i = 0; i < masked.length; i += step) {
          if (!masked[i]) {
            const o = i * 4
            if (out[o] !== photo.data[o] || out[o + 1] !== photo.data[o + 1] || out[o + 2] !== photo.data[o + 2]) throw new Error(`pixel ${i} changed for ${w}/${s}`)
          }
        }
      }
    }
    expect(combos).toBe(256)
  })

  it('renders each paint close to its catalogue color on sunlit walls of photo 1', () => {
    // a sunlit, untextured patch of wall in the top-left photo
    const x0 = 300
    const y0 = 150
    for (const p of PAINT_COLORS) {
      const out = renderCombination(scene, { walls: p.id, siding: 'original' }, DEFAULT_RENDER_CONFIG)
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let y = y0; y < y0 + 20; y++)
        for (let x = x0; x < x0 + 60; x++) {
          const o = (y * 1280 + x) * 4
          r += out[o]
          g += out[o + 1]
          b += out[o + 2]
          n++
        }
      const diff = Math.max(Math.abs(r / n - p.rgb[0]), Math.abs(g / n - p.rgb[1]), Math.abs(b / n - p.rgb[2]))
      expect(diff, p.name).toBeLessThan(14)
    }
  })
})
