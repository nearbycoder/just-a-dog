// Shoot the release game. Playwright sends the same pointer, button and key
// events a player does. Browser animation frames are metered for a 30 fps edit.
// No state writing, replacement game logic or off-camera level skips.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { serve } from './serve.mjs'
import { setupPage } from '../tests/session.mjs'

const full = process.argv.includes('--full')
const stills = process.argv.includes('--stills')
const fps = 30,
  frame = (t) => Math.round(t * fps)
const output = full ? '.local/rushes' : '.local/proof'
const format = (n) => output + '/' + String(n).padStart(4, '0') + '.jpg'
const media = new Map([
  [frame(8.7), 'photo'],
  [frame(14), 'two-hands'],
  [frame(19.63), 'first-fold'],
  [frame(22.43), 'second-fold'],
  [frame(25.08), 'collar'],
  [frame(26.94), 'three'],
  [frame(27.81), 'paws'],
  [frame(30.17), 'tail'],
  [frame(32.01), 'thread'],
  [frame(34.94), 'one'],
  [frame(37.33), 'wrong-neck'],
  [frame(38.52), 'eyes'],
])
const server = await serve(),
  browser = await chromium.launch()
await mkdir(output, { recursive: true })
const take = []
try {
  const u = await setupPage(browser, server.url, {
    mode: 'hybrid',
    width: 1280,
    height: 720,
    scale: full || stills ? 1.5 : 1,
  })
  const { page, info, transform, ticks, click, press } = u
  const mouse = page.mouse,
    kb = page.keyboard
  const sfx = (name, gain = 1, speed = 1, delay = 0) =>
    take.push([Number((i / fps + delay).toFixed(4)), name, gain, speed])
  let i = 0,
    at = [97, 574],
    section = 't'
  const say = async (msg) => {
    const s = await info()
    const stage = s.view === 'table' ? [s.phase, s.pieces, s.action, s.tip] : []
    console.log('At', i, (i / fps).toFixed(2), msg, '·', s.view, ...stage)
  }
  const check = async (key) => {
    const s = await info()
    assert.equal(s.action, key, 'Frame ' + i + ' wanted ' + key + ' · ' + JSON.stringify(s))
  }
  const expose = async () => {
    if (!full && !media.has(i) && (stills || i % 12 !== 0)) return
    if (i < frame(9.75)) {
      // Scrub the two CSS fold animations through their actual keyframes.
      await page.evaluate(
        (time) => {
          for (const a of document.querySelector('#picture').getAnimations({ subtree: true })) {
            a.pause()
            a.currentTime = Math.max(0, time)
          }
        },
        (i / fps - 6.0) * 1000,
      )
    }
    await page.screenshot({
      path: format(i),
      type: 'jpeg',
      quality: full || stills ? 96 : 85,
      timeout: 12000,
    })
    if (media.has(i)) await copyFile(format(i), output + '/' + media.get(i) + '.jpg')
  }
  // Positions are work-mat coordinates. Each leg of a drag traverses the
  // physical guide in the current viewport, including curved ear folds.
  const until = async (time, to = null, lift = 0, stride = 2) => {
    const start = i,
      end = frame(time)
    if (end < start) throw Error('Out-of-order cut ' + time)
    const next = to && (await transform())[to[0]]
    const src = to && section === to[0] ? at : to?.slice(1)
    for (; i < end; i++) {
      if (to) {
        const t = (i + 1 - start) / (end - start),
          f = t * t * (3 - 2 * t)
        const x = src[0] + (to[1] - src[0]) * f,
          y = src[1] + (to[2] - src[1]) * f - Math.sin(t * Math.PI) * lift
        await mouse.move(...next.screen(x, y))
      }
      await ticks(stride, stride)
      await expose()
    }
    if (to) {
      at = to.slice(1)
      section = to[0]
    }
  }
  const point = (t, x, y = 480, lift = 0) => until(t, ['t', x, y], lift)
  const onDog = (t, x, y, lift = 0, stride = 2) => until(t, ['d', x, y], lift, stride)
  const pinch = async (h) => {
    await kb.down(h)
    sfx(h === 'a' ? 'pinch' : 'grip', 0.65)
  }
  const spin = async (dir = 'w', lock = false) => {
    await check(lock ? 'lock' : 'roll')
    await press(dir)
    sfx(lock ? 'pair' : 'twist', lock ? 0.86 : 0.62, dir === 's' ? 0.94 : 1.06)
    if (lock) sfx('bell', 0.41, 1.1, 0.15)
  }
  const drop = async () => {
    await kb.up('a')
    await kb.up('d')
  }
  // Turn off the built-in captions through Options. The edit has its own
  // narration and a separate English WebVTT track.
  await click('#toggle')
  await click('#captions')
  await click('#resume')
  await click('#start')
  await page.waitForFunction(() => window.decodes.length === 3, null, { polling: 30 })
  await page.evaluate(() => document.querySelector('#still').decode())
  await ticks(3)
  await say('The last order')
  sfx('bell', 0.23, 0.88, 0.16)
  await until(4.84)
  await until(6)
  await click('#next')
  sfx('paper', 0.71, 0.96)
  await until(8.43)
  await until(9.75)
  await click('#skip')
  await say('One balloon')
  await point(10.12, 126, 515)
  await point(10.85, 336, 480, 44)
  await pinch('a')
  await until(11.46)
  await spin()
  await point(12.85, 704, 480, 53)
  await pinch('d')
  await until(13.64)
  await spin('s')
  await until(14.47)
  await kb.up('d')
  sfx('grip', 0.45, 0.74)
  await until(14.67)
  await kb.up('a')
  await point(15.96, 866, 562, 43)
  sfx('spring', 0.82)
  await say('Unravel')
  await until(17.52)
  sfx('unwind', 0.81)
  await until(17.9)
  await point(18.33, 336, 480, 63)
  await pinch('a')
  await until(18.65)
  await spin()
  await point(19.09, 704, 480, 35)
  await pinch('d')
  await until(19.3)
  await spin('s')
  await point(19.97, 345, 464, 102)
  await until(20.08)
  await spin('w', true)
  await drop()
  await say('First lock')
  await until(20.49)
  await point(20.9, 390)
  await pinch('a')
  await until(21.12)
  await spin()
  await point(21.36, 748)
  await pinch('d')
  await until(21.64)
  await spin('s')
  await until(21.71)
  await kb.up('d')
  sfx('whine', 0.6)
  await until(22.07)
  await pinch('d')
  await point(22.62, 399, 479, 99)
  await until(22.71)
  await spin('s', true)
  await drop()
  await say('Shared air')
  await onDog(23.03, 347, 211)
  await pinch('a')
  await onDog(23.36, 467, 278, 27)
  await pinch('d')
  await until(23.64)
  await check('roll')
  await press('s')
  sfx('ooze', 0.8)
  await until(25.46)
  await check('lock')
  await press('w')
  await drop()
  sfx('plonk', 0.8)
  await point(25.76, 304)
  await pinch('a')
  await until(25.91)
  await spin()
  await point(26.13, 651)
  await pinch('d')
  await until(26.34)
  await spin('s')
  await point(26.76, 315, 476, 89)
  await spin('w', true)
  await drop()
  await say('Four feet')
  await point(27.06, 364)
  await pinch('a')
  await until(27.26)
  await spin()
  await point(27.4, 663)
  await pinch('d')
  await until(27.58)
  await spin('s')
  await point(27.92, 375, 481, 74)
  await spin('s', true)
  await drop()
  await point(28.5, 318)
  await pinch('a')
  await until(28.65)
  await spin()
  await point(28.93, 654)
  await pinch('d')
  await until(29.15)
  await spin('s')
  await point(29.8, 329, 482, 94)
  await spin('w', true)
  await drop()
  await say('The last loop')
  await until(30.44)
  await onDog(30.83, 467, 278)
  await pinch('a')
  await until(31.19)
  await check('roll')
  await press('s')
  sfx('ooze', 0.6, 0.94)
  await onDog(31.66, 846, 396, 40)
  await pinch('d')
  await onDog(32.57, 467, 278, 112)
  await check('lock')
  sfx('pair', 0.65)
  await until(32.99)
  await press('w')
  sfx('jingle', 0.63)
  await until(33.72)
  await check('release')
  await drop()
  await until(34.82)
  sfx('beat', 0.84, 0.98)
  await until(35.92)
  sfx('beat', 0.84, 1.09)
  await say('Two beats')
  await until(36.05)
  sfx('squeal', 0.76, 1.3, 0.08)
  await onDog(36.43, 613, 211, 71, 3)
  await pinch('a')
  assert.equal((await info()).phase, 'Catch')
  await say('Wrong cheek')
  while (i < frame(38.4) && (await info()).phase !== 'Pop') await until((i + 1) / fps, null, 0, 3)
  assert.equal((await info()).phase, 'Pop')
  await say('Pop')
  sfx('pop', 1.3, 1, -1 / fps)
  sfx('eyes', 1.18, 1, 0.24)
  await until(38.9)
  await writeFile(output + '/cues.json', JSON.stringify(take, null, 2) + '\n')
  assert.deepEqual(u.errors, [])
  console.log('Finished real gameplay capture ·', i, 'frames')
} finally {
  await browser.close()
  server.close()
}
