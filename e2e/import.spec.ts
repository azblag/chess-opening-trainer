import { resolve } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** The import page, from the home screen. */
async function openImport(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  await page.getByRole('button', { name: 'Import PGN' }).click()
}

const messy = resolve(__dirname, '../src/core/pgn/fixtures/messy.pgn')

test('a messy real-world PGN imports with the right summary', async ({ page, pageErrors }) => {
  await openImport(page)
  await page.getByLabel('PGN file').setInputFiles(messy)

  // A preview of what's in the file, with a name taken from it.
  const form = page.getByRole('region', { name: 'Import options' })
  await expect(form).toContainText(
    '6 games with 7 lines and 37 moves. 2 problems found; the summary after importing lists them.'
  )
  await expect(form.getByLabel('Name')).toHaveValue('My Italian repertoire')
  await form.getByRole('radio', { name: 'White' }).click()
  await form.getByRole('button', { name: 'Import', exact: true }).click()

  const summary = page.getByRole('region', { name: 'Import summary' })
  await expect(summary.getByRole('heading', { level: 2 })).toHaveText(
    'Imported into My Italian repertoire'
  )
  await expect(summary).toContainText(
    '7 new lines and 37 new moves from 5 of 6 games. 35 moves merged with ones already there.'
  )
  await expect(summary.getByRole('region', { name: 'Cut short at an illegal move' })).toHaveText(
    /Game 3 \(Kasparov, G – Topalov, V\) Truncated at 7\. Nd5: not a legal move there\./
  )
  await expect(summary.getByRole('region', { name: 'Left out' })).toContainText(
    'Game 4 (Endgame study) Starts from a set-up position'
  )
  await expect(summary.getByRole('region', { name: 'Read past' })).toContainText(
    'Game 6 (Broken) A comment was never closed'
  )

  // The panel lists it, and it can be drilled straight away.
  await expect(page.locator('.repertoire-list')).toContainText(
    'My Italian repertoireWhite, 7 lines'
  )
  await summary.getByRole('button', { name: 'Drill My Italian repertoire' }).click()
  await expect(page.locator('.panel__title')).toHaveText('My Italian repertoire')
  await expect(page.locator('.panel__status')).toHaveText('Your move as White')

  // Importing the same file into it again adds nothing: every move is merged.
  await openImport(page)
  await page.getByLabel('PGN file').setInputFiles(messy)
  await form.getByRole('radio', { name: 'One you already have' }).click()
  await form
    .getByRole('combobox', { name: 'Repertoire' })
    .selectOption({ label: 'My Italian repertoire (White)' })
  await form.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(summary).toContainText(
    '0 new lines and 0 new moves from 5 of 6 games. 72 moves merged with ones already there.'
  )
  expect(pageErrors).toEqual([])
})

test('a file with no games imports nothing and says why', async ({ page }) => {
  await openImport(page)
  await page.getByLabel('PGN file').setInputFiles({
    name: 'notes.pgn',
    mimeType: 'text/plain',
    buffer: Buffer.from('Just some notes, no chess here.')
  })
  const form = page.getByRole('region', { name: 'Import options' })
  await expect(form).toContainText('None of the games had a legal move to import.')
  await expect(form.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0)
})
