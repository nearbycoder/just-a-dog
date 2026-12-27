// Exercise real resizes without reloading. FRAMES writes screenshots to .local.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { serve } from '../scripts/serve.mjs'
import { setupPage, driver } from './session.mjs'
const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const browser = await chromium.launch()
const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [768, 1024],
  [720, 720],
  [1024, 768],
  [568, 320],
  [667, 375],
  [844, 390],
  [932, 430],
  [1280, 720],
  [1440, 900],
  [1920, 800],
]
let issues = []
try {
  const u = await setupPage(browser, base, { mode: 'touch', motion: 'reduce' })
  const { page, frame, ticks, click, shot, info } = u
  const set = async (w, h) => {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(45)
    await frame.evaluate(() =>
      Promise.all([
        document.fonts.ready,
        ...[...document.images]
          .filter((i) => i.src && i.getClientRects().length)
          .map((i) => i.decode()),
      ]),
    )
    await ticks(2)
  }
  const grid = async (label, screens = sizes) => {
    for (const [w, h] of screens) {
      await set(w, h)
      const check = await frame.evaluate(() => {
        const $ = (id) => document.querySelector(id)
        const result = []
        const boxes = [...document.querySelectorAll('button,a,input')].filter(
          (b) =>
            !b.disabled &&
            b.getClientRects().length &&
            !b.closest('[inert]') &&
            (!$('#panel').open || b.closest('#panel')) &&
            !b.closest('#options,#help'),
        )
        for (const b of boxes) {
          const name = b.id || b.dataset.do || b.textContent
          const r = b.getBoundingClientRect()
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          if (!b.contains(hit)) result.push([name, 'covered', hit?.id || hit?.className])
          if (
            r.x < -0.2 ||
            r.right > innerWidth + 0.2 ||
            r.top < -0.2 ||
            r.bottom > innerHeight + 0.2
          )
            result.push([name, 'outside', Math.round(r.x), Math.round(r.top)])
          if (b.scrollWidth > b.clientWidth + 4)
            result.push([name, 'clipped', b.scrollWidth - b.clientWidth])
        }
        if ($('#game').dataset.view === 'table' && !$('#panel').open) {
          const g = $('#guide').getBoundingClientRect(),
            c = $('.chapter').getBoundingClientRect()
          if (c.bottom > g.y + 1 && c.right > g.x + 2 && g.bottom > c.top)
            result.push(['header overlap', Math.round(c.right - g.x), Math.round(c.bottom - g.y)])
        }
        return result
      })
      if (check.length) issues.push([label, w, h, check])
      if (process.env.FRAMES) await shot(label + '-' + w)
    }
  }
  await grid('title')
  await click('#start')
  await ticks(2)
  await grid(
    'booth',
    sizes.filter(([w]) => [320, 390, 768, 720, 1024, 844, 1280, 1920].includes(w)),
  )
  await click('#next')
  await click('#next')
  await ticks(3)
  await grid('unfold', [
    [320, 568],
    [390, 844],
    [768, 1024],
    [667, 375],
    [1280, 720],
  ])
  await click('#skip')
  await ticks(12)
  await grid('order')
  await click('#toggle')
  await grid('options', [
    [320, 568],
    [390, 844],
    [768, 1024],
    [568, 320],
    [667, 375],
    [1280, 720],
  ])
  await click('#resume')
  const d = driver(u)
  await d.five()
  await grid('five', [
    [320, 568],
    [390, 844],
    [768, 1024],
    [720, 720],
    [568, 320],
    [667, 375],
    [1280, 720],
  ])
  await d.thread()
  await ticks(129)
  await grid('catch', [
    [320, 568],
    [390, 844],
    [720, 720],
    [844, 390],
    [1280, 720],
  ])
  await ticks(120)
  assert.equal((await info()).phase, 'Pop')
  await grid('pop', [
    [320, 568],
    [390, 844],
    [667, 375],
    [1280, 720],
  ])
  await ticks(89)
  await grid('retry', [
    [320, 568],
    [390, 844],
    [768, 1024],
    [568, 320],
    [667, 375],
    [1280, 720],
  ])
  await d.again()
  await d.five()
  await d.thread()
  await d.finish()
  await grid('souvenir')
  await click('.endActions button:first-child')
  await click('#toggle')
  await click('#toMenu')
  await grid('return')
  await click('#windowBtn')
  await grid('gallery')
  assert.deepEqual(u.errors, [])
  console.log('Layout problems', JSON.stringify(issues))
  if (issues.length) process.exitCode = 1
} finally {
  await browser.close()
  server?.close()
}
