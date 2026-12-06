/**
 * Builds presentation-ready export images on an offscreen canvas at the
 * photograph's native resolution (never a screenshot of the page).
 */
import type { Combination, Surface } from '../types'
import { selectionInfo, SURFACE_LABEL } from './selectionInfo'
import { create2dCanvas } from './assetLoader'
import type { ExportFormat } from './filenameUtils'

export const EXPORT_DISCLAIMER =
  'Digital color simulation. Actual paint appearance may vary depending on lighting, surface materials and paint finish.'

const FONT = '"Inter", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif'
const INK = '#111827'
const MUTED = '#4B5563'
const LINE = '#E5E7EB'

function toCanvas(img: ImageData): HTMLCanvasElement {
  const { canvas, ctx } = create2dCanvas(img.width, img.height)
  ctx.putImageData(img, 0, 0)
  return canvas
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Draws "WALLS / swatch / name / code" block. Returns its height. */
function drawColorBlock(ctx: CanvasRenderingContext2D, surface: Surface, combo: Combination, x: number, y: number, maxW: number, scale = 1): number {
  const info = selectionInfo(combo[surface], surface)
  const sw = Math.round(112 * scale)
  roundRect(ctx, x, y, sw, sw, 12 * scale)
  ctx.fillStyle = info.hex
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(17,24,39,0.18)'
  ctx.stroke()
  if (info.isOriginal) {
    // diagonal hatching marks "existing paint" so it is not mistaken for a paint chip
    ctx.save()
    roundRect(ctx, x, y, sw, sw, 12 * scale)
    ctx.clip()
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 3 * scale
    for (let d = -sw; d < sw * 2; d += 16 * scale) {
      ctx.beginPath()
      ctx.moveTo(x + d, y)
      ctx.lineTo(x + d - sw, y + sw)
      ctx.stroke()
    }
    ctx.restore()
  }
  const tx = x + sw + Math.round(28 * scale)
  const tw = maxW - (tx - x)
  ctx.fillStyle = MUTED
  ctx.font = `600 ${Math.round(22 * scale)}px ${FONT}`
  ctx.textBaseline = 'top'
  ctx.fillText(SURFACE_LABEL[surface].toUpperCase(), tx, y + 4 * scale, tw)
  ctx.fillStyle = INK
  ctx.font = `700 ${Math.round(38 * scale)}px ${FONT}`
  ctx.fillText(info.name, tx, y + 36 * scale, tw)
  ctx.fillStyle = MUTED
  ctx.font = `500 ${Math.round(26 * scale)}px ${FONT}`
  ctx.fillText(info.isOriginal ? 'Existing paint (unchanged)' : `${info.code} · HGTV Home by Sherwin-Williams`, tx, y + 84 * scale, tw)
  return sw
}

export interface SingleExportOptions {
  image: ImageData
  combo: Combination
  includeInfo: boolean
}

export function composeSingleExport({ image, combo, includeInfo }: SingleExportOptions): HTMLCanvasElement {
  if (!includeInfo) return toCanvas(image)
  const W = image.width
  const pad = 48
  const headerH = 112
  const footerH = 250
  const { canvas, ctx } = create2dCanvas(W, headerH + image.height + footerH)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = INK
  ctx.textBaseline = 'middle'
  ctx.font = `700 46px ${FONT}`
  ctx.fillText('Proposed Exterior Color Scheme', pad, headerH / 2 + 2, W - pad * 2)

  ctx.drawImage(toCanvas(image), 0, headerH)

  const fy = headerH + image.height
  const colW = (W - pad * 3) / 2
  drawColorBlock(ctx, 'walls', combo, pad, fy + 40, colW)
  drawColorBlock(ctx, 'siding', combo, pad * 2 + colW, fy + 40, colW)
  ctx.fillStyle = LINE
  ctx.fillRect(pad + colW + pad / 2 - 1, fy + 36, 2, 120)

  ctx.fillStyle = MUTED
  ctx.font = `400 20px ${FONT}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(EXPORT_DISCLAIMER, pad, fy + footerH - 30, W - pad * 2)
  return canvas
}

export interface ComparisonExportOptions {
  a: { image: ImageData; combo: Combination; label: string }
  b: { image: ImageData; combo: Combination; label: string }
}

export function composeComparisonExport({ a, b }: ComparisonExportOptions): HTMLCanvasElement {
  const pw = a.image.width
  const ph = a.image.height
  const pad = 48
  const gap = 48
  const headerH = 112
  const labelH = 64
  const infoH = 300
  const footH = 80
  const W = pad * 2 + pw * 2 + gap
  const H = headerH + labelH + ph + infoH + footH
  const { canvas, ctx } = create2dCanvas(W, H)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = INK
  ctx.textBaseline = 'middle'
  ctx.font = `700 46px ${FONT}`
  ctx.fillText('Exterior Color Scheme Comparison', pad, headerH / 2 + 2, W - pad * 2)

  ;[a, b].forEach((side, i) => {
    const x = pad + i * (pw + gap)
    ctx.fillStyle = INK
    ctx.font = `700 32px ${FONT}`
    ctx.textBaseline = 'middle'
    ctx.fillText(side.label, x, headerH + labelH / 2 - 6, pw)
    ctx.drawImage(toCanvas(side.image), x, headerH + labelH)
    const iy = headerH + labelH + ph + 36
    drawColorBlock(ctx, 'walls', side.combo, x, iy, pw)
    drawColorBlock(ctx, 'siding', side.combo, x, iy + 136, pw)
  })

  ctx.fillStyle = MUTED
  ctx.font = `400 22px ${FONT}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(EXPORT_DISCLAIMER, pad, H - 34, W - pad * 2)
  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('The image could not be created.'))),
        format === 'png' ? 'image/png' : 'image/jpeg',
        format === 'jpg' ? 0.92 : undefined,
      )
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)))
    }
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
