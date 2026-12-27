// Only the clock and the read-only Gamepad API are virtualized. The browser
// receives normal mouse, keyboard or touch events. There is no game debug API.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { camera } from '../site/play/mat.js'
import { K } from '../site/play/engine.js'

export async function setupPage(
  browser,
  base,
  {
    width = 1280,
    height = 800,
    mode = 'keys',
    motion = 'no-preference',
    embedded = false,
    storage = true,
    scale = 1,
    clock = true,
  } = {},
) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: mode === 'touch',
    reducedMotion: motion,
  })
  const errors = [],
    fetched = [],
    audio = []
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    fetched.push([new URL(r.url()).pathname, r.status()])
    if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
  })
  await page.addInitScript(
    ({ mode, clock, storage }) => {
      if (!storage)
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('Storage blocked', 'SecurityError')
          },
        })
      if (clock) {
        let now = 0,
          raf = 0
        const list = new Map()
        window.requestAnimationFrame = (f) => {
          list.set(++raf, f)
          return raf
        }
        window.cancelAnimationFrame = (i) => list.delete(i)
        window.advanceFrames = (n, stride = 1) => {
          while (n > 0) {
            const step = Math.min(n, stride)
            now += step
            const current = [...list.values()]
            list.clear()
            for (const cb of current) cb((now * 1000) / 60)
            n -= step
          }
        }
      }
      if (mode === 'pad') {
        const sim = {
          id: 'Standard mapping (simulated)',
          mapping: 'standard',
          index: 0,
          connected: true,
          axes: [0, 0, 0, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
        }
        window.pad = sim
        Object.defineProperty(navigator, 'getGamepads', { value: () => [sim] })
      }
      // Observe real WebAssembly instantiation and media decoding without
      // changing the module, memory, input sequence or decoded buffers.
      window.wheelReports = 0
      window.addEventListener(
        'wheel',
        () => {
          window.wheelReports++
        },
        { passive: true },
      )
      window.seenBuilds = []
      const Original = WebAssembly.Instance
      WebAssembly.Instance = new Proxy(Original, {
        construct(target, args) {
          const obj = new target(...args)
          window.seenBuilds.push(Object.keys(obj.exports))
          return obj
        },
      })
      window.decodes = []
      if (window.AudioContext) {
        const fn = AudioContext.prototype.decodeAudioData
        AudioContext.prototype.decodeAudioData = function (...args) {
          const result = fn.apply(this, args)
          result?.then(
            (b) => window.decodes.push([b.numberOfChannels, b.duration, b.sampleRate]),
            () => {},
          )
          return result
        }
      }
    },
    { mode, storage, clock },
  )
  let frame = page
  if (embedded) {
    // A loopback parent on a different port models the host arcade. Chromium
    // blocks navigations to loopback from an opaque about:blank parent.
    const outer = createServer((_, res) => {
      res.setHeader('Content-Type', 'text/html')
      res.end(
        '<!doctype html><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style><iframe allow="gamepad; autoplay; fullscreen" src="' +
          base +
          'play/"></iframe>',
      )
    })
    await new Promise((ready) => outer.listen(0, '127.0.0.1', ready))
    page.once('close', () => outer.close())
    await page.goto('http://127.0.0.1:' + outer.address().port + '/arcade')
    frame = page.frames()[1]
  } else await page.goto(base + 'play/')
  await frame.waitForFunction(
    () =>
      !document.querySelector('#start')?.disabled &&
      document.querySelector('#game')?.dataset.view === 'menu',
    null,
    { polling: 50 },
  )
  await frame.evaluate(() => document.fonts.ready)
  if (embedded && mode === 'keys') await page.keyboard.press('Tab')
  const ticks = async (n = 1, stride = 4) => {
    if (clock) await frame.evaluate(([n, stride]) => window.advanceFrames(n, stride), [n, stride])
    else await page.waitForTimeout((n * 1000) / 60)
  }
  const at = async (selector) => {
    await frame.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect.target?.matches('.paper') && a.playState === 'running')
          .map((a) => a.finished.catch(() => {})),
      ),
    )
    const b = await frame.locator(selector).boundingBox()
    assert.ok(b, 'Visible ' + selector)
    return [b.x + b.width * 0.5, b.y + b.height * 0.5]
  }
  const click = async (d, e) => {
    const [x, y] = typeof d === 'string' ? await at(d) : [d, e]
    if (mode === 'touch') await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
  }
  const press = (key) => page.keyboard.press(key)
  const button = async (n) =>
    frame.evaluate((n) => {
      window.pad.buttons[n] = { pressed: true, value: 1 }
      window.advanceFrames(1)
      window.pad.buttons[n] = { pressed: false, value: 0 }
      window.advanceFrames(1)
    }, n)
  const info = () =>
    frame.evaluate(() => {
      const $ = (q) => document.querySelector(q)
      return {
        phase: $('#mat').dataset.phase,
        pieces: +$('#mat').dataset.pieces,
        action: $('#mat').dataset.action,
        view: $('#game').dataset.view,
        tip: $('#tip').innerText,
        method: $('#method').innerText,
        buttons: [...document.querySelectorAll('#dock button.next')].map((b) => b.dataset.do),
        focus: document.activeElement?.id,
        height: innerHeight,
        width: innerWidth,
        top: $('#hud').getBoundingClientRect().bottom + Math.max(4, innerHeight * 0.009),
        bottom: $('#dock').getBoundingClientRect().height + 5,
        paused: $('#panel').open,
      }
    })
  const transform = async () => {
    const s = await info()
    return camera(
      s.width,
      s.height,
      s.top,
      s.bottom,
      K[s.phase?.toUpperCase()] ?? (s.phase === 'Catch' ? K.LEAK : K.SHAPE),
    )
  }
  const shot = async (name) => {
    await mkdir('.local/checks', { recursive: true })
    await page.screenshot({ path: '.local/checks/' + name + '.png', timeout: 8000 })
  }
  const ui = {
    page,
    frame,
    mode,
    errors,
    fetched,
    audio,
    ticks,
    click,
    press,
    button,
    info,
    transform,
    shot,
    at,
  }
  await ticks(2)
  return ui
}

export async function enter(u) {
  if (u.mode === 'keys') await u.press('Enter')
  else if (u.mode === 'pad') await u.button(0)
  else await u.click('#start')
  await u.ticks(3)
  if ((await u.info()).view === 'story') {
    if (u.mode === 'keys') await u.press('Escape')
    else if (u.mode === 'pad') await u.button(1)
    else await u.click('#skip')
  }
  await u.ticks(18)
  assert.equal((await u.info()).view, 'table')
}

export function driver(u) {
  const { mode, ticks, page, click, button, press, info, transform } = u
  const tool = (id) => click('[data-do="' + id + '"]')
  const roll = async (dir) => {
    const cw = dir > 0
    if (mode === 'keys' || mode === 'hybrid') await press(cw ? 'w' : 's')
    else if (mode === 'pad') await button(cw ? 5 : 4)
    else if (mode === 'mouse') {
      // Mouse.wheel returns before dispatch on a compositor thread.
      const before = await u.frame.evaluate(() => window.wheelReports)
      await page.mouse.wheel(0, cw ? -130 : 130)
      await u.frame.waitForFunction((n) => window.wheelReports > n, before, { polling: 10 })
    } else await tool(cw ? 'cw' : 'ccw')
    await ticks(3)
  }
  const place = async (k, x, y, who = 0) => {
    if (mode === 'keys') {
      await press('Shift')
      await page.keyboard.down(who ? 'd' : 'a')
    } else if (mode === 'pad') {
      await button(12)
      await button(who ? 0 : 2)
    } else {
      const [sx, sy] = (await transform())[k].screen(x, y)
      if (mode === 'hybrid') {
        await page.mouse.move(sx, sy)
        await page.keyboard.down(who ? 'd' : 'a')
      } else await click(sx, sy)
    }
    await ticks(3)
  }
  const move = async (k, x, y, from) => {
    if (mode === 'keys') await press('Shift')
    else if (mode === 'pad') await button(12)
    else {
      const mat = (await transform())[k]
      if (mode === 'touch' || mode === 'mouse') await click(...mat.screen(x, y))
      else {
        const [sx, sy] = mat.screen(...from)
        await page.mouse.move(sx, sy)
        await page.mouse.move(...mat.screen(x, y), { steps: 11 })
      }
    }
    await ticks(4)
  }
  const lift = async () => {
    if (mode === 'keys' || mode === 'hybrid') {
      await page.keyboard.up('a')
      await page.keyboard.up('d')
    }
  }
  const release = async () => {
    if (mode === 'pad') await button(1)
    else if (mode === 'keys' || mode === 'hybrid') await lift()
    else await tool('drop')
    await ticks(2)
  }
  const again = async () => {
    if (mode === 'pad') await button(0)
    else if (mode === 'keys') await press('Enter')
    else await click('.endActions button:first-child')
    await ticks(20)
  }
  const pump = async () => {
    if (mode === 'keys' || mode === 'hybrid') await press('Space')
    else if (mode === 'pad') await button(3)
    else await tool('pump')
    await ticks(37)
  }
  const expect = async (action) => {
    const s = await info()
    assert.equal(s.action, action, mode + ' expected ' + action + ' · ' + JSON.stringify(s))
  }
  // Aim at the approximate centre of each *drawn* range. The last three
  // parts move. Re-align slides through the normal UI if the guide asks.
  const pair = async (i) => {
    const a = [336, 390, 304, 364, 318][i],
      b = a + [368, 358, 347, 299, 336][i]
    await place('t', a, 480)
    await expect('roll')
    await roll(1)
    await expect('pin')
    await ticks(14)
    await place('t', b, 480, 1)
    if ((await info()).action === 'slide') await ticks(12)
    await expect('roll')
    await roll(-1)
    await expect('fold')
    await move('t', a + 11, 469, [b, 480])
    await expect('lock')
    await roll([1, -1, 1, -1, 1][i])
    await lift()
    await ticks(19)
    const after = await info()
    assert.equal(after.pieces, i + 1, mode + ' ' + JSON.stringify(after))
  }
  const share = async () => {
    await place('d', 347, 211)
    await place('d', 467, 278, 1)
    await roll(-1)
    // A replacement head can inherit a balanced split after a collar slip.
    assert.ok(['wait', 'lock'].includes((await info()).action))
    for (let i = 0; i < 40 && (await info()).action === 'wait'; i++) await ticks(4)
    await expect('lock')
    await ticks(12)
    await roll(1)
    await lift()
    await ticks(19)
    assert.equal((await info()).phase, 'Shape')
  }
  const five = async () => {
    await pair(0)
    await pair(1)
    await share()
    await pair(2)
    await pair(3)
    await pair(4)
  }
  const thread = async () => {
    await place('d', 467, 278)
    await roll(-1)
    await place('d', 846, 396, 1)
    await move('d', 467, 278, [846, 396])
    await expect('lock')
    await roll(1)
    await expect('release')
    await release()
    await ticks(142)
    assert.equal((await info()).phase, 'Catch')
  }
  const catchIt = async (right = false) => {
    await ticks(79)
    await place('d', right ? 613 : 347, 211)
    await expect('lock')
    await ticks(30)
    await roll(-1)
    await release()
    await ticks(145)
  }
  const finish = async () => {
    await catchIt()
    if ((await info()).phase === 'Catch') await catchIt(true)
    await ticks(61)
    assert.equal((await info()).phase, 'Won')
    await ticks(92)
    assert.equal((await info()).view, 'story')
    if (mode === 'pad') await button(1)
    else if (mode === 'keys') await press('Escape')
    else await click('#skip')
    await ticks(16)
    assert.equal((await info()).view, 'ending')
  }
  return {
    tool,
    roll,
    place,
    move,
    lift,
    release,
    pump,
    again,
    expect,
    pair,
    share,
    five,
    thread,
    catchIt,
    finish,
  }
}
