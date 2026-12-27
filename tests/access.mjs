// Automatic checks complement the keyboard, focus and simulation tests.
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { serve } from '../scripts/serve.mjs'
import { setupPage, enter, driver } from './session.mjs'
const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const browser = await chromium.launch()
let failed = 0
async function inspect(page, label) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  console.log(label, violations.length, 'findings')
  for (const v of violations)
    console.log(v.id, v.nodes.map((p) => p.target.join(' ')).join(', '), v.nodes[0].failureSummary)
  failed += violations.length
}
try {
  const site = await browser.newContext({ reducedMotion: 'reduce' })
  const front = await site.newPage()
  await front.goto(base)
  await inspect(front, 'Landing')
  await front.click('#photo')
  await front.click('#gate')
  await front.click('#pad')
  await inspect(front, 'Interact')
  await front.setViewportSize({ width: 390, height: 844 })
  await front.locator('[data-screen]').first().click()
  await inspect(front, 'Video')
  await front.keyboard.press('Escape')
  await front.click('#zoom')
  await inspect(front, 'Gallery')
  await site.close()
  const scopes = { newPage: async (opts) => (await browser.newContext(opts)).newPage() }
  const u = await setupPage(scopes, base, {
    mode: 'touch',
    width: 390,
    height: 844,
    motion: 'reduce',
  })
  const { page, click, ticks } = u
  const d = driver(u)
  await inspect(page, 'Menu')
  await click('#manual')
  await inspect(page, 'Manual')
  await click('#optionsTab')
  await inspect(page, 'Options')
  await click('#resume')
  await click('#start')
  await inspect(page, 'Story')
  await click('#skip')
  await ticks(3)
  await inspect(page, 'Table')
  await d.five()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(100)
  await ticks(3)
  await inspect(page, 'Desktop table')
  await d.thread()
  await d.finish()
  await inspect(page, 'Ending')
} finally {
  await browser.close()
  server?.close()
}
if (failed) process.exitCode = 1
