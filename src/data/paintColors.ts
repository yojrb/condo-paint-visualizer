import type { ColorFamily, PaintColor } from '../types'

/**
 * The 15 HGTV Home by Sherwin-Williams colors under consideration.
 *
 * Names and codes were checked against the photographed sample cards
 * (public/assets/colors.jpeg). HEX/RGB/LRV values were read from the official
 * HGTV Home by Sherwin-Williams color pages and cross-checked against the
 * matching sherwin-williams.com SW pages (identical HEX/RGB for all 15) in
 * December 2026.
 *
 * To add or change a color, edit the row list below. `id` is the 4-digit number
 * used in shareable URLs (?walls=7037) and must stay unique.
 */
type Row = [name: string, num: string, hex: string, lrv: number, family: ColorFamily, hgtvFamilySlug: string]

const ROWS: Row[] = [
  ['Familiar Beige', '6093', '#CAB3A0', 47.429, 'Brown', 'brown'],
  ['Balanced Beige', '7037', '#C0B2A2', 45.6, 'Neutral', 'neutral'],
  ['Ivoire', '6127', '#E4CEAC', 63.919, 'Yellow', 'yellow'],
  ['Believable Buff', '6120', '#DBC7A8', 58.512, 'Brown', 'brown'],
  ['Macadamia', '6142', '#CCB79B', 49.125, 'Brown', 'brown'],
  ['Utterly Beige', '6080', '#B5A597', 38.978, 'Brown', 'brown'],
  ['Loggia', '7506', '#C4B7A5', 48.488, 'Neutral', 'neutral'],
  ['Patience', '7555', '#E2D3BF', 66.659, 'White', 'white'],
  ['Aleutian', '6241', '#98A9B7', 38.666, 'Blue', 'blue'],
  ['Steely Gray', '7664', '#90979B', 30.355, 'Gray', 'gray'],
  ['Watery', '6478', '#B4CCC9', 57.174, 'Blue', 'blue'],
  ['Filmy Green', '6190', '#D1D3C7', 64.479, 'Green', 'green'],
  ['Storm Cloud', '6249', '#7A848D', 22.67, 'Gray', 'gray'],
  ['Interesting Aqua', '6220', '#9BAFB2', 40.888, 'Blue', 'blue'],
  ['Escape Gray', '6185', '#ABAC9F', 40.592, 'Green', 'green'],
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export const PAINT_COLORS: readonly PaintColor[] = ROWS.map(([name, num, hex, lrv, family, fam]) => {
  const n = parseInt(hex.slice(1), 16)
  return {
    id: num,
    name,
    manufacturer: 'HGTV Home by Sherwin-Williams',
    code: `HGSW${num}`,
    swCode: `SW ${num}`,
    hex,
    rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255] as [number, number, number],
    lrv,
    family,
    sourceUrl: `https://www.hgtvhomebysherwinwilliams.com/en/colors/browse-colors/${fam}/${slug(name)}-hgsw${num}`,
    verification: 'official' as const,
  }
})

const BY_ID = new Map(PAINT_COLORS.map((c) => [c.id, c]))

/**
 * Look up a paint by id ("7037"), full code ("HGSW7037", any case) or
 * SW number ("SW7037"). Returns undefined for unknown values.
 */
export function findPaint(value: string | null | undefined): PaintColor | undefined {
  if (!value) return undefined
  const v = value.trim().toUpperCase().replace(/\s+/g, '')
  const m = /^(?:HGSW|SW)?(\d{4})$/.exec(v)
  return m ? BY_ID.get(m[1]) : undefined
}

export function isValidPaintId(value: string | null | undefined): boolean {
  return findPaint(value) !== undefined
}
