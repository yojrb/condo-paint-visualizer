import { describe, expect, it } from 'vitest'
import { PAINT_COLORS, findPaint, isValidPaintId } from '../../src/data/paintColors'
import { applyComboToSearch, buildShareUrl, parseUrlState } from '../../src/utils/urlState'
import { comparisonFilename, exportFilename } from '../../src/utils/filenameUtils'
import { addSaved, deleteSaved, loadSaved, persistSaved, renameSaved, STORAGE_KEY, type StorageLike } from '../../src/utils/savedStorage'
import { hexToRgb } from '../../src/utils/colorUtils'

describe('paint colors', () => {
  it('contains exactly the 15 approved colors with matching codes', () => {
    const expected: [string, string][] = [
      ['Familiar Beige', 'HGSW6093'],
      ['Balanced Beige', 'HGSW7037'],
      ['Ivoire', 'HGSW6127'],
      ['Believable Buff', 'HGSW6120'],
      ['Macadamia', 'HGSW6142'],
      ['Utterly Beige', 'HGSW6080'],
      ['Loggia', 'HGSW7506'],
      ['Patience', 'HGSW7555'],
      ['Aleutian', 'HGSW6241'],
      ['Steely Gray', 'HGSW7664'],
      ['Watery', 'HGSW6478'],
      ['Filmy Green', 'HGSW6190'],
      ['Storm Cloud', 'HGSW6249'],
      ['Interesting Aqua', 'HGSW6220'],
      ['Escape Gray', 'HGSW6185'],
    ]
    expect(PAINT_COLORS.map((p) => [p.name, p.code])).toEqual(expected)
    expect(new Set(PAINT_COLORS.map((p) => p.id)).size).toBe(15)
  })

  it('has consistent hex/rgb data and documented sources', () => {
    for (const p of PAINT_COLORS) {
      expect(p.hex).toMatch(/^#[0-9A-F]{6}$/)
      expect(hexToRgb(p.hex)).toEqual(p.rgb)
      expect(p.sourceUrl).toMatch(/^https:\/\/www\.hgtvhomebysherwinwilliams\.com\//)
      expect(p.verification).toBe('official')
    }
  })

  it('looks up paints by id, full code, SW code and is case-insensitive', () => {
    expect(findPaint('7037')?.name).toBe('Balanced Beige')
    expect(findPaint('HGSW7037')?.name).toBe('Balanced Beige')
    expect(findPaint('hgsw6249')?.name).toBe('Storm Cloud')
    expect(findPaint('SW 6249')?.name).toBe('Storm Cloud')
    expect(findPaint('9999')).toBeUndefined()
    expect(findPaint('abc')).toBeUndefined()
    expect(findPaint('')).toBeUndefined()
    expect(isValidPaintId('6185')).toBe(true)
    expect(isValidPaintId('original')).toBe(false)
  })
})

describe('shareable URLs', () => {
  it('parses wall and siding codes', () => {
    expect(parseUrlState('?walls=7037&siding=6249')).toEqual({ combo: { walls: '7037', siding: '6249' }, invalid: [], debug: false })
  })
  it('supports original selections and missing parameters', () => {
    expect(parseUrlState('?walls=original&siding=6249').combo).toEqual({ walls: 'original', siding: '6249' })
    expect(parseUrlState('?siding=6249').combo).toEqual({ walls: 'original', siding: '6249' })
    expect(parseUrlState('').combo).toEqual({ walls: 'original', siding: 'original' })
  })
  it('accepts full codes and normalises them', () => {
    expect(parseUrlState('?walls=HGSW7037&siding=hgsw6249').combo).toEqual({ walls: '7037', siding: '6249' })
  })
  it('falls back to original for invalid codes and reports them', () => {
    const s = parseUrlState('?walls=1234&siding=<script>')
    expect(s.combo).toEqual({ walls: 'original', siding: 'original' })
    expect(s.invalid).toEqual(['1234', '<script>'])
  })
  it('reads the debug flag', () => {
    expect(parseUrlState('?debug=true').debug).toBe(true)
    expect(parseUrlState('?debug=false').debug).toBe(false)
  })
  it('updates the query string while keeping other parameters', () => {
    expect(applyComboToSearch('?debug=true', { walls: '7037', siding: '6249' })).toBe('?debug=true&walls=7037&siding=6249')
    expect(applyComboToSearch('?walls=7037&siding=6249', { walls: 'original', siding: 'original' })).toBe('')
  })
  it('builds absolute links that keep the GitHub Pages sub-directory', () => {
    const url = buildShareUrl({ origin: 'https://example.github.io', pathname: '/condo-paint-visualizer/' }, { walls: 'original', siding: '6249' })
    expect(url).toBe('https://example.github.io/condo-paint-visualizer/?walls=original&siding=6249')
    expect(parseUrlState(new URL(url).search).combo).toEqual({ walls: 'original', siding: '6249' })
  })
})

describe('export filenames', () => {
  it('matches the specified pattern', () => {
    expect(exportFilename({ walls: '7037', siding: '6249' }, 'png')).toBe('Walls-HGSW7037-Balanced-Beige_Siding-HGSW6249-Storm-Cloud.png')
  })
  it('handles original selections, jpg and photo-only', () => {
    expect(exportFilename({ walls: 'original', siding: '6220' }, 'jpg', true)).toBe('Walls-Original_Siding-HGSW6220-Interesting-Aqua_photo-only.jpg')
  })
  it('names comparison exports', () => {
    expect(comparisonFilename({ walls: '7037', siding: '6249' }, { walls: 'original', siding: 'original' }, 'png')).toBe(
      'Comparison_A_Walls-HGSW7037-Balanced-Beige_Siding-HGSW6249-Storm-Cloud_vs_B_Walls-Original_Siding-Original.png',
    )
  })
})

class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.data.set(k, v)
  }
}

describe('saved combinations', () => {
  it('adds, prevents duplicates, renames, deletes and persists', () => {
    const store = new MemoryStorage()
    let list = loadSaved(store)
    expect(list).toEqual([])
    const r1 = addSaved(list, { walls: '7037', siding: '6249' })
    expect(r1.status).toBe('added')
    expect(r1.item.name).toBe('Balanced Beige walls / Storm Cloud siding')
    list = r1.list
    const r2 = addSaved(list, { walls: '7037', siding: '6249' }, 'Again')
    expect(r2.status).toBe('duplicate')
    expect(r2.list).toHaveLength(1)
    list = addSaved(list, { walls: 'original', siding: '6185' }, '  My pick ').list
    expect(list[0].name).toBe('My pick')
    list = renameSaved(list, list[0].id, 'Board favorite')
    expect(list[0].name).toBe('Board favorite')
    expect(persistSaved(store, list)).toBe(true)
    const reloaded = loadSaved(store)
    expect(reloaded).toEqual(list)
    expect(deleteSaved(reloaded, reloaded[0].id)).toHaveLength(1)
  })

  it('ignores corrupt or tampered storage', () => {
    const store = new MemoryStorage()
    store.setItem(STORAGE_KEY, '{not json')
    expect(loadSaved(store)).toEqual([])
    store.setItem(STORAGE_KEY, JSON.stringify([{ id: 'x', name: 'n', createdAt: 'd', walls: '0000', siding: '6249' }, { id: 'y', name: 'ok', createdAt: 'd', walls: 'original', siding: '6249' }]))
    expect(loadSaved(store).map((s) => s.id)).toEqual(['y'])
  })

  it('reports failure when storage is unavailable or throws', () => {
    expect(loadSaved(null)).toEqual([])
    expect(persistSaved(null, [])).toBe(false)
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadSaved(throwing)).toEqual([])
    expect(persistSaved(throwing, [])).toBe(false)
  })
})
