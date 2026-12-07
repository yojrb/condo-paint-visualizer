# Condo Paint Visualizer

A free, browser-only web app that lets residents and board members try the 15 shortlisted
HGTV Home by Sherwin-Williams exterior paint colors on **the actual photographs of our
buildings**. Pick a wall color and a siding color, and all three photos update immediately.
You can save favorites, compare two schemes side by side, share a link and download a
presentation-ready image with the paint names, codes and swatches.

**Live site:** https://yojrb.github.io/condo-paint-visualizer/

- No accounts, server, database, paid services or API keys.
- All image processing runs in the visitor's browser. Photos, masks and paint data ship with the site.
- Hosted free on GitHub Pages. It redeploys automatically on every push to `main`.

---

## Contents

1. [Technology](#technology)
2. [Local development](#local-development)
3. [Deployment (GitHub Pages)](#deployment-github-pages)
4. [Paint colors](#paint-colors)
5. [Photographic recoloring engine](#photographic-recoloring-engine)
6. [Masks](#masks)
7. [Developer inspection mode](#developer-inspection-mode)
8. [Testing](#testing)
9. [Known limitations](#known-limitations)
10. [Making future updates](#making-future-updates)

## Technology

React 19 · TypeScript · Vite · Tailwind CSS 4 · HTML5 Canvas · Lucide icons · LocalStorage ·
URL query parameters · Vitest · Playwright · GitHub Actions · GitHub Pages.

Development-only image tooling: Python 3 with numpy, Pillow and scipy (`tools/requirements.txt`).

```
public/assets/            photo, refined masks, paint-sample photo, supplied mask preview
source-assets/original/   the masks exactly as supplied (never deployed)
source-assets/            refined-mask preview + refinement report (JSON)
src/data/paintColors.ts   the 15 paints (single source of truth) + catalog lookup
src/data/swCatalog.ts     full Sherwin-Williams color list (generated, do not edit)
source-assets/sherwin-williams/  official SW color spreadsheet the catalog is built from
src/data/renderConfig.ts  rendering calibration
src/utils/recolorImage.ts the recoloring engine (shared by preview, thumbnails and exports)
src/utils/exportImage.ts  export layouts
src/components/           UI
tools/refine_masks.py     reproducible mask refinement
tools/build_sw_catalog.py regenerates src/data/swCatalog.ts from the SW spreadsheet
tools/render-samples.ts   render test combinations to PNG from the command line
tests/unit, tests/e2e     automated tests
```

## Local development

Requires Node.js 20.19+ or 22+.

```bash
npm install
npm run dev          # http://localhost:5173/condo-paint-visualizer/
npm run build        # production build in dist/
npx vite preview     # serve the production build
```

## Deployment (GitHub Pages)

Deployment is automatic. `.github/workflows/deploy.yml` runs on every push to `main` (or
manually from the **Actions** tab, using **Run workflow**). It:

1. installs dependencies from the lockfile (`npm ci`),
2. type-checks, lints and runs the unit tests,
3. builds the site, then runs the browser tests against that build,
4. uploads `dist/` and publishes it with the official Pages actions.

The repository's **Settings → Pages → Source** is set to **GitHub Actions**.

The site is served from `/condo-paint-visualizer/`, which is set as `base` in `vite.config.ts`.
If the repository is ever renamed, update `REPO_BASE` in `vite.config.ts` and the `baseURL`
in `playwright.config.ts`. Asset URLs are built from `import.meta.env.BASE_URL`, so nothing
else needs changing.

## Paint colors

All 15 names and codes were checked against the photographed sample cards
(`public/assets/colors.jpeg`). All matched the brief exactly.

Digital colors come from the **official HGTV Home by Sherwin-Williams color pages**. Each was
cross-checked against the matching sherwin-williams.com page. HEX and RGB are identical on both
sites for all 15 colors, so every value is marked `verification: 'official'`. None are approximations.

| Paint | Code | HEX | RGB | LRV |
|---|---|---|---|---|
| Familiar Beige | HGSW6093 | #CAB3A0 | 202,179,160 | 47 |
| Balanced Beige | HGSW7037 | #C0B2A2 | 192,178,162 | 46 |
| Ivoire | HGSW6127 | #E4CEAC | 228,206,172 | 64 |
| Believable Buff | HGSW6120 | #DBC7A8 | 219,199,168 | 59 |
| Macadamia | HGSW6142 | #CCB79B | 204,183,155 | 49 |
| Utterly Beige | HGSW6080 | #B5A597 | 181,165,151 | 39 |
| Loggia | HGSW7506 | #C4B7A5 | 196,183,165 | 48 |
| Patience | HGSW7555 | #E2D3BF | 226,211,191 | 67 |
| Aleutian | HGSW6241 | #98A9B7 | 152,169,183 | 39 |
| Steely Gray | HGSW7664 | #90979B | 144,151,155 | 30 |
| Watery | HGSW6478 | #B4CCC9 | 180,204,201 | 57 |
| Filmy Green | HGSW6190 | #D1D3C7 | 209,211,199 | 64 |
| Storm Cloud | HGSW6249 | #7A848D | 122,132,141 | 23 |
| Interesting Aqua | HGSW6220 | #9BAFB2 | 155,175,178 | 41 |
| Escape Gray | HGSW6185 | #ABAC9F | 171,172,159 | 41 |

Source page pattern:
`https://www.hgtvhomebysherwinwilliams.com/en/colors/browse-colors/<family>/<name>-hgsw<number>`.
Each record also stores its source URL.

HGTV Home "HGSW" codes use the same number as the Sherwin-Williams SW color, so
HGSW7037 = SW 7037 Balanced Beige. Some retailer listings still show older HGTV codes for the
same colors, for example "Balanced Beige HGSW2486" at Lowe's. They are the same paint.

### Adding or changing a paint

Edit the `ROWS` list in `src/data/paintColors.ts`. Each row is name, 4-digit number, HEX, LRV,
family and the HGTV family URL slug. The number becomes the URL id (`?walls=7037`) and must be
unique. Then run `npm test`. One unit test pins the approved list of 15 colors, so update it
deliberately when the palette changes.

### Trying other Sherwin-Williams colors

Below the swatches, **Try another Sherwin-Williams color** accepts a color number in any common
spelling (`SW 7008`, `HGSW7008`, `sw7008`, `7008`) or part of a color name ("alab" suggests
Alabaster). **Use on walls** or **Use on siding** adds the color as a swatch in both grids and
selects it. Added colors are remembered in this browser (LocalStorage, up to 24). The × on an
added swatch removes it, and any surface using it goes back to its original color.

Added colors work everywhere the 15 do: shareable links (`?walls=7008&siding=6258`), saved
combinations, comparison mode and exports. They are labeled with their Sherwin-Williams code
(`SW 7008`); the 15 sample-card colors keep their HGSW codes. A shared link that uses any catalog
color shows that color as a swatch for the person who opens it.

The catalog is Sherwin-Williams' official **ColorSnap® Excel spreadsheet** from
[Downloadable Color Palettes](https://www.sherwin-williams.com/architects-specifiers-designers/color/color-tools/downloadable-color-palettes)
(1,526 colors, sheet dated 2019-03-13, kept in `source-assets/sherwin-williams/`). Its HEX values
match the 15 verified colors exactly (a unit test checks this). Colors introduced after March 2019
are not in that sheet and show a "not found" message. To refresh the list, download a newer
spreadsheet, update the path in `tools/build_sw_catalog.py` and run
`python tools/build_sw_catalog.py` (needs `openpyxl`).

## Photographic recoloring engine

`src/utils/recolorImage.ts` works directly on the original photo's pixels. The preview,
thumbnails, comparison and every export call the same function. Each render starts from the
untouched original.

**Preparation (once per page load, about 90 ms):**

1. Decode the photo and both masks. Check that all three are the same size.
2. Convert the masks to coverage weights. Where walls and siding together exceed 100% (soft
   edges only), scale both down proportionally so no pixel is painted twice.
3. Convert every masked pixel to linear light and compute its luminance *Y*.
4. Estimate large-scale **lighting** for each surface separately with a normalized-convolution
   low-pass filter: a blur that only averages pixels of the same surface, so dark windows and
   trees next to a wall don't darken it.
5. Record each surface's average color for each of the three photos.

**Rendering (about 5–10 ms per combination):**

For each pixel of a surface in photo *p*:

```
lighting = (lowpass(Y) / referenceLuminance[p][surface]) ^ (contrast × shadow|highlight preservation)
detail   = (Y / lowpass(Y)) ^ textureStrength            ← siding grooves, stucco grain
tint     = (pixel chromaticity / surface's average chromaticity) ^ tintPreservation
paint    = new paint (linear sRGB) × lighting × detail × tint × brightness
result   = soft highlight roll-off(paint), blended with the original by mask coverage
```

- The **old paint's hue is divided out** (surface average chromaticity). Blue-gray siding
  therefore never tints a new beige. Only the relative light color is kept, such as bluish
  skylight in shade.
- Only luminance **ratios** carry over, so a dark paint really darkens the white walls and a
  light paint really lightens the gray siding. No fixed-opacity overlay, multiply blend or
  hue rotation is used.
- **Calibration:** `referenceLuminance` is the brightness at which a pixel shows the exact
  catalogue color. For walls it is the ~90th-percentile sunlit-wall luminance of each photo.
  For siding it is that light level × 0.48, the existing siding/wall brightness ratio measured
  where both are in full sun. One paint therefore looks consistent across all three photos while
  each photo keeps its own lighting. Check: sunlit Storm Cloud walls render as RGB 125,134,141
  against the swatch's 122,132,141. A unit test checks all 15 paints are within 14 levels.
- Pixels outside both masks are copied **byte-for-byte**. Tests confirm this across all
  combinations.

Calibration values live in `src/data/renderConfig.ts`. You can set them per photo and per
surface: reference luminance, brightness compensation, contrast, shadow preservation,
highlight preservation, texture strength, color intensity, light-tint preservation and
highlight-compression knee.

## Masks

The supplied masks were preliminary. `tools/refine_masks.py` refines them reproducibly. It reads
`source-assets/original/` and writes `public/assets/walls-mask.png` and `siding-mask.png`.

Rules applied:

- **Protected everywhere:** foliage, very dark pixels (screens, windows, deep shadows), and
  bright white coping, trim and downspouts inside the siding mask. Trim is deliberately kept
  white.
- **Porch bands painted as wall:** the beige bands between the upper and lower porches take the
  wall color. The white building-number sign plates on them stay unchanged.
- **Protected areas:** doors, light fixtures and the electrical box.
- **Corrections found by visual inspection.** Coordinates are in the 1280×960 collage; see
  `source-assets/mask-refinement-report.json`.
  - Bottom panorama, middle building: white stucco had been labelled *siding*, and the vertical
    siding beside the door had been labelled *wall*. Both relabelled.
  - Bottom panorama, left buildings: the vertical siding columns were missing or labelled as
    wall. Added, with the doors and the light fixture excluded.
  - Bottom panorama: missed wall to the right of the porch siding. Added.
  - Bottom panorama, right building: the blue-gray trim boards under the siding bands, the
    corner board by the downspout and the door casing. Added to siding, because left unpainted
    they show as stray blue lines.
  - Top-right photo: the missed vertical siding beside the porch, the walls behind the palms,
    and the white pilaster of the right-hand building.
  - Top-left photo: the tower's left corner board and the side face of the balcony box.
  - Siding paint that had spilled onto porch screens, and onto the clouds above the top-left
    balcony box, was removed.
- **Edge-aware antialiasing:** a guided filter that uses the photo as a guide makes soft mask
  edges follow real edges in the photo.

Result: no pixel is ≥ 50% in both masks, and walls + siding never exceed 100%. The overlay
preview is in `source-assets/refined-mask-preview.png`.

To **update masks**, edit the corrections in `tools/refine_masks.py` and run
`python3 tools/refine_masks.py`. Alternatively, replace `public/assets/walls-mask.png` and
`siding-mask.png` directly with grayscale PNGs: white = paint, black = protect, gray = partial.
They must match the photo's size. Then check them in `?debug=true`.

To **replace the photograph**, overwrite `public/assets/mockup-template.png`, supply matching
masks, update `width`/`height` and the three photo rectangles (`panels`) in
`src/data/renderConfig.ts`, and recalibrate in debug mode.

## Developer inspection mode

Add `?debug=true` to the URL. A panel appears below the app with:

- original photo, wall mask, siding mask, combined overlay (orange walls, blue siding, magenta
  overlap) and the supplied `mask-preview.png`;
- overlay opacity and per-mask visibility controls;
- dimension validation, overlap statistics and measured luminance per photo and surface;
- live calibration sliders for every photo and surface, with **Copy JSON**, **Download JSON**
  and **Reset**. Paste exported values into `src/data/renderConfig.ts` to make them permanent.

This is a diagnostic view, not a security boundary. It contains nothing sensitive.

## Testing

```bash
npm test                 # unit tests (Vitest)
npm run test:e2e         # browser tests (Playwright; builds and serves the production site)
npm run typecheck
npm run lint
npm run render-samples -- out/ 7037:6249 6249:7555   # render combinations to PNG for inspection
```

The unit tests cover paint lookup and validation, URL parsing and generation, Original Color
handling, filenames, saved-combination storage (including blocked or corrupt storage), mask
dimension validation, overlap handling, recoloring behavior (hue removal, light/dark targets,
texture, partial coverage, independent surfaces), and **all 225 paint combinations plus Original
options on the real photographs**, with byte-identical unmasked pixels.

The browser tests run on desktop Chrome and a Pixel 7 profile. They cover asset loading under
the GitHub Pages sub-path, color selection, URL updates, View Original, Swap, Reset, shared-link
restore, invalid codes, saving, persistence after reload, rename, delete, duplicate prevention,
PNG and JPG export dimensions and filenames, comparison and comparison export, full screen and
Escape, keyboard selection, no horizontal scrolling, and debug-mode gating.

## Known limitations

- This is a simulation. Screens, lighting, sheen and texture all affect real paint, so use the
  physical samples for final decisions.
- The collage is a processed, HDR-style photo. The brightest white walls are close to clipping,
  so very fine stucco texture is limited in the sunniest areas.
- The masks were refined by rules plus targeted corrections, not drawn by hand. At 1280×960 a
  few edges remain approximate by 1–2 px: behind tree branches, palm fronds, and the small
  far-left building in the panorama. Under the dense tree canopy in the middle of the panorama,
  wall shows through gaps in the leaves, and some gaps keep the original color.
- Trim, coping, downspouts, doors, porch interiors behind the screens and the white
  building-number sign plates are intentionally not painted.
- Saved combinations live in the visitor's own browser only. They don't sync between devices
  and aren't visible to the association.

## Making future updates

Edit the code, run `npm test` and `npm run test:e2e`, then commit and push to `main`. GitHub
Actions tests, builds and redeploys automatically, usually within 2–3 minutes. Progress shows
in the repository's **Actions** tab.
