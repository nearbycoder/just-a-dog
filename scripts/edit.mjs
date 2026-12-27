// Assemble the edit without an editor project or any private media. FFmpeg
// cuts between uncropped gameplay and close-ups from the same take.
import { execFileSync } from 'node:child_process'
import { mkdir, copyFile, link, unlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const base = fileURLToPath(new URL('../', import.meta.url))
const rush = join(base, '.local/rushes'),
  reel = join(base, '.local/assembly')
const media = join(base, 'site/media')
const fmt = (n) => String(n).padStart(4, '0') + '.jpg'
if (!existsSync(join(rush, 'cues.json'))) throw Error('Run npm run shoot first.')
await mkdir(reel, { recursive: true })
for (let i = 0; i < 1380; i++) {
  const input = join(rush, i < 1167 ? fmt(i) : 'card.jpg'),
    out = join(reel, fmt(i))
  if (existsSync(out)) await unlink(out)
  try {
    await link(input, out)
  } catch {
    await copyFile(input, out)
  }
}
// Frame range, zoom, centre. Slow ease inside shots, hard cuts on beats.
const cuts = [
  [0, 179, 1.26, 1.39, 0.45, 0.419],
  [180, 292, 1.25, 1.305, 0.499, 0.45],
  [345, 409, 1.91, 1.99, 0.471, 0.636],
  [464, 536, 1.94, 2.03, 0.464, 0.638],
  [630, 680, 2.03, 2.03, 0.478, 0.633],
  [827, 893, 1.91, 2.01, 0.486, 0.634],
  [948, 987, 1.77, 1.83, 0.568, 0.59],
  [1080, 1127, 1.48, 1.98, 0.452, 0.458],
  [1146, 1166, 3.62, 3.62, 0.852, 0.786],
  [1167, 1379, 1, 1.031, 0.5, 0.46],
]
const expr = (idx, def) =>
  cuts.reduceRight((next, [a, b, z0, z1, cx, cy]) => {
    const z =
      z0 === z1 ? z0 : z0 + '+(' + z1 + '-' + z0 + ')*(1-cos(PI*(in-' + a + ')/' + (b - a) + '))/2'
    return 'if(between(in,' + a + ',' + b + '),' + [z, cx, cy][idx] + ',' + next + ')'
  }, def)
const vf = [
  'scale=2752:1548:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=bicubic',
  'format=yuv444p',
  "zoompan=z='" +
    expr(0, '1') +
    "':x='iw*(" +
    expr(1, '.5') +
    ")-iw/zoom/2':y='ih*(" +
    expr(2, '.5') +
    ")-ih/zoom/2':d=1:fps=30:s=1600x900",
  'format=yuv420p',
  'setsar=1',
  'fade=t=in:st=0:d=0.28',
  'fade=t=out:st=44.9:d=1.05',
].join(',')
const ff = (args) =>
  execFileSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '2', '-filter_threads', '2', ...args],
    { stdio: 'inherit' },
  )
for (const id of ['first-fold', 'collar', 'thread', 'wrong-neck', 'tail']) {
  ff([
    '-i',
    join(rush, id + '.jpg'),
    '-frames:v',
    '1',
    '-vf',
    'scale=1440:810:flags=lanczos',
    '-q:v',
    '3',
    join(media, id + '.jpg'),
  ])
}
ff([
  '-framerate',
  '30',
  '-i',
  join(reel, '%04d.jpg'),
  '-i',
  join(rush, 'master.wav'),
  '-vf',
  vf,
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-preset',
  'medium',
  '-crf',
  '17',
  '-profile:v',
  'high',
  '-g',
  '60',
  '-maxrate',
  '8500k',
  '-bufsize',
  '17000k',
  '-color_range',
  'tv',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-colorspace',
  'bt709',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-ar',
  '48000',
  '-movflags',
  '+faststart',
  '-t',
  '46',
  '-metadata',
  'title=Just a Dog | Official gameplay trailer',
  '-metadata',
  'artist=nearbycoder',
  join(media, 'trailer.mp4'),
])
