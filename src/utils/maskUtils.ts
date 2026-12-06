/** Mask validation, overlap detection and normalisation. */

export interface MaskInput {
  width: number
  height: number
  /** One byte per pixel (0..255) or RGBA data (red channel is used). */
  data: Uint8Array | Uint8ClampedArray
}

export class MaskError extends Error {
  readonly detail: string
  constructor(message: string, detail: string) {
    super(message)
    this.name = 'MaskError'
    this.detail = detail
  }
}

export function validateDimensions(
  photo: { width: number; height: number },
  masks: Record<string, { width: number; height: number }>,
): void {
  for (const [name, m] of Object.entries(masks)) {
    if (m.width !== photo.width || m.height !== photo.height) {
      throw new MaskError(
        'The building surface data does not match the photograph.',
        `${name} is ${m.width}×${m.height}, photograph is ${photo.width}×${photo.height}`,
      )
    }
  }
}

/** Extract a single-channel 0..255 mask from RGBA or gray data. */
export function toGray(m: MaskInput): Uint8Array {
  const n = m.width * m.height
  if (m.data.length === n) return Uint8Array.from(m.data)
  if (m.data.length === n * 4) {
    const out = new Uint8Array(n)
    for (let i = 0; i < n; i++) out[i] = m.data[i * 4]
    return out
  }
  throw new MaskError('The building surface data could not be read.', `unexpected mask buffer length ${m.data.length}`)
}

export interface OverlapReport {
  /** Pixels where both masks are > 0. */
  overlapping: number
  /** Pixels where walls + siding > 255 (would be painted more than once). */
  oversubscribed: number
  /** Pixels where both masks are ≥ 50 %. */
  conflicting: number
}

export function detectOverlap(walls: Uint8Array, siding: Uint8Array): OverlapReport {
  let overlapping = 0
  let oversubscribed = 0
  let conflicting = 0
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i]
    const s = siding[i]
    if (w && s) {
      overlapping++
      if (w + s > 255) oversubscribed++
      if (w >= 128 && s >= 128) conflicting++
    }
  }
  return { overlapping, oversubscribed, conflicting }
}

/**
 * Convert to coverage weights (0..1) and resolve overlap deterministically:
 * when walls + siding exceed 100 % both are scaled down proportionally, so
 * no pixel is ever painted more than once in total.
 */
export function normaliseMasks(walls: Uint8Array, siding: Uint8Array): { w: Float32Array; s: Float32Array } {
  const n = walls.length
  const w = new Float32Array(n)
  const s = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let a = walls[i] / 255
    let b = siding[i] / 255
    const t = a + b
    if (t > 1) {
      a /= t
      b /= t
    }
    w[i] = a
    s[i] = b
  }
  return { w, s }
}
