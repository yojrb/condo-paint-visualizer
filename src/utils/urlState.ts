import type { Combination, Selection } from '../types'
import { findPaint } from '../data/paintColors'

export const ORIGINAL: Selection = 'original'

export interface ParsedUrlState {
  combo: Combination
  /** Raw parameter values that were present but not recognised. */
  invalid: string[]
  debug: boolean
}

function parseSelection(raw: string | null, invalid: string[]): Selection {
  if (raw === null || raw.trim() === '') return ORIGINAL
  if (raw.trim().toLowerCase() === 'original') return ORIGINAL
  const paint = findPaint(raw)
  if (paint) return paint.id
  invalid.push(raw)
  return ORIGINAL
}

/** Parse `?walls=7037&siding=6249` (codes like HGSW7037 are also accepted). */
export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search)
  const invalid: string[] = []
  const combo = {
    walls: parseSelection(params.get('walls'), invalid),
    siding: parseSelection(params.get('siding'), invalid),
  }
  const d = params.get('debug')
  return { combo, invalid, debug: d !== null && d !== 'false' && d !== '0' }
}

/**
 * Return a new query string with the combination applied, keeping any other
 * parameters (e.g. debug). The all-original state produces no walls/siding
 * parameters so the default URL stays clean.
 */
export function applyComboToSearch(search: string, combo: Combination): string {
  const params = new URLSearchParams(search)
  params.delete('walls')
  params.delete('siding')
  if (combo.walls !== ORIGINAL || combo.siding !== ORIGINAL) {
    params.set('walls', combo.walls)
    params.set('siding', combo.siding)
  }
  const s = params.toString()
  return s ? `?${s}` : ''
}

/**
 * Build an absolute shareable URL for a combination. `origin + pathname` keeps
 * the GitHub Pages sub-directory (/condo-paint-visualizer/). The debug flag is
 * never included in shared links.
 */
export function buildShareUrl(loc: { origin: string; pathname: string }, combo: Combination): string {
  const params = new URLSearchParams()
  params.set('walls', combo.walls)
  params.set('siding', combo.siding)
  return `${loc.origin}${loc.pathname}?${params.toString()}`
}

export function comboKey(c: Combination): string {
  return `${c.walls}|${c.siding}`
}

export function sameCombo(a: Combination, b: Combination): boolean {
  return a.walls === b.walls && a.siding === b.siding
}
