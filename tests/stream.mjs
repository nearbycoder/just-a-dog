// Cold start and play through the booth's real player with sound at 512 KiB/s.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { serve } from '../scripts/serve.mjs'

const server = process.env.BASE_URL ? null : await serve()
const base = process.env.BASE_URL || server.url
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const network = await page.context().newCDPSession(page)
  await network.send('Network.enable')
  await network.send('Network.setCacheDisabled', { cacheDisabled: true })
  await network.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 90,
    downloadThroughput: 512 * 1024,
    uploadThroughput: 512 * 1024,
    connectionType: 'cellular3g',
  })
  const requests = []
  page.on('response', (response) => {
    if (response.url().endsWith('.mp4')) requests.push([response.url(), response.status()])
  })
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    const v = document.querySelector('#cinema video')
    const stats = (window.filmStats = { events: [], heard: [], captions: [], overlap: false })
    const track = v.textTracks[0]
    track.addEventListener('cuechange', () => {
      if (!track.activeCues?.length) return
      if (track.activeCues.length > 1) stats.overlap = true
      stats.captions.push(track.activeCues[0].startTime)
    })
    document.querySelector('[data-screen]').addEventListener(
      'click',
      () => {
        const clicked = performance.now()
        for (const type of ['playing', 'waiting', 'stalled', 'pause', 'ended', 'error']) {
          v.addEventListener(type, () => {
            if (type === 'pause' && v.ended) return
            stats.events.push([
              type,
              Math.round(v.currentTime * 1000),
              Math.round(performance.now() - clicked),
              v.buffered.length ? Math.round(v.buffered.end(v.buffered.length - 1) * 1000) : 0,
            ])
          })
        }
        // Pass the player's output to the speakers, sampling PCM along the way.
        const ctx = new AudioContext()
        const meter = ctx.createAnalyser()
        ctx.createMediaElementSource(v).connect(meter).connect(ctx.destination)
        const samples = new Float32Array(meter.fftSize)
        const poll = setInterval(() => {
          meter.getFloatTimeDomainData(samples)
          if (samples.some((s) => Math.abs(s) > 0.01))
            stats.heard[Math.floor(v.currentTime / 5)] = true
        }, 100)
        v.addEventListener('ended', () => clearInterval(poll), { once: true })
      },
      { capture: true, once: true },
    )
  })
  await page.locator('[data-screen]').first().tap()
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      return v.ended || v.error
    },
    null,
    { timeout: 80_000 },
  )
  const stats = await page.evaluate(() => {
    const v = document.querySelector('video')
    const q = v.getVideoPlaybackQuality()
    return {
      ...window.filmStats,
      src: v.currentSrc,
      duration: v.duration,
      error: v.error?.message,
      audioBytes: v.webkitAudioDecodedByteCount,
      muted: v.muted || v.volume === 0,
      tracks: v.textTracks.length,
      mode: v.textTracks[0].mode,
      frames: q.totalVideoFrames,
      dropped: q.droppedVideoFrames,
    }
  })
  console.log('512 KiB/s, 90 ms · event, media ms, elapsed ms, buffered through ms', stats)
  assert.equal(stats.error, undefined)
  assert.equal(stats.src, new URL('media/trailer-720.mp4', base).href)
  assert.ok(
    requests.length && requests.every(([url, status]) => url === stats.src && status === 206),
  )
  assert.equal(stats.duration, 46)
  assert.equal(stats.muted, false)
  assert.ok(stats.audioBytes > 0)
  for (let i = 0; i < 9; i++)
    assert.ok(stats.heard[i], 'Silent at ' + 5 * i + '–' + 5 * (i + 1) + 's')
  assert.equal(stats.tracks, 1)
  assert.equal(stats.mode, 'showing')
  assert.equal(stats.overlap, false)
  assert.equal(stats.captions.length, 18)
  assert.equal(new Set(stats.captions).size, 18)
  const events = stats.events.map(([name]) => name)
  assert.deepEqual(events.slice(events.indexOf('playing')), ['playing', 'ended'])
  assert.ok(stats.frames > 1350 && stats.dropped / stats.frames < 0.01)
  console.log('PASS full 46s, no rebuffering, audible PCM, 18 captions')
} finally {
  await browser.close()
  server?.close()
}
