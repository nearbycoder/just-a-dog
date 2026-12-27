import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const chromiumBrowser = await chromium.launch()
const page = await chromiumBrowser.newPage()
await mkdir('site/media', { recursive: true })
await mkdir('.local/rushes', { recursive: true })
for (const [path, w, h, end] of [
  ['site/media/cover.jpg', 1920, 1080, false],
  ['site/media/social.jpg', 1200, 630, false],
  ['.local/rushes/card.jpg', 1920, 1080, true],
]) {
  await page.setViewportSize({ width: w, height: h })
  await page.goto(new URL('cards.html' + (end ? '#the-end' : ''), import.meta.url).href)
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]),
  )
  await page.screenshot({ path, quality: end ? 97 : 90 })
}
await chromiumBrowser.close()
