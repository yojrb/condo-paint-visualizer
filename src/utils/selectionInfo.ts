import type { Selection, Surface } from '../types'
import { findPaint } from '../data/paintColors'

/** Average colour of the existing paint as photographed (photo 1), used for "Original" swatches. */
export const ORIGINAL_SWATCH: Record<Surface, string> = {
  walls: '#D8DDE3',
  siding: '#8EA1B7',
}

export interface SelectionInfo {
  isOriginal: boolean
  name: string
  code: string
  hex: string
  manufacturer?: string
}

export function selectionInfo(sel: Selection, surface: Surface): SelectionInfo {
  const p = sel === 'original' ? undefined : findPaint(sel)
  if (!p) return { isOriginal: true, name: 'Original Color', code: 'Existing paint', hex: ORIGINAL_SWATCH[surface] }
  return { isOriginal: false, name: p.name, code: p.code, hex: p.hex, manufacturer: p.manufacturer }
}

export const SURFACE_LABEL: Record<Surface, string> = { walls: 'Walls', siding: 'Siding' }
