import { describe, expect, it } from 'vitest'
import { PAINT_COLORS, catalogSize, findPaint, parsePaintCode, searchPaintsByName } from '../../src/data/paintColors'
import { SW_CATALOG_COUNT } from '../../src/data/swCatalog'
import { CUSTOM_COLORS_KEY, MAX_CUSTOM_COLORS, addCustomColor, extraColorIds, loadCustomColors, persistCustomColors, removeCustomColor } from '../../src/utils/customColors'
import { exportFilename } from '../../src/utils/filenameUtils'
import { parseUrlState } from '../../src/utils/urlState'
import { loadSaved, STORAGE_KEY, type StorageLike } from '../../src/utils/savedStorage'
import { hexToRgb } from '../../src/utils/colorUtils'

function memoryStorage(init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...init }
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) }
}

describe('Sherwin-Williams catalog', () => {
  it('contains the full official list with valid data', () => {
    expect(catalogSize()).toBe(SW_CATALOG_COUNT)
    expect(SW_CATALOG_COUNT).toBeGreaterThan(1500)
  })

  it('agrees with the 15 verified sample-card colors', async () => {
    const { SW_CATALOG } = await import('../../src/data/swCatalog')
    const rows = new Map(SW_CATALOG.split('\n').map((l) => l.split('|')).map(([n, name, hex]) => [n, { name, hex }]))
    for (const p of PAINT_COLORS) {
      expect(rows.get(p.id)?.name).toBe(p.name)
      expect(`#${rows.get(p.id)?.hex}`).toBe(p.hex)
    }
  })

  it('looks up any SW number in all common spellings', () => {
    for (const code of ['7008', 'SW 7008', 'sw7008', 'HGSW7008', 'SW-7008', ' sw 7008 ']) {
      const p = findPaint(code)
      expect(p?.name, code).toBe('Alabaster')
    }
    const p = findPaint('7008')!
    expect(p).toMatchObject({ id: '7008', code: 'SW 7008', hex: '#EDEAE0', manufacturer: 'Sherwin-Williams', curated: false })
    expect(hexToRgb(p.hex)).toEqual(p.rgb)
    expect(findPaint('6258')?.name).toBe('Tricorn Black')
    expect(findPaint('0000')).toBeUndefined()
    expect(findPaint('70081')).toBeUndefined()
  })

  it('keeps the sample-card version (HGSW code) for the 15 approved colors', () => {
    expect(findPaint('SW 7037')).toMatchObject({ code: 'HGSW7037', curated: true })
  })

  it('parses codes', () => {
    expect(parsePaintCode('HGSW 6249')).toBe('6249')
    expect(parsePaintCode('Alabaster')).toBeUndefined()
    expect(parsePaintCode('12')).toBeUndefined()
  })

  it('searches by name, prefix matches first, ignoring accents', () => {
    expect(searchPaintsByName('alab').map((p) => p.name)).toEqual(['Alabaster', 'Malabar'])
    expect(searchPaintsByName('marron').map((p) => p.name)).toContain('Rojo Marrón')
    expect(searchPaintsByName('a')).toEqual([])
    expect(searchPaintsByName('balanced beige')[0]).toMatchObject({ code: 'HGSW7037' })
  })
})

describe('added colors', () => {
  it('adds, de-duplicates, skips sample-card colors and removes', () => {
    let ids = addCustomColor([], 'SW 7008')
    expect(ids).toEqual(['7008'])
    expect(addCustomColor(ids, '7008')).toBe(ids)
    expect(addCustomColor(ids, '7037')).toBe(ids)
    expect(addCustomColor(ids, '0000')).toBe(ids)
    ids = addCustomColor(ids, '6258')
    expect(ids).toEqual(['7008', '6258'])
    expect(removeCustomColor(ids, '7008')).toEqual(['6258'])
  })

  it('caps the list, dropping the oldest', () => {
    const all = [...findAllIds()].slice(0, MAX_CUSTOM_COLORS + 3)
    let ids: string[] = []
    for (const id of all) ids = addCustomColor(ids, id)
    expect(ids).toHaveLength(MAX_CUSTOM_COLORS)
    expect(ids.at(-1)).toBe(all.at(-1))
  })

  it('persists and ignores malformed or unknown stored values', () => {
    const s = memoryStorage()
    expect(persistCustomColors(s, ['7008'])).toBe(true)
    expect(loadCustomColors(s)).toEqual(['7008'])
    expect(loadCustomColors(memoryStorage({ [CUSTOM_COLORS_KEY]: '["7008","7008","0000",5,"7037"]' }))).toEqual(['7008'])
    expect(loadCustomColors(memoryStorage({ [CUSTOM_COLORS_KEY]: '{oops' }))).toEqual([])
    expect(loadCustomColors(null)).toEqual([])
  })

  it('always offers catalog colors that are currently selected', () => {
    expect(extraColorIds(['7008'], { walls: '6258', siding: '7037' }, { walls: '7008', siding: 'original' })).toEqual(['7008', '6258'])
  })

  it('works in shared links, saved combinations and filenames', () => {
    expect(parseUrlState('?walls=7008&siding=SW6258').combo).toEqual({ walls: '7008', siding: '6258' })
    const saved = [{ id: 'a', name: 'x', walls: '7008', siding: '6258', createdAt: '2026-12-06T00:00:00Z' }]
    expect(loadSaved(memoryStorage({ [STORAGE_KEY]: JSON.stringify(saved) }))).toHaveLength(1)
    expect(exportFilename({ walls: '7008', siding: '9182' }, 'png')).toBe('Walls-SW7008-Alabaster_Siding-SW9182-Rojo-Marron.png')
  })
})

function* findAllIds() {
  for (let n = 1; n <= 9999; n++) {
    const p = findPaint(String(n).padStart(4, '0'))
    if (p && !p.curated) yield p.id
  }
}
