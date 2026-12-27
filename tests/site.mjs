// Exercise the actual Pages tree or an exact local copy at BASE_URL.
// A second HTTP origin reads the movie and VTT the way a directory site can.
import { chromium, firefox, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { serve } from '../scripts/serve.mjs'
const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const name = process.env.BROWSER || 'chromium'
const browser = await { chromium, firefox, webkit }[name].launch({
  executablePath: process.env.BROWSER_PATH || undefined,
})
const errors = []
const host = createServer((req, res) => {
  const file = req.url === '/original' ? 'trailer.mp4' : 'trailer-720.mp4'
  res.setHeader('Content-Type', 'text/html')
  res.end(
    '<!doctype html><title>Second origin</title><video controls playsinline crossorigin="anonymous" src="' +
      base +
      'media/' +
      file +
      '"><track kind="captions" default src="' +
      base +
      'media/trailer.vtt" srclang="en"></video>' +
      '<audio crossorigin="anonymous" src="' +
      base +
      'audio/which-head.mp3"></audio>' +
      '<button id="voice" onclick="document.querySelector(&quot;audio&quot;).play()">Voice</button>',
  )
})
await new Promise((ready) => host.listen(0, '127.0.0.1', ready))
const cross = 'http://127.0.0.1:' + host.address().port + '/'
function track(page) {
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
  })
  page.setDefaultTimeout(15_000)
  return page
}
async function movie(page, label, original = false) {
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v.error || (v.readyState >= 2 && v.textTracks[0]?.cues?.length > 0)
  })
  const meta = await page.evaluate(() => {
    const v = document.querySelector('video')
    const track = v.textTracks[0]
    return {
      src: v.currentSrc,
      width: v.videoWidth,
      height: v.videoHeight,
      duration: v.duration,
      controls: v.controls && v.hasAttribute('playsinline'),
      sound: !v.muted && v.volume > 0,
      tracks: v.textTracks.length,
      language: track.language,
      mode: track.mode,
      cues: track.cues?.length,
      err: v.error?.message || null,
    }
  })
  assert.deepEqual(meta, {
    src: base + (original ? 'media/trailer.mp4' : 'media/trailer-720.mp4'),
    width: original ? 1600 : 1280,
    height: original ? 900 : 720,
    duration: 46,
    controls: true,
    sound: true,
    tracks: 1,
    language: 'en',
    mode: 'showing',
    cues: 18,
    err: null,
  })
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.3)
  await page.evaluate(() => document.querySelector('video').pause())
  for (const [time, text] of [
    [7.9, 'Underworld'],
    [37.98, 'POP'],
    [40.0, 'Just a Dog'],
    [23.8, 'Air whistles'],
  ]) {
    await page.evaluate((t) => (document.querySelector('video').currentTime = t), time)
    await page.waitForFunction((text) => {
      const v = document.querySelector('video')
      const active = v.textTracks[0].activeCues
      return !v.seeking && active.length === 1 && active[0].text.includes(text)
    }, text)
  }
  const a = await page.evaluate(() => {
    const v = document.querySelector('video')
    return v.webkitAudioDecodedByteCount ?? (v.mozHasAudio ? 1 : v.audioTracks?.length)
  })
  if (a !== undefined) assert.ok(a > 0, 'Decoded sound')
  console.log(
    'PASS',
    name,
    label,
    meta.height + 'p, 46s, 4 seeks, English CC, audio reported',
    a !== undefined,
  )
}
try {
  const page = track(await browser.newPage())
  for (const original of [true, false]) {
    await page.goto(cross + (original ? 'original' : ''))
    await page.evaluate(() => (document.querySelector('track').track.mode = 'showing'))
    await page
      .evaluate(() => document.querySelector('video').play())
      .catch(async () => {
        await page.locator('video').click()
      })
    await movie(page, 'cross-origin MP4', original)
  }
  await page.locator('#voice').click()
  await page.waitForFunction(() => {
    const audio = document.querySelector('audio')
    return audio.ended || audio.error
  })
  const preview = await page.evaluate(() => {
    const audio = document.querySelector('audio')
    return { ok: audio.ended && !audio.error, seconds: audio.duration }
  })
  assert.ok(preview.ok && Math.abs(preview.seconds - 3.85) < 0.12, JSON.stringify(preview))
  console.log('PASS', name, 'cross-origin voice preview through the last sample')
  await page.close()
  for (const [width, height, touch, motion] of [
    [1440, 900, false, 'no-preference'],
    [390, 844, true, 'reduce'],
  ]) {
    const p = track(
      await browser.newPage({
        viewport: { width, height },
        hasTouch: touch,
        reducedMotion: motion,
      }),
    )
    if (touch)
      await p.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('Blocked', 'SecurityError')
          },
        }),
      )
    const tap = async (q) => {
      const el = p.locator(q).first()
      if (touch) await el.tap()
      else await el.click()
    }
    const photo = async (which, full = false) => {
      if (!process.env.FRAMES) return
      await mkdir('.local/checks', { recursive: true })
      await p.screenshot({
        path: '.local/checks/' + name + '-site-' + width + '-' + which + '.png',
        fullPage: full,
      })
    }
    if (touch) {
      // Hold the page artwork and the first movie request so we can close
      // during startup. Releasing either must never play sound behind the page.
      const gate = Promise.withResolvers()
      const hold = async (route) => {
        await gate.promise
        await route.continue()
      }
      await p.route('**/art/title.webp', hold, { times: 1 })
      await p.route('**/media/trailer-720.mp4', hold, { times: 1 })
      try {
        await p.goto(base, { waitUntil: 'domcontentloaded' })
        await tap('[data-screen]')
        assert.match(await p.locator('#cinema h2').textContent(), /Loading/)
        await tap('#cinema .close')
        await p.waitForFunction(() => document.querySelector('video').preload === 'none')
      } finally {
        gate.resolve()
      }
      await p.waitForLoadState('load')
      assert.ok(await p.evaluate(() => document.querySelector('video').paused))
      assert.match(await p.locator('#cinema h2').textContent(), /Official trailer/)
      console.log('PASS', name, 'cancelled early tap')
    } else await p.goto(base)
    await p.evaluate(() => document.fonts.ready)
    assert.match(await p.title(), /Just a Dog/)
    await p.waitForFunction(() => document.querySelector('.backdrop').naturalWidth > 0)
    await photo('title')
    await tap('[data-pet="1"]')
    assert.match(await p.locator('#bark').textContent(), /Again/)
    await tap('#photo')
    assert.equal(await p.locator('#photo').getAttribute('aria-pressed'), 'true')
    await tap('#gallery .next')
    assert.equal(await p.locator('#caption').textContent(), 'Fold the first pair')
    await tap('#zoom')
    await p.keyboard.press('ArrowLeft')
    assert.equal(await p.locator('#lightbox p').textContent(), 'Thread the tail')
    await p.evaluate(() => document.querySelector('#large').decode())
    await photo('zoom')
    if (touch) await tap('#lightbox .close')
    else await p.keyboard.press('Escape')
    await tap('#keys')
    await p.keyboard.press('ArrowRight')
    assert.equal(await p.locator('#click').getAttribute('aria-selected'), 'true')
    await tap('#pad')
    assert.match(await p.locator('#mapping').textContent(), /RB/)
    await tap('#keys')
    if (touch) await tap('#gate')
    else {
      await p.focus('#gate')
      await p.keyboard.press('Enter')
    }
    await p.waitForFunction(() => document.querySelector('#favorNote').textContent.includes('wish'))
    const pieces = await p.evaluate(() => {
      const svg = document.querySelector('.toys').getBoundingClientRect()
      return [...document.querySelectorAll('.piece')].map((el) => {
        const box = el.getBoundingClientRect()
        return [
          (box.left - svg.left) / svg.width,
          (box.bottom - svg.top) / svg.height,
          box.width > box.height,
        ]
      })
    })
    assert.ok(
      pieces.every(
        ([x, y, fallen], i) =>
          fallen && y < 0.95 && y > 0.72 && x > 0.13 && (i === 0 || x > pieces[i - 1][0]),
      ),
      'Fallen dominoes stay on the stand ' + JSON.stringify(pieces),
    )
    await photo('gate')
    await photo('page', true)
    await tap('#gate')
    await tap('[data-screen]')
    await movie(p, 'built-in player ' + width)
    const original = p.locator('#cinema .original[download]')
    assert.equal(await original.getAttribute('href'), 'media/trailer.mp4')
    assert.match(await original.innerText(), /original MP4/i)
    await photo('film')
    for (const [w, h] of touch
      ? [
          [320, 568],
          [390, 844],
          [568, 320],
          [844, 390],
        ]
      : [
          [width, height],
          [1024, 576],
        ]) {
      await p.setViewportSize({ width: w, height: h })
      await p.waitForTimeout(80)
      const visible = await p.evaluate(() => {
        const panel = document.querySelector('#cinema')
        const box = panel.getBoundingClientRect()
        const rect = (q) => panel.querySelector(q).getBoundingClientRect()
        const summary = rect('summary')
        const file = rect('.original')
        return (
          panel.scrollWidth <= panel.clientWidth + 1 &&
          rect('video').top >= box.top &&
          file.bottom <= box.bottom &&
          summary.bottom <= box.bottom &&
          (summary.right <= file.left || summary.top >= file.bottom)
        )
      })
      assert.ok(visible, 'Player controls and download at ' + w + '×' + h)
      await photo('film-' + w + 'x' + h)
    }
    await p.setViewportSize({ width, height })
    if (!touch && name === 'chromium') {
      await p.locator('#cinema video').focus()
      await p.keyboard.press('Space')
      await p.waitForFunction(() => !document.querySelector('video').paused)
      await p.keyboard.press('Space')
      await p.waitForFunction(() => document.querySelector('video').paused)
      const [download] = await Promise.all([p.waitForEvent('download'), original.click()])
      assert.equal(download.suggestedFilename(), 'trailer.mp4')
      assert.ok(
        (await readFile(await download.path())).equals(await readFile('site/media/trailer.mp4')),
      )
      await download.delete()
      console.log('PASS native keyboard playback and exact original download')
    }
    await tap('summary')
    assert.ok(await p.locator('#cinema details p').first().isVisible())
    await tap('summary')
    await p.evaluate(() => (document.querySelector('video').textTracks[0].mode = 'disabled'))
    await tap('#cinema .close')
    await tap('#counter [data-screen]')
    await p.waitForFunction(() => !document.querySelector('video').paused)
    assert.equal(
      await p.evaluate(() => document.querySelector('video').textTracks[0].mode),
      'disabled',
    )
    await tap('#cinema .close')
    await p.waitForFunction(() => document.querySelector('video').paused)
    for (const w of touch
      ? [320, 375, 430, 600, 680, 720]
      : [681, 768, 851, 1024, 1280, 1680, 1920]) {
      await p.setViewportSize({ width: w, height: touch ? 780 : 900 })
      await p.waitForTimeout(50)
      const problems = await p.evaluate(() => {
        const issues = []
        for (const link of document.querySelectorAll('button,a')) {
          if (!link.getClientRects().length || link.className === 'skip' || link.closest('dialog'))
            continue
          const r = link.getBoundingClientRect()
          if (r.x < -0.5 || r.right > innerWidth + 0.5) issues.push(link.outerHTML.slice(0, 64))
        }
        const $ = (sel) => document.querySelector(sel).getBoundingClientRect()
        if ($('h1').y < $('#hero').y || $('.billboard .watch').bottom > $('#hero').bottom)
          issues.push('Billboard')
        if (document.body.scrollWidth > innerWidth + 1) issues.push('Horizontal scroll')
        return issues
      })
      assert.deepEqual(problems, [], 'width ' + w + ' · ' + JSON.stringify(problems))
    }
    await tap('.billboard a.play')
    await p.waitForURL(base + 'play/')
    await p.waitForFunction(() => !document.querySelector('#start')?.disabled)
    await tap('#start')
    await tap('#skip')
    assert.equal(await p.locator('#mat').getAttribute('data-phase'), 'Shape')
    await p.close()
    console.log('PASS', name, 'website', width, motion)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server?.close()
  host.close()
}
