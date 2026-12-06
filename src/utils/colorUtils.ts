/** sRGB <-> linear-light helpers shared by the renderer, export and UI. */

export function srgbToLinear(v: number): number {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

export function linearToSrgb(v: number): number {
  const c = v <= 0 ? 0 : v >= 1 ? 1 : v
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
  return Math.round(s * 255)
}

/** 256-entry table: 8-bit sRGB -> linear. */
export const SRGB_TO_LINEAR: Float32Array = (() => {
  const t = new Float32Array(256)
  for (let i = 0; i < 256; i++) t[i] = srgbToLinear(i)
  return t
})()

const LUT_SIZE = 4096
/** Linear (0..1, quantised to 4096 steps) -> 8-bit sRGB. */
export const LINEAR_TO_SRGB: Uint8Array = (() => {
  const t = new Uint8Array(LUT_SIZE + 1)
  for (let i = 0; i <= LUT_SIZE; i++) t[i] = linearToSrgb(i / LUT_SIZE)
  return t
})()

export function encodeLinear(v: number): number {
  if (v <= 0) return 0
  if (v >= 1) return 255
  return LINEAR_TO_SRGB[(v * LUT_SIZE + 0.5) | 0]
}

export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`Invalid hex color: ${hex}`)
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** Pick black or white text for a swatch background (WCAG relative luminance). */
export function readableTextColor(hex: string): '#111827' | '#FFFFFF' {
  const [r, g, b] = hexToRgb(hex)
  const L = luminance(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b))
  return L > 0.3 ? '#111827' : '#FFFFFF'
}
