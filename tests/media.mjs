// Compare the delivery encode with the published master, packet by packet.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const masterPath = 'site/media/trailer.mp4'
const webPath = process.argv[2] || 'site/media/trailer-720.mp4'
function probe(file) {
  const { streams, packets } = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_streams',
        '-show_packets',
        '-show_data_hash',
        'sha256',
        '-show_entries',
        'stream:packet=stream_index,pts_time,dts_time,duration_time,flags,size,data_hash',
        '-of',
        'json',
        file,
      ],
      { maxBuffer: 4 * 1024 * 1024 },
    ),
  )
  assert.deepEqual(
    streams.map((s) => s.codec_type),
    ['video', 'audio'],
    file + ' uses external captions',
  )
  const [video, audio] = streams
  assert.equal(video.codec_name, 'h264')
  assert.equal(video.pix_fmt, 'yuv420p')
  assert.equal(video.avg_frame_rate, '30/1')
  assert.equal(audio.codec_name, 'aac')
  assert.equal(audio.profile, 'LC')
  assert.equal(audio.channels, 2)
  assert.equal(audio.sample_rate, '48000')
  for (const track of streams) {
    assert.equal(Number(track.start_time), 0)
    assert.equal(Number(track.duration), 46)
  }
  return {
    video,
    frames: packets.filter((p) => p.stream_index === video.index),
    sound: packets.filter((p) => p.stream_index === audio.index),
  }
}

const master = probe(masterPath)
const web = probe(webPath)
assert.deepEqual([master.video.width, master.video.height], [1600, 900])
assert.deepEqual([web.video.width, web.video.height], [1280, 720])
assert.equal(web.video.profile, 'High')
assert.equal(web.video.field_order, 'progressive')
assert.equal(web.video.sample_aspect_ratio, '1:1')
assert.ok(web.video.level <= 31)
assert.equal(web.video.color_space, master.video.color_space)
assert.equal(web.video.color_range, master.video.color_range)
assert.ok(web.video.bit_rate >= 2_000_000 && web.video.bit_rate <= 2_400_000)
const bytes = readFileSync(webPath)
const moov = bytes.indexOf('moov')
assert.ok(moov > 0 && moov < bytes.indexOf('mdat'), 'Movie index must precede media data')

assert.equal(web.sound.length, master.sound.length)
assert.ok(web.sound.length > 0 && web.sound[0].data_hash?.startsWith('SHA256:'))
for (const [i, packet] of web.sound.entries()) {
  assert.deepEqual(packet, master.sound[i], 'AAC bytes or timing changed at packet ' + i)
}

const byTime = (a, b) => a.pts_time - b.pts_time
const frames = web.frames.toSorted(byTime)
const source = master.frames.toSorted(byTime)
assert.equal(frames.length, 46 * 30)
assert.equal(frames.length, source.length)
let lastKey = 0
let longest = 0
assert.ok(frames[0].flags.includes('K'))
for (const [i, frame] of frames.entries()) {
  assert.equal(frame.pts_time, source[i].pts_time)
  assert.equal(frame.duration_time, source[i].duration_time)
  if (frame.flags.includes('K')) lastKey = i
  longest = Math.max(longest, i - lastKey + 1)
}
assert.ok(longest <= 60, 'Over two seconds between seek points')

// Test actual one-second windows in both presentation and decode order.
// The encoder's VBV maximum alone permits larger bursts at cuts.
function peakRate(sequence) {
  let window = 0
  let peak = 0
  for (let i = 0; i < sequence.length; i++) {
    window += 8 * Number(sequence[i].size)
    if (i >= 30) window -= 8 * Number(sequence[i - 30].size)
    peak = Math.max(peak, window)
  }
  return peak
}
const peak = Math.max(peakRate(frames), peakRate(web.frames))
assert.ok(peak <= 2_850_000, 'One-second video peak ' + peak)
console.log(
  'PASS',
  bytes.length,
  'bytes,',
  frames.length,
  'frames,',
  web.video.bit_rate,
  'bps average,',
  peak,
  'bps peak, longest GOP',
  longest,
  'frames,',
  web.sound.length,
  'identical stereo AAC packets',
)
