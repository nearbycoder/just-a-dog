// Draw from the saved Blood snapshot. Each photograph carries the pressure,
// angle, ear length and four feet that actually made it to the party.
import { cream, ink, gold, grainFill, path, word, dog, ellipse, star } from './paint.js'

export function postcard(state, time, counter, logo) {
  const canvas = document.createElement('canvas')
  canvas.width = 1728
  canvas.height = 1192
  const c = canvas.getContext('2d')
  const red = '#b43622'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.imageSmoothingQuality = 'high'
  const paper = c.createLinearGradient(0, 0, 1728, 1192)
  paper.addColorStop(0, '#f1c781')
  paper.addColorStop(0.37, '#fff6db')
  paper.addColorStop(1, '#f5d6a1')
  c.beginPath()
  c.rect(0, 0, 1728, 1192)
  c.fillStyle = paper
  c.fill()
  grainFill(c)
  c.drawImage(counter, 28, 28, 1672, 941)
  c.save()
  c.translate(310, 526)
  c.rotate(-0.075)
  if (logo.naturalWidth) c.drawImage(logo, -203, -233, 406, 406)
  else word(c, 'Just a Dog', 0, -27, 88, cream)
  word(c, state.night ? 'Night shift' : 'The last order', 0, 207, 56, cream, 'Note', 'center', 700)
  c.restore()
  for (const [x, y, r] of [
    [552, 296, 17],
    [1575, 668, 18],
    [1581, 372, 26],
    [632, 791, 22],
    [1395, 790, 9],
    [1610, 331, 8],
  ])
    star(c, x, y, r, gold, x / 4)
  // Keep a generous margin for a large, over-pumped muzzle.
  const scale = state.air.slice(0, 3).some((n) => n > 80) ? 1.34 : 1.49
  c.save()
  c.translate(1088, 573)
  c.scale(scale, scale)
  c.translate(-475, -223)
  ellipse(c, 517, 426, 259, 23, '#00191972')
  dog(c, state, 0, [-0.26, -0.14], { full: true })
  c.restore()
  c.save()
  c.translate(406, 1074)
  c.rotate(-0.038)
  word(c, 'He came to my party!', 0, 0, 80, ink, 'Note', 'center', 700)
  path(
    c,
    [
      [373, 19],
      [297, -74, 367, -60, 374, -26],
      [415, -87, 450, -45, 373, 19],
    ],
    null,
    red,
    7,
  )
  c.restore()
  c.save()
  c.setLineDash([10, 12])
  path(
    c,
    [
      [858, 1011],
      [858, 1153],
    ],
    null,
    '#a966458c',
    3,
  )
  c.restore()
  const stats = [
    ['EARS', state.ears],
    ['PUMPS', state.pumps],
    ['SLIPS', state.losses],
    ['TIME', time],
  ]
  for (const [j, [key, value]] of stats.entries()) {
    const x = 986 + 192 * j
    word(c, key, x, 1040, 29, red, 'Round', 'center', 1000)
    word(c, String(value), x, 1101, 63, ink)
  }
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'just-a-dog-' + (state.night ? 'night-shift' : 'birthday') + '.png'
  a.click()
}
