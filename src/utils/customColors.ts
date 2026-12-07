import type { Combination } from '../types'
import { findPaint } from '../data/paintColors'
import type { StorageLike } from './savedStorage'

export const CUSTOM_COLORS_KEY = 'condo-paint-visualizer:custom-colors:v1'
export const MAX_CUSTOM_COLORS = 24

/** Read the ids of colors the user added, dropping anything unknown. Never throws. */
export function loadCustomColors(storage: StorageLike | null): string[] {
  if (!storage) return []
  try {
    const parsed: unknown = JSON.parse(storage.getItem(CUSTOM_COLORS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    const ids = parsed.filter((v): v is string => typeof v === 'string' && findPaint(v)?.id === v && !findPaint(v)?.curated)
    return [...new Set(ids)].slice(0, MAX_CUSTOM_COLORS)
  } catch {
    return []
  }
}

export function persistCustomColors(storage: StorageLike | null, ids: string[]): boolean {
  if (!storage) return false
  try {
    storage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(ids))
    return true
  } catch {
    return false
  }
}

/** Add a color id (newest last). Sample-card colors are never added: they are always shown. */
export function addCustomColor(ids: string[], id: string): string[] {
  const p = findPaint(id)
  if (!p || p.curated || ids.includes(p.id)) return ids
  const next = [...ids, p.id]
  return next.slice(Math.max(0, next.length - MAX_CUSTOM_COLORS))
}

export function removeCustomColor(ids: string[], id: string): string[] {
  return ids.filter((x) => x !== id)
}

/**
 * The extra (non sample-card) colors to offer: the user's added colors plus
 * any catalog color currently selected (e.g. from a shared link), so a
 * selection is always visible in the swatch grid.
 */
export function extraColorIds(custom: string[], ...combos: Combination[]): string[] {
  const out = [...custom]
  for (const c of combos) {
    for (const sel of [c.walls, c.siding]) {
      const p = sel === 'original' ? undefined : findPaint(sel)
      if (p && !p.curated && !out.includes(p.id)) out.push(p.id)
    }
  }
  return out
}
