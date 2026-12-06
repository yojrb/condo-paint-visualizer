import type { Surface } from '../types'

/**
 * Centralised rendering calibration. Values were tuned by visually inspecting
 * the six test combinations from the project brief on all three photographs.
 * The debug view (?debug=true) can edit these live and export them as JSON to
 * paste back here.
 */
export interface SurfaceCalibration {
  /**
   * Linear-light luminance (0..1) at which a pixel of this surface shows the
   * paint swatch at its exact catalogue value. Roughly "how bright the
   * existing paint looks in direct sun in this photo".
   */
  referenceLuminance: number
  /** Overall multiplier on the rendered paint (1 = none). */
  brightness: number
  /** Exponent on large-scale lighting variation (1 = as photographed). */
  contrast: number
  /** Exponent applied to shadows (lighting < reference). >1 deepens, <1 lifts. */
  shadowPreservation: number
  /** Exponent applied to highlights (lighting > reference). */
  highlightPreservation: number
  /** Exponent on fine detail (siding grooves, stucco texture). 1 = as photographed. */
  textureStrength: number
  /** Chroma multiplier for the target paint (1 = catalogue value). */
  colorIntensity: number
  /** How much of the local light colour (e.g. blue skylight in shade) to keep, 0..1. */
  tintPreservation: number
  /** Linear value above which highlights roll off smoothly instead of clipping (0..1). */
  highlightCompression: number
}

export interface PanelRect {
  id: string
  label: string
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface RenderConfig {
  /** Expected source size; masks and photo must match. */
  width: number
  height: number
  /** Radius (px) of the low-pass filter separating lighting from texture. */
  lightingRadius: number
  panels: PanelRect[]
  /** calibration[panelId][surface] */
  calibration: Record<string, Record<Surface, SurfaceCalibration>>
}

const base: Omit<SurfaceCalibration, 'referenceLuminance'> = {
  brightness: 1,
  contrast: 1,
  shadowPreservation: 1,
  highlightPreservation: 1,
  textureStrength: 1,
  colorIntensity: 1,
  tintPreservation: 0.5,
  highlightCompression: 0.82,
}

/**
 * Reference luminances: walls use the ~90th percentile of sunlit white-wall
 * luminance in each photo; siding uses the same light level multiplied by the
 * measured albedo ratio between the existing siding and wall paint (≈0.48,
 * measured in photo 1 where both are in full sun). This keeps one paint
 * consistent across photos while preserving each photo's own lighting.
 */
export const DEFAULT_RENDER_CONFIG: RenderConfig = {
  width: 1280,
  height: 960,
  lightingRadius: 6,
  panels: [
    { id: 'p1', label: 'Top left photo', x0: 0, y0: 0, x1: 638, y1: 474 },
    { id: 'p2', label: 'Top right photo', x0: 645, y0: 0, x1: 1280, y1: 474 },
    { id: 'p3', label: 'Bottom panorama', x0: 0, y0: 481, x1: 1280, y1: 960 },
  ],
  calibration: {
    p1: {
      walls: { ...base, referenceLuminance: 0.78 },
      siding: { ...base, referenceLuminance: 0.375 },
    },
    p2: {
      walls: { ...base, referenceLuminance: 0.70 },
      siding: { ...base, referenceLuminance: 0.335 },
    },
    p3: {
      walls: { ...base, referenceLuminance: 0.79 },
      siding: { ...base, referenceLuminance: 0.38 },
    },
  },
}

export function cloneConfig(c: RenderConfig): RenderConfig {
  return JSON.parse(JSON.stringify(c)) as RenderConfig
}
