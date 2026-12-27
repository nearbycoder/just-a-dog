// Pointer capture, hardware-shaped viewports and recovery on an isolated browser.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { serve } from '../scripts/serve.mjs'
import { setupPage, enter, driver } from './session.mjs'
const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const browser = await chromium.launch()
try {
  for (const [width, height, t, b, s] of [
    [390, 844, 47, 34, 0],
    [844, 390, 0, 21, 47],
    [320, 568, 0, 0, 0],
    [768, 1024, 24, 20, 0],
  ]) {
    const u = await setupPage(browser, base, { width, height, scale: 2, mode: 'touch' })
    const { page, ticks, click, info, transform, shot } = u,
      d = driver(u)
    // Only the device chrome is simulated. These are the four insets our
    // stylesheet normally gets from the platform's safe-area environment.
    await page.addStyleTag({
      content: '#game{--t:' + t + 'px;--b:' + b + 'px;--l:' + s + 'px;--r:' + s + 'px}',
    })
    if (process.env.FRAMES) await shot('safe-menu-' + width)
    await enter(u)
    // Grab away from the ring and slide in. Then drag the two twisted
    // points into contact, using Chromium's actual touch pointer events.
    const mat = (await transform()).t
    const pipe = await page.context().newCDPSession(page)
    const emit = async (type, x, y) => {
      const [a, b] = mat.screen(x, y)
      await pipe.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: a, y: b, id: 4 }],
      })
      await ticks(2)
    }
    await emit('touchStart', 182, 480)
    await d.expect('slide')
    await emit('touchMove', 336, 480)
    await emit('touchEnd', 336, 480)
    await d.expect('roll')
    await d.roll(1)
    await d.place('t', 704, 480, 1)
    await d.roll(-1)
    await emit('touchStart', 704, 480)
    for (let i = 1; i <= 12; i++)
      await emit('touchMove', 704 - 30 * i, 480 - 74 * Math.sin((Math.PI * i) / 12))
    await emit('touchEnd', 344, 480)
    await d.expect('lock')
    if (process.env.FRAMES) await shot('safe-fold-' + width)
    await d.roll(1)
    await d.pair(1)
    await d.share()
    await d.pair(2)
    await d.pair(3)
    await d.pair(4)
    if (process.env.FRAMES) await shot('safe-tail-' + width)
    await d.thread()
    await d.finish()
    await u.at('.endActions button:first-child')
    if (process.env.FRAMES) await shot('safe-won-' + width)
    assert.equal((await info()).view, 'ending')
    await click('.endActions button:last-child')
    await click('#windowBtn')
    assert.match(await page.locator('#endKicker').textContent(), /shop window/)
    await u.at('.endActions button:first-child')
    if (process.env.FRAMES) await shot('safe-window-' + width)
    if (width === 390) {
      const ready = page.waitForEvent('download')
      await click('#savePhoto')
      const card = await ready
      assert.equal(card.suggestedFilename(), 'just-a-dog-birthday.png')
      const data = await readFile(await card.path())
      assert.equal(data.toString('ascii', 1, 4), 'PNG')
      assert.equal(data.readUInt32BE(16), 1728)
      assert.equal(data.readUInt32BE(20), 1192)
      if (process.env.FRAMES) await card.saveAs('.local/checks/postcard.png')
    }
    await click('.endActions button:first-child')
    await click('#toggle')
    await click('#toMenu')
    await click('#newRun')
    assert.equal((await info()).view, 'menu')
    assert.match(await page.locator('#newRun').textContent(), /Discard/)
    if (process.env.FRAMES) await shot('safe-return-' + width)
    await click('#start')
    assert.equal((await info()).view, 'table')
    assert.match(await page.locator('#chapter').textContent(), /Night/)
    assert.deepEqual(u.errors, [])
    console.log('PASS', width, 'two touch drags, safe areas, win and saved portrait')
    await page.close()
  }
  for (const mode of ['keys', 'pad', 'mouse']) {
    const u = await setupPage(browser, base, { mode })
    const { page, ticks, press, info, button, transform } = u,
      d = driver(u)
    await enter(u)
    if (mode === 'pad') {
      await button(12)
      await page.evaluate(() => {
        window.pad.axes[0] = -0.83
        window.advanceFrames(22)
        window.pad.axes[0] = 0
      })
      await button(2)
      await d.expect('slide')
      await button(12)
      await d.expect('roll')
      assert.equal(await page.locator('[data-do=left] b').textContent(), 'X')
      await button(5)
      await button(1)
    } else if (mode === 'keys') {
      await press('Shift')
      await page.keyboard.down('ArrowLeft')
      await ticks(25)
      await page.keyboard.up('ArrowLeft')
      await page.keyboard.down('a')
      await d.expect('slide')
      await press('Shift')
      await ticks(2)
      await d.expect('roll')
      await press('w')
      await page.keyboard.up('a')
    } else {
      const t = (await transform()).t
      await page.mouse.move(...t.screen(512, 480))
      await page.mouse.down({ button: 'right' })
      await d.expect('slide')
      await page.mouse.move(...t.screen(336, 480), { steps: 12 })
      await page.mouse.up({ button: 'right' })
      await ticks(3)
      await d.expect('roll')
      await d.roll(1)
      await d.release()
    }
    await ticks(53)
    await d.expect('pin')
    assert.match((await info()).tip, /Catch/)
    await d.place('t', 336, 480, 1)
    await ticks(178)
    await d.expect('pin')
    assert.match((await info()).tip, /next gold/)
    assert.deepEqual(u.errors, [])
    await page.close()
    console.log('PASS', mode, 'manual aim, slide and catch')
  }
} finally {
  await browser.close()
  server?.close()
}
