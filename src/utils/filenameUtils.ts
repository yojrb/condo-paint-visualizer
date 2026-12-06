import type { Combination, Selection } from '../types'
import { findPaint } from '../data/paintColors'

export type ExportFormat = 'png' | 'jpg'

function part(label: string, sel: Selection): string {
  const p = sel === 'original' ? undefined : findPaint(sel)
  if (!p) return `${label}-Original`
  const name = p.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${label}-${p.code}-${name}`
}

export function comboFilenameStem(c: Combination): string {
  return `${part('Walls', c.walls)}_${part('Siding', c.siding)}`
}

/** e.g. Walls-HGSW7037-Balanced-Beige_Siding-HGSW6249-Storm-Cloud.png */
export function exportFilename(c: Combination, format: ExportFormat, imageOnly = false): string {
  return `${comboFilenameStem(c)}${imageOnly ? '_photo-only' : ''}.${format}`
}

export function comparisonFilename(a: Combination, b: Combination, format: ExportFormat): string {
  return `Comparison_A_${comboFilenameStem(a)}_vs_B_${comboFilenameStem(b)}.${format}`
}
