/**
 * Development helper: renders test combinations with the real engine in Node
 * so they can be inspected as PNG files.
 *
 *   npx tsx tools/render-samples.ts <outDir> [walls:siding ...]
 *
 * Default combinations are the six from the project brief.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PNG } from 'pngjs'
import { DEFAULT_RENDER_CONFIG } from '../src/data/renderConfig'
import { prepareScene, renderCombination } from '../src/utils/recolorImage'
import { findPaint } from '../src/data/paintColors'

const root = resolve(import.meta.dirname, '..')
const load = (f: string) => PNG.sync.read(readFileSync(join(root, 'public/assets', f)))
const photo = load('mockup-template.png')
const walls = load('walls-mask.png')
const siding = load('siding-mask.png')

const outDir = process.argv[2] ?? 'render-out'
mkdirSync(outDir, { recursive: true })
const combos = process.argv.slice(3).length
  ? process.argv.slice(3).map((s) => s.split(':'))
  : [
      ['7037', '6249'],
      ['7555', '6241'],
      ['6127', '6185'],
      ['6190', '7664'],
      ['6120', '6220'],
      ['6249', '7555'],
    ]

const t0 = performance.now()
const scene = prepareScene(
  { width: photo.width, height: photo.height, data: photo.data },
  { width: walls.width, height: walls.height, data: walls.data },
  { width: siding.width, height: siding.height, data: siding.data },
  DEFAULT_RENDER_CONFIG,
)
console.log(`prepare ${(performance.now() - t0).toFixed(0)} ms, masked px ${scene.idx.length}`)
console.log(JSON.stringify(scene.stats.map((s) => ({ w: [s.walls.p50, s.walls.p90], s: [s.siding.p50, s.siding.p90] }))))

for (const [w, s] of combos) {
  const t1 = performance.now()
  const data = renderCombination(scene, { walls: w, siding: s }, DEFAULT_RENDER_CONFIG)
  const ms = performance.now() - t1
  const png = new PNG({ width: scene.width, height: scene.height })
  png.data = Buffer.from(data.buffer)
  const name = `${w}-${findPaint(w)?.name ?? 'Original'}_${s}-${findPaint(s)?.name ?? 'Original'}`.replace(/\s+/g, '-')
  writeFileSync(join(outDir, `${name}.png`), PNG.sync.write(png))
  console.log(`${name}: ${ms.toFixed(1)} ms`)
}
