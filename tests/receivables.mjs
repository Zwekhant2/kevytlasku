import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const invoices = [
  ['2026-03-14', '2026-03-28', 'paid', 'Puro Design', 680],
  ['2026-04-04', '2026-04-18', 'draft', 'Studio Lumi', 310],
  ['2026-05-01', '2026-05-15', 'overdue', 'Aurora Media', 1200],
  ['2026-06-07', '2026-06-21', 'sent', 'Aalto Studio', 825],
  ['2026-07-11', '2026-07-25', 'sent', 'Koivu Design', 440],
  ['2026-08-03', '2026-08-17', 'sent', 'Kajo Creative', 620],
  ['2026-08-04', '2026-08-18', 'paid', 'Studio Lumi', 220],
].map(([issueDate, dueDate, status, name, unitPrice], i) => ({
  id: String(i), invoiceNumber: 1001 + i, client: { name }, status, issueDate, dueDate,
  serviceFeeRate: 1.9, lineItems: [{ quantity: 1, unitPrice, vatRate: 25.5 }],
}))

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
  try {
    for (const width of [1280, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 980 }, timezoneId: 'Europe/Helsinki' })
      page.setDefaultTimeout(5000)
      await page.clock.setFixedTime(new Date('2026-08-12T10:00:00Z'))
      await page.route('**/api/**', route => route.fulfill({
        json: route.request().url().endsWith('/invoices') ? invoices : {},
      }))
      await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })
      const report = page.getByRole('link', { name: 'Review receivables' })
      await report.waitFor()
      if (process.env.SCREENSHOTS && width === 1280) {
        await page.waitForTimeout(1200)
        await page.screenshot({ path: 'docs/dashboard.png', fullPage: true })
      }
      await report.click()
      await page.getByText('All outstanding · 4 invoices').waitFor()
      if (process.env.SCREENSHOTS && width === 1280) {
        await page.screenshot({ path: 'docs/receivables.png', fullPage: true, animations: 'disabled' })
      }
      await page.getByRole('button', { name: /31–60 days/ }).click()
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByText('52 days late').waitFor()
      assert.equal(await page.locator('.receivable').count(), 1)
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Export CSV' }).click()
      const csv = await readFile(await (await download).path(), 'utf8')
      assert.equal(csv.split('\r\n').length, 2)
      assert.ok(csv.endsWith('"1004","Aalto Studio","2026-06-21","52","1035.38"'))
      await page.close()
      console.log(`Receivables and CSV passed at ${width}px`)
    }
  } finally {
    await server.close()
  }
} finally {
  await browser.close()
}
