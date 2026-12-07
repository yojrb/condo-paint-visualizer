import { expect, test, type Page } from '@playwright/test'

async function ready(page: Page) {
  await expect(page.getByRole('img', { name: /condominium buildings/i }).first()).toBeVisible({ timeout: 20_000 })
}

/** Average color of a region of the main preview canvas. */
async function previewColor(page: Page, x: number, y: number) {
  return page.evaluate(
    ([x, y]) => {
      const c = document.querySelector('main canvas') as HTMLCanvasElement
      const d = c.getContext('2d')!.getImageData(x, y, 20, 10).data
      let r = 0
      let g = 0
      let b = 0
      for (let i = 0; i < d.length; i += 4) {
        r += d[i]
        g += d[i + 1]
        b += d[i + 2]
      }
      const n = d.length / 4
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
    },
    [x, y],
  )
}

const WALL = [310, 155] as const // sunlit wall in the top-left photo
const PARKING = [200, 900] as const // parking lot (never painted)

test('loads the real photograph with assets from the sub-path', async ({ page }) => {
  const failed: string[] = []
  page.on('response', (r) => r.status() >= 400 && failed.push(r.url()))
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await ready(page)
  await expect(page.getByRole('heading', { name: 'Condo Paint Visualizer' })).toBeVisible()
  expect(failed).toEqual([])
  expect(errors).toEqual([])
  expect(await page.locator('main canvas').first().evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([1280, 960])
})

test('selecting colors updates the photo and the URL; original, swap and reset work', async ({ page }) => {
  await page.goto('./')
  await ready(page)
  const before = await previewColor(page, ...WALL)
  const parkingBefore = await previewColor(page, ...PARKING)

  await page.getByRole('group', { name: 'Walls Color' }).getByText('Storm Cloud').click()
  await expect(page).toHaveURL(/walls=6249&siding=original/)
  const after = await previewColor(page, ...WALL)
  expect(after[0]).toBeLessThan(before[0] - 50)
  expect(await previewColor(page, ...PARKING)).toEqual(parkingBefore)
  await expect(page.getByLabel('Storm Cloud, HGSW6249').first()).toBeChecked()

  await page.getByRole('group', { name: 'Siding Color' }).getByText('Patience').click()
  await expect(page).toHaveURL(/walls=6249&siding=7555/)

  // View original keeps the selection
  await page.getByRole('button', { name: 'View original' }).click()
  expect(await previewColor(page, ...WALL)).toEqual(before)
  await expect(page.getByRole('button', { name: 'Show proposed' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Show proposed' }).click()
  expect(await previewColor(page, ...WALL)).toEqual(after)

  await page.getByRole('button', { name: /swap/i }).click()
  await expect(page).toHaveURL(/walls=7555&siding=6249/)

  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  expect(await previewColor(page, ...WALL)).toEqual(before)
  await expect(page).not.toHaveURL(/walls=/)
})

test('shared URL restores the combination; invalid codes fall back gracefully', async ({ page }) => {
  await page.goto('./?walls=7037&siding=6249')
  await ready(page)
  await expect(page.getByLabel('Balanced Beige, HGSW7037').first()).toBeChecked()
  await expect(page.getByLabel('Storm Cloud, HGSW6249').nth(1)).toBeChecked()

  await page.goto('./?walls=0000&siding=6249')
  await ready(page)
  await expect(page.getByRole('status').filter({ hasText: "don't recognize" })).toBeVisible()
  await expect(page.getByLabel(/Original color \(keep existing walls\)/)).toBeChecked()
})

test('saving persists after reload, prevents duplicates and supports rename/delete', async ({ page }) => {
  await page.goto('./?walls=6127&siding=6185')
  await ready(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved as “Ivoire walls / Escape Gray siding”.')).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Already saved as/)).toBeVisible()

  await page.reload()
  await ready(page)
  const saved = page.getByRole('region', { name: 'Saved combinations' })
  await expect(saved.getByRole('heading', { name: 'Ivoire walls / Escape Gray siding' })).toBeVisible()
  await expect(saved.getByRole('listitem')).toHaveCount(1)

  await saved.getByRole('button', { name: /^Rename/ }).click()
  await saved.getByLabel('Name for this combination').fill('Board favorite')
  await saved.getByLabel('Name for this combination').press('Enter')
  await expect(saved.getByRole('heading', { name: 'Board favorite' })).toBeVisible()

  await saved.getByRole('button', { name: /^Delete/ }).click()
  await saved.getByRole('button', { name: 'Confirm delete' }).click()
  await expect(saved.getByRole('listitem')).toHaveCount(0)
})

test('exports PNG with paint information at native resolution', async ({ page }) => {
  await page.goto('./?walls=7037&siding=6249')
  await ready(page)
  // export must use the selected colors even while viewing the original
  await page.getByRole('button', { name: 'View original' }).click()
  await page.getByRole('button', { name: 'Export image' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export image' })
  await expect(dialog.getByText('You are currently viewing the original photo')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Download image' }).click()])
  expect(download.suggestedFilename()).toBe('Walls-HGSW7037-Balanced-Beige_Siding-HGSW6249-Storm-Cloud.png')
  const path = await download.path()
  const fs = await import('node:fs')
  const buf = fs.readFileSync(path)
  // PNG IHDR width/height
  expect(buf.readUInt32BE(16)).toBe(1280)
  expect(buf.readUInt32BE(20)).toBeGreaterThan(960)
})

test('exports JPG photo-only at exactly 1280×960', async ({ page }) => {
  await page.goto('./?walls=7555&siding=6241')
  await ready(page)
  await page.getByRole('button', { name: 'Export image' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export image' })
  await dialog.getByText('Photo only', { exact: true }).click()
  await dialog.getByText('JPG', { exact: true }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Download image' }).click()])
  expect(download.suggestedFilename()).toBe('Walls-HGSW7555-Patience_Siding-HGSW6241-Aleutian_photo-only.jpg')
  const size = await page.evaluate(async (u) => {
    const img = new Image()
    img.src = u
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  }, 'data:image/jpeg;base64,' + (await import('node:fs')).readFileSync(await download.path()).toString('base64'))
  expect(size).toEqual([1280, 960])
})

test('comparison mode shows two combinations and exports them together', async ({ page }) => {
  await page.goto('./?walls=7037&siding=6249')
  await ready(page)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  const cmp = page.getByRole('region', { name: 'Compare combinations' })
  await expect(cmp.getByRole('heading', { name: 'Option A' })).toBeVisible()
  await cmp.getByLabel('Walls').nth(1).selectOption('6190')
  await cmp.getByLabel('Siding').nth(1).selectOption('7664')
  await expect(cmp.getByText('Filmy Green', { exact: true }).last()).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), cmp.getByRole('button', { name: 'Export comparison' }).click()])
  expect(download.suggestedFilename()).toMatch(/^Comparison_A_Walls-HGSW7037.*_vs_B_Walls-HGSW6190-Filmy-Green_Siding-HGSW7664-Steely-Gray\.png$/)
})

test('full-screen preview opens and closes with Escape', async ({ page }) => {
  await page.goto('./?walls=6249&siding=7555')
  await ready(page)
  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect(page.getByRole('dialog', { name: 'Enlarged preview' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Enlarged preview' })).toBeHidden()
})

test('keyboard users can change colors with arrow keys', async ({ page }) => {
  await page.goto('./')
  await ready(page)
  await page.getByLabel(/Original color \(keep existing walls\)/).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/walls=6093/)
})

test('no horizontal page scrolling', async ({ page }) => {
  await page.goto('./?walls=6249&siding=7555')
  await ready(page)
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw)
})

test('debug mode shows mask inspection only when requested', async ({ page }) => {
  await page.goto('./')
  await ready(page)
  await expect(page.getByRole('heading', { name: /Developer mask inspection/ })).toHaveCount(0)
  await page.goto('./?debug=true')
  await ready(page)
  await expect(page.getByRole('heading', { name: /Developer mask inspection/ })).toBeVisible()
  await expect(page.getByText('✔ match')).toBeVisible()
})

test('adds any Sherwin-Williams color by number and remembers it', async ({ page }) => {
  await page.goto('./')
  await ready(page)
  const before = await previewColor(page, ...WALL)
  const input = page.getByLabel('Sherwin-Williams color number or name')
  await input.fill('SW 6258')
  await expect(page.getByRole('status').filter({ hasText: 'Tricorn Black' })).toBeVisible()
  await page.getByRole('button', { name: 'Use on walls' }).click()
  await expect(page).toHaveURL(/walls=6258&siding=original/)
  const after = await previewColor(page, ...WALL)
  expect(after[0]).toBeLessThan(before[0] - 100)
  await expect(page.getByLabel('Tricorn Black, SW 6258').first()).toBeChecked()

  // remembered after reload, in both grids
  await page.goto('./')
  await ready(page)
  await expect(page.getByLabel('Tricorn Black, SW 6258')).toHaveCount(2)

  // removing a color in use returns that surface to its original color
  await page.getByRole('group', { name: 'Siding Color' }).getByText('Tricorn Black').click()
  await expect(page).toHaveURL(/siding=6258/)
  await page.getByRole('button', { name: 'Remove Tricorn Black from my added colors' }).first().click()
  await expect(page).not.toHaveURL(/6258/)
  await expect(page.getByLabel('Tricorn Black, SW 6258')).toHaveCount(0)
})

test('finds colors by name and explains unknown numbers', async ({ page }) => {
  await page.goto('./')
  await ready(page)
  const input = page.getByLabel('Sherwin-Williams color number or name')
  await input.fill('alab')
  await page.getByRole('list', { name: 'Matching colors' }).getByRole('button', { name: /Alabaster/ }).click()
  await page.getByRole('button', { name: 'Use on siding' }).click()
  await expect(page).toHaveURL(/siding=7008/)
  await input.fill('HGSW0000')
  await expect(page.getByText(/No Sherwin-Williams color numbered SW 0000/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use on walls' })).toBeDisabled()
})

test('shared links with any Sherwin-Williams color show it as a swatch', async ({ page }) => {
  await page.goto('./?walls=7008&siding=6249')
  await ready(page)
  await expect(page.getByLabel('Alabaster, SW 7008').first()).toBeChecked()
  await expect(page.getByText('SW 7008').first()).toBeVisible()
})
