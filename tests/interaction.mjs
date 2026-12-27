// Browser regression runs. Only use player inputs to change a sculpture.
import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { serve } from '../scripts/serve.mjs'
import { setupPage, enter, driver } from './session.mjs'

const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const name = process.env.BROWSER || 'chromium'
const browser = await { chromium, firefox, webkit }[name].launch({
  executablePath: process.env.BROWSER_PATH || undefined,
})
let failed = 0
async function run(label, opts, fn) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(label)) return
  const u = await setupPage(browser, base, opts)
  try {
    await fn(u, driver(u))
    assert.deepEqual(u.errors, [])
    console.log('PASS', name, label)
  } catch (err) {
    failed++
    console.error('FAIL', name, label, err, await u.info(), u.errors)
    await u.shot(name + '-' + label + '-failure')
  } finally {
    await u.page.close()
  }
}
async function reload(u) {
  await u.page.reload()
  await u.frame.waitForFunction(() => !document.querySelector('#start')?.disabled, null, {
    polling: 50,
  })
  await u.ticks(3)
}
async function cycle(u, id, next) {
  for (let n = 0; n < 25; n++) {
    if ((await u.info()).focus === id) return
    await next()
  }
  throw Error('Navigation could not find ' + id)
}
try {
  await run('pause-persistence', { mode: 'keys' }, async (u, d) => {
    const { frame, page, ticks, info, press } = u
    await enter(u)
    await d.pair(0)
    await d.place('t', 390, 480)
    await d.roll(1)
    await press('Escape')
    await page.keyboard.up('a')
    assert.ok((await info()).paused)
    const run = () => page.evaluate(() => localStorage.getItem('just-a-dog:v1:run'))
    const paused = await run()
    await ticks(260)
    assert.equal(await run(), paused)
    await cycle(u, 'music', () => press('Tab'))
    await press('Home')
    await press('Tab')
    await press('End')
    await press('Tab')
    await press('Home')
    await press('ArrowRight')
    await cycle(u, 'latch', () => press('Tab'))
    await press('Space')
    await press('Tab')
    await press('Space')
    await press('m')
    await press('Escape')
    await ticks(5)
    await reload(u)
    assert.equal(await frame.locator('#start').textContent(), 'Continue')
    assert.equal(await frame.locator('#mute').getAttribute('aria-pressed'), 'true')
    for (const [i, v] of [
      ['music', 0],
      ['effects', 100],
      ['voices', 1],
    ])
      assert.equal(await frame.locator('#' + i).inputValue(), String(v))
    for (const i of ['latch', 'gentle']) assert.ok(await frame.locator('#' + i).isChecked())
    await press('Enter')
    assert.equal((await info()).pieces, 1)
    await d.expect('pin')
    await press('Shift')
    await press('d')
    await d.expect('roll')
    await press('s')
    await press('Shift')
    await press('s')
    assert.equal((await info()).phase, 'Share')
    await press('Escape')
    await cycle(u, 'toMenu', () => press('Tab'))
    await press('Enter')
    assert.equal((await info()).view, 'menu')
    await cycle(u, 'newRun', () => press('Tab'))
    await press('Enter')
    assert.equal((await info()).view, 'menu')
    await press('Enter')
    assert.equal((await info()).view, 'story')
    await press('Escape')
    assert.equal((await info()).pieces, 0)
  })

  await run('rescue', { mode: 'keys', width: 1120, height: 700 }, async (u, d) => {
    const { ticks, press, page, info } = u
    await enter(u)
    await d.place('t', 336, 480)
    await d.roll(1)
    await page.keyboard.up('a')
    await ticks(115)
    await d.expect('pin')
    assert.match((await info()).tip, /snout/)
    await d.place('t', 336, 480)
    await d.roll(-1)
    await d.place('t', 704, 480, 1)
    await d.roll(-1)
    await page.keyboard.up('a')
    await ticks(101)
    await d.expect('pin')
    assert.match((await info()).tip, /Remake/)
    await d.place('t', 336, 480)
    await d.roll(1)
    await press('Shift')
    await ticks(2)
    await d.expect('lock')
    await d.roll(1)
    await d.lift()
    await d.pair(1)
    await d.place('d', 347, 211)
    await d.place('d', 467, 278, 1)
    await d.roll(-1)
    await page.keyboard.up('a')
    await ticks(185)
    assert.equal((await info()).pieces, 1)
    await d.lift()
    await d.pair(1)
    await d.share()
    await d.pair(2)
    await d.pair(3)
    await d.pair(4)
    await press('u')
    await page.keyboard.down('a')
    await d.roll(-1)
    await d.lift()
    assert.equal((await info()).pieces, 4)
    await d.pair(4)
    await d.thread()
    await d.finish()
    assert.match(await page.locator('#stats').textContent(), /4 slips/)
  })

  await run(
    'pressure-and-retry',
    { mode: 'touch', width: 390, height: 844, embedded: true, storage: false },
    async (u, d) => {
      const { ticks, click, frame, info } = u
      await enter(u)
      assert.equal(await frame.locator('#backHome').count(), 1)
      assert.ok(await frame.locator('#backHome').isHidden())
      await d.pump()
      assert.match(await frame.locator('#compact').textContent(), /78%/)
      await d.pump()
      await d.pump()
      assert.equal((await info()).phase, 'Pop')
      await ticks(80)
      await d.again()
      assert.equal((await info()).phase, 'Shape')
      await click('#toggle')
      assert.match(await frame.locator('#storageNote').textContent(), /unavailable/)
      await click('#resume')
      await d.five()
      await d.thread()
      await ticks(77)
      await d.place('d', 613, 211)
      await ticks(210)
      assert.equal((await info()).view, 'ending')
      assert.match(await frame.locator('#endText').textContent(), /Two beats/)
      await d.again()
      assert.equal((await info()).pieces, 0)
    },
  )

  await run('pad-and-night', { mode: 'pad' }, async (u, d) => {
    const { button, frame, ticks, info } = u
    await button(9)
    assert.ok((await info()).paused)
    await cycle(u, 'music', () => button(13))
    await button(14)
    assert.equal(await frame.locator('#music').inputValue(), '52')
    await button(1)
    await enter(u)
    await d.pump()
    await d.pump()
    await d.pump()
    await ticks(88)
    assert.equal((await info()).view, 'ending')
    await d.again()
    assert.equal((await info()).phase, 'Shape')
    await d.five()
    await d.thread()
    await d.finish()
    await d.again()
    assert.match(await frame.locator('#chapter').textContent(), /Night/)
    await d.five()
    await d.thread()
    await d.finish()
    assert.match(await frame.locator('#stats').textContent(), /★ Night shift/)
    await button(1)
    await cycle(u, 'windowBtn', () => button(13))
    await button(0)
    assert.match(await frame.locator('#endKicker').textContent(), /The shop window/)
    await button(13)
    await button(0)
    assert.match(await frame.locator('#chapter').textContent(), /Act I/)
  })

  await run('story', { mode: 'touch', width: 390, height: 844 }, async (u, d) => {
    const { click, frame, ticks, info, shot } = u
    await click('#start')
    await frame.waitForFunction(() => window.decodes.length === 3, null, { polling: 20 })
    await ticks(66)
    const line = () => frame.locator('#line').textContent()
    assert.match(await line(), /Last kid/)
    await click('#toggle')
    await click('#captions')
    assert.equal(await line(), '')
    await click('#captions')
    await click('#resume')
    await ticks(443)
    assert.match(await line(), /unfolding/)
    await ticks(765)
    assert.equal((await info()).view, 'table')
    await d.five()
    await d.thread()
    await d.catchIt()
    await ticks(177)
    assert.equal((await info()).view, 'story')
    let n = 0
    const seen = new Set()
    while ((await info()).view === 'story' && n++ < 52) {
      const id = await frame.locator('#still').getAttribute('src')
      if (!seen.has(id)) {
        seen.add(id)
        await frame.evaluate(() => document.querySelector('#still').decode())
        if (process.env.FRAMES) await shot('ending-' + id.split('/').pop().split('.')[0])
      }
      await ticks(67)
    }
    assert.ok([...seen].some((p) => p.endsWith('scared-phone.webp')))
    assert.ok([...seen].some((p) => p.endsWith('home-phone.webp')))
    assert.equal((await info()).view, 'ending')
    await reload(u)
    assert.ok(await frame.locator('#windowBtn').isVisible())
    await click('#windowBtn')
    assert.match(await frame.locator('#stats').textContent(), /All ears accounted for/)
    const card = u.page.waitForEvent('download')
    await click('#savePhoto')
    const photo = await card
    assert.equal(photo.suggestedFilename(), 'just-a-dog-birthday.png')
    const data = await readFile(await photo.path())
    assert.equal(data.toString('ascii', 1, 4), 'PNG')
    assert.equal(data.readUInt32BE(16), 1728)
    assert.equal(data.readUInt32BE(20), 1192)
    assert.equal((await info()).view, 'ending')
  })
} finally {
  await browser.close()
  server?.close()
}
if (failed) process.exitCode = 1
