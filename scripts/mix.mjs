// Mix the public, edited stems at 48 kHz. Audio sources are generated, never
// synthesized by the build. Keep the music audible under speech and preserve
// the tiny pause between the second beat and the squeak.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import effects from '../site/audio/effects.js'

const rate = 48000,
  frames = 46 * rate,
  output = new Float32Array(frames * 2)
const samples = (s) => Math.round(s * rate)
const json = (p) => JSON.parse(readFileSync(p, 'utf8'))
const split = json('site/audio/read.json')
const cues = json('.local/rushes/cues.json')
const start = [0.37, 4.84, 10.03, 14.06, 28.58, 34.55, 39.08]
function load(src, channels = 1) {
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      'site/audio/' + src + '.mp3',
      '-ar',
      String(rate),
      '-ac',
      String(channels),
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 28_000_000 },
  )
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
}
function clip(data, offset, duration, t, gain, speed = 1, pan = 0) {
  const n = samples(duration / speed),
    a = samples(offset),
    b = samples(t)
  for (let i = 0; i < n && i + b < frames; i++) {
    const j = i * speed + a,
      f = j - Math.floor(j)
    const v =
      ((data[Math.floor(j)] || 0) * (1 - f) + (data[Math.floor(j) + 1] || 0) * f) *
      gain *
      Math.min(1, i / 215, (n - i) / 420)
    output[(i + b) * 2] += v * (1 - Math.max(0, pan))
    output[(i + b) * 2 + 1] += v * (1 + Math.min(0, pan))
  }
}
const reads = load('read')
const music = load('parade', 2)
const fx = load('effects')
// Envelopes use a crossfade before the spoken phrases rather than riding
// the little breaths between words.
for (let j = 0; j < frames; j++) {
  const t = j / rate
  let talk = 0
  for (let i = 0; i < split.length; i++)
    talk = Math.max(
      talk,
      Math.min(1, (t - start[i] + 0.38) / 0.4, (start[i] + split[i][1] + 0.31 - t) / 0.52),
    )
  const amount = (1 - 0.61 * talk) * 1.06
  for (let k = 0; k < 2; k++) output[j * 2 + k] = (music[j * 2 + k] || 0) * amount
}
for (const [i, [offset, duration]] of split.entries())
  clip(reads, offset, duration, start[i], i < 5 ? 0.92 : 0.98)
for (const [t, name, gain, speed] of cues) {
  let [offset, duration] = effects[name]
  if (name === 'squeal') duration = (37.57 - t) * speed
  const pan = name === 'pinch' ? -0.16 : name === 'grip' ? 0.16 : 0
  clip(
    fx,
    offset,
    duration,
    t,
    gain * (t >= 28.5 && t < 33.5 ? 0.46 : t > 18.74 && t < 28.5 ? 0.76 : 0.87),
    speed,
    pan,
  )
}
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    '-',
    '-af',
    'alimiter=limit=0.826:attack=4:release=95:level=0:latency=1,afade=t=out:st=45:d=1',
    '-c:a',
    'pcm_s24le',
    '.local/rushes/master.wav',
  ],
  { input: Buffer.from(output.buffer) },
)
