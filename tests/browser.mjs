import { chromium, firefox, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { serve } from '../scripts/serve.mjs'
import { setupPage, enter, driver } from './session.mjs'

const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const browserName = process.env.BROWSER || 'chromium'
const browser = await { chromium, firefox, webkit }[browserName].launch({
  executablePath: process.env.BROWSER_PATH || undefined,
})
const modes = process.argv.slice(2)
const cases = [
  { mode: 'keys' },
  { mode: 'touch', width: 390, height: 844 },
  { mode: 'pad', width: 1366, height: 768 },
  { mode: 'hybrid', width: 1440, height: 900 },
  { mode: 'mouse', width: 1280, height: 720 },
  { mode: 'touch', width: 667, height: 375, motion: 'reduce' },
  { mode: 'keys', width: 900, height: 620, embedded: true, storage: false },
]
let failures = 0
try {
  for (const opts of cases.filter((o) => !modes.length || modes.includes(o.mode))) {
    const id = [
      browserName,
      opts.mode,
      opts.width || 1280,
      opts.embedded ? 'framed' : 'direct',
    ].join('-')
    let u
    try {
      u = await setupPage(browser, base, opts)
      const { ticks, shot, frame, info, page } = u,
        play = driver(u)
      if (process.env.FRAMES) await shot(id + '-menu')
      await enter(u)
      if (process.env.FRAMES) await shot(id + '-start')
      await play.pair(0)
      await play.pair(1)
      if (process.env.FRAMES) await shot(id + '-share')
      await play.share()
      await play.pair(2)
      await play.pair(3)
      await play.pair(4)
      if (process.env.FRAMES) await shot(id + '-tail')
      await play.thread()
      if (process.env.FRAMES) await shot(id + '-leak')
      await play.finish()
      const labels = await frame.locator('#stats').textContent()
      assert.match(labels, /6 ears/)
      assert.match(labels, /No extra air/)
      if (process.env.FRAMES) {
        await u.at('.endActions button:first-child')
        await shot(id + '-win')
      }
      const builds = await frame.evaluate(() => window.seenBuilds)
      assert.ok(
        builds.find(
          (x) =>
            x.includes('kennel_tick') && x.includes('blood_alloc') && x.includes('kennel_input'),
        ),
      )
      assert.ok(
        u.fetched.some(([file, status]) => file.endsWith('/play/kennel.wasm') && status === 200),
      )
      assert.deepEqual(u.errors, [])
      await frame.waitForFunction(() => window.decodes.length === 3, null, { polling: 50 })
      const decodes = await frame.evaluate(() => window.decodes)
      console.log('PASS', id, labels, decodes.map((b) => b[1].toFixed(1)).join(' / '))
    } catch (e) {
      failures++
      console.error('FAIL', id, e.stack)
      if (u) {
        console.error(await u.info(), u.errors)
        await u.shot(id + '-failure')
      }
    } finally {
      await u?.page.close()
    }
  }
} finally {
  await browser.close()
  server?.close()
}
if (failures) process.exitCode = 1
