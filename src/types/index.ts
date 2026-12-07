export type Surface = 'walls' | 'siding'

export type VerificationStatus =
  /** Value read from the manufacturer's own color page. */
  | 'official'
  /** Value from a secondary source; treat as an approximation. */
  | 'approximate'

/** Color family as listed on the HGTV Home by Sherwin-Williams color page. */
export type ColorFamily = 'Brown' | 'Neutral' | 'Yellow' | 'White' | 'Blue' | 'Gray' | 'Green'

export interface PaintColor {
  /** Stable identifier used in URLs: the 4-digit number of the code, e.g. "7037". */
  id: string
  name: string
  manufacturer: string
  /**
   * Code shown to people: "HGSW7037" for the 15 sample-card colors, "SW 7008"
   * for colors added from the full Sherwin-Williams catalog.
   */
  code: string
  /** Equivalent Sherwin-Williams color number, e.g. "SW 7037". */
  swCode: string
  hex: string
  rgb: [number, number, number]
  /** Light Reflectance Value, when published. */
  lrv?: number
  /** Present for the 15 sample-card colors. */
  family?: ColorFamily
  /** true for the 15 colors on the association's sample cards. */
  curated: boolean
  sourceUrl?: string
  verification: VerificationStatus
  note?: string
}

/** A selection is either a paint id or "original" (keep the photo's own color). */
export type Selection = string | 'original'

export interface Combination {
  walls: Selection
  siding: Selection
}

export interface SavedCombination extends Combination {
  id: string
  name: string
  createdAt: string
}
