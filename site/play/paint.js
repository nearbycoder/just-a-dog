// A little paint box for the stage. Coordinates are local to each piece of rubber.
// Brush grain lives on the material, so stationary pieces never shimmer.
export const TAU = Math.PI * 2
export const cream = '#fff0c8',
  gold = '#ffca42',
  ink = '#0a2729',
  chalk = '#c7ddbd'
export const coral = '#ff6442',
  mint = '#88f5cd'
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const mix = (a, b, t) => a + (b - a) * t
export const ease = (n) => 1 - (1 - clamp(n)) ** 3
export const smooth = (n) => {
  n = clamp(n)
  return n * n * (3 - 2 * n)
}
export function rand(seed) {
  let x = seed
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return x / 4294967296
  }
}
export function ellipse(c, x, y, rx, ry, col, angle = 0, stroke, size = 1) {
  c.beginPath()
  c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), angle, 0, TAU)
  fill(c, col, stroke, size)
}
export function fill(c, color, edge, width = 1) {
  if (color) {
    c.fillStyle = color
    c.fill()
  }
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke()
  }
}
export function path(c, pts, color, edge, width = 1) {
  c.beginPath()
  for (const p of pts) {
    if (!p) c.closePath()
    else if (p.length === 2) c.lineTo(...p)
    else if (p.length === 4) c.quadraticCurveTo(...p)
    else c.bezierCurveTo(...p)
  }
  fill(c, color, edge, width)
}
export function pill(c, x, y, w, h, r, col, edge, size = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  fill(c, col, edge, size)
}
export function word(c, str, x, y, size, col, font = 'Bill', align = 'center', weight = 400) {
  c.font = weight + ' ' + size + 'px ' + font + ', sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = col
  c.fillText(str, x, y)
}
export function star(c, x, y, r, color, angle = 0, points = 5) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = (TAU * i) / (points * 2),
      d = i % 2 ? r * 0.44 : r
    c.lineTo(Math.sin(a) * d, -Math.cos(a) * d)
  }
  c.closePath()
  fill(c, color)
  c.restore()
}
export function rays(c, x, y, start, r = 44, n = 3, col = gold) {
  c.save()
  c.translate(x, y)
  c.rotate(start)
  for (let i = 0; i < n; i++) {
    c.save()
    c.rotate((i - (n - 1) / 2) * 0.37)
    path(
      c,
      [
        [r, 1],
        [r + 23 + (i % 2) * 10, -4],
        [r + 21 + (i % 2) * 10, 4],
        [r, 3],
      ],
      col,
    )
    c.restore()
  }
  c.restore()
}
export function arrow(c, x, y, angle, color = cream, size = 13) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  path(
    c,
    [
      [-size, -size * 0.68],
      [0, 0],
      [-size, size * 0.68],
    ],
    null,
    color,
    size * 0.34,
  )
  c.restore()
}
let grain
function speckles(c) {
  if (grain) return grain
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 166
  const b = canvas.getContext('2d'),
    noise = rand(3168)
  const data = b.createImageData(166, 166)
  for (let i = 0; i < data.data.length; i += 4) {
    const highlight = noise() > 0.52
    data.data[i] = highlight ? 255 : 41
    data.data[i + 1] = highlight ? 240 : 4
    data.data[i + 2] = highlight ? 200 : 1
    data.data[i + 3] = Math.floor(28 * noise() ** 2)
  }
  b.putImageData(data, 0, 0)
  for (let i = 0; i < 630; i++) {
    const x = noise() * 166,
      y = noise() * 166
    path(
      b,
      [
        [x, y],
        [x + noise() * 6, y - noise() * 6],
      ],
      null,
      noise() < 0.5 ? '#fff8dd15' : '#25001515',
      noise() + 0.3,
    )
  }
  grain = c.createPattern(canvas, 'repeat')
  return grain
}
export function grainFill(c) {
  c.fillStyle = speckles(c)
  c.fill()
}

// The shaded ellipsoid has a deep, transparent lower edge, a caustic from
// inside the lower wall and a stripe reflecting the booth canopy. All lobes
// share a light direction, independent of the axis of the inflation.
export function latex(c, x, y, w, h, angle = 0, pressure = 56, shadow = 1) {
  if (w < 0.5 || h < 0.5) return
  c.save()
  c.translate(x, y)
  const hi = clamp((pressure - 48) / 52)
  if (shadow) {
    ellipse(c, 3, 8, w + 1, h + 3, 'rgba(0,12,23,' + 0.21 * shadow + ')', angle)
    ellipse(c, 2, 5, w, h + 2, 'rgba(23,3,19,' + 0.3 * shadow + ')', angle)
  }
  c.rotate(angle)
  c.scale(w, h)
  const a = -2.08 - angle
  const lx = Math.cos(a),
    ly = Math.sin(a)
  const grad = c.createRadialGradient(lx * 0.4, ly * 0.4, 0, 0, 0, 1.04)
  for (const [t, col] of [
    [0, '#ff7947'],
    [0.29, '#ff4325'],
    [0.53, '#f2251c'],
    [0.74, '#d31318'],
    [0.88, '#990b14'],
    [0.94, '#c71b15'],
    [0.988, '#fc4b29'],
    [1, '#490618'],
  ])
    grad.addColorStop(t, col)
  ellipse(c, 0, 0, 1, 1, grad, 0, '#640d19', 1.45 / Math.min(w, h))
  c.save()
  c.rotate(a + Math.PI * 0.5)
  // The threshold reflection widens continuously as air enters.
  const band = 0.054 + hi ** 2 * 0.15
  path(
    c,
    [
      [-0.65, -0.51],
      [-0.49, -0.82, -0.1, -0.93, 0.22, -0.79],
      [0.3, -0.74 + band, 0.17, -0.74 + band, 0.03, -0.76 + band],
      [-0.29, -0.79 + band, -0.5, -0.63 + band, -0.65, -0.51],
    ],
    '#fff5dbef',
  )
  ellipse(c, 0.34, -0.69, 0.057, 0.03 + hi * 0.02, '#ffeed7de', 0.43)
  ellipse(c, -0.27, -0.714, 0.17, 0.027, '#fff', -0.15)
  path(
    c,
    [
      [0.87, 0.1],
      [0.87, 0.66, 0.22, 1, -0.25, 0.78],
      [0.21, 0.83, 0.69, 0.64, 0.87, 0.1],
    ],
    '#ff6f3dd9',
  )
  path(
    c,
    [
      [0.66, 0.4],
      [0.51, 0.64, 0.31, 0.66],
    ],
    null,
    '#ffac697d',
    0.028,
  )
  if (pressure >= 83) {
    c.beginPath()
    c.arc(0, 0, 0.93, -2.33, 0.38)
    fill(c, null, 'rgba(255,248,216,' + (0.38 + 0.62 * hi) + ')', 0.033 + hi * 0.025)
  }
  c.restore()
  c.scale(1 / w, 1 / h)
  ellipse(c, 0, 0, w * 0.99, h * 0.99, speckles(c))
  c.restore()
}

export function sausage(c, x, y, b, d, r, air = 55, shade = 1, stretch = 0) {
  latex(
    c,
    (x + b) / 2,
    (y + d) / 2,
    Math.hypot(x - b, y - d) / 2 + r * 0.36 + stretch,
    r,
    Math.atan2(d - y, b - x),
    air,
    shade,
  )
}

export function join(c, x, y, r = 14, angle = 0, spin = 0, locked = false) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  const g = c.createLinearGradient(0, -r, 0, r)
  g.addColorStop(0, '#ffc39d')
  g.addColorStop(0.17, '#f84629')
  g.addColorStop(0.52, '#c50e18')
  g.addColorStop(1, '#6b0413')
  pill(c, -r * 1.18, -r, r * 2.36, r * 2, r * 0.7, g, '#710f11', 1.7)
  for (let i = -1; i <= 1; i++) {
    const px = i * r * 0.69
    path(
      c,
      [
        [px - r * 0.41, -r * 0.83],
        [px + r * 0.62, -r * 0.32, px - 0.16 * r, r * 0.51, px + 0.43 * r, r * 0.81],
      ],
      null,
      '#7b0d16b8',
      r * 0.18,
    )
    path(
      c,
      [
        [px - r * 0.37, -r * 0.87],
        [px + r * 0.54, -r * 0.1, px, r * 0.24],
      ],
      null,
      locked ? '#ffa06a' : '#ffdc97',
      r * 0.14,
    )
  }
  if (spin) {
    c.rotate(spin)
    c.beginPath()
    for (let i = 0; i < 42; i++) {
      const a = i * 0.23,
        d = r * (0.08 + i / 26)
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    fill(c, null, '#641510', 5.9)
    fill(c, null, '#fff4bf', 3.6)
  }
  c.restore()
}

export function eye(c, x, y, r, dx = 0, dy = 0, blink = 1, tilt = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  if (blink < 0.13)
    path(
      c,
      [
        [-r, 0],
        [0, 5, r, 0],
      ],
      null,
      '#4c1514',
      3.5,
    )
  else {
    c.scale(1, blink)
    ellipse(c, 1, 2, r, r * 1.05, '#53161b88')
    ellipse(c, 0, 0, r, r * 1.04, '#fff0ce', 0, '#eac599', 0.8)
    grainFill(c)
    ellipse(c, dx * r, dy * r, r * 0.44, r * 0.5, '#211618')
    ellipse(c, dx * r + 1.2, dy * r - r * 0.19, r * 0.1, r * 0.1, '#fff5ca')
  }
  c.restore()
}

export function face(c, id, t, look, alarmed = false) {
  c.save()
  if (id === 0) c.rotate(-0.05)
  if (id === 2) c.rotate(0.08)
  const blink = alarmed ? 1 : clamp((Math.abs(((t * 60 + id * 77) % 227) - 115) - 1) / 4)
  const u = clamp(look[0], -1, 1) * 0.27,
    v = clamp(look[1], -1, 1) * 0.24
  const grin = id === 1 && !alarmed
  if (alarmed) {
    ellipse(c, 0, 27, 12, 15, '#3e1012')
    ellipse(c, 1, 35, 8, 5, '#ff8a77')
  } else if (grin) {
    path(
      c,
      [
        [-35, 7],
        [-11, 25, 15, 22, 33, 8],
        [29, 57, -27, 60, -35, 7],
      ],
      '#381315',
      '#590d13',
      2.2,
    )
    c.save()
    c.rotate(0.08 * Math.sin(t * 6))
    path(
      c,
      [
        [17, 31],
        [17, 48, 6, 65, -9, 63],
        [-30, 60, -20, 33, -8, 30],
        [1, 28, 9, 26, 17, 31],
      ],
      '#ff9282',
      '#7b2220',
      2,
    )
    path(
      c,
      [
        [1, 32],
        [-6, 41, -6, 47],
      ],
      null,
      '#d95254',
      2,
    )
    c.restore()
  } else if (id === 0) {
    path(
      c,
      [
        [-21, 28],
        [-16, 10, -6, 38, 0, 24],
        [8, 12, 14, 39, 22, 22],
      ],
      null,
      '#411218',
      4,
    )
  } else {
    path(
      c,
      [
        [-24, 27],
        [-11, 8, 15, 24, 19, 34],
      ],
      null,
      '#421319',
      4.5,
    )
    path(
      c,
      [
        [7, 22],
        [13, 20, 17, 18],
        [16, 28],
      ],
      '#feedd0',
      '#451717',
      1.6,
    )
  }
  const r = alarmed ? 23 : 19
  for (const side of [-1, 1]) {
    const x = side * (r + 0.3),
      y = -20 + side * 1.3
    eye(
      c,
      x,
      y,
      r,
      u - side * 0.19 + (id === 0 ? 0.13 : id === 2 ? -0.13 : 0),
      v - 0.01,
      blink,
      0.13 * side,
    )
    c.save()
    c.translate(x, y)
    c.scale(side, 1)
    if (id === 0 || alarmed)
      path(
        c,
        [
          [-12, -25],
          [-6, -17, 5, -15, 15, -14],
        ],
        null,
        '#3c1616',
        6,
      )
    if (id === 2 && !alarmed)
      path(
        c,
        [
          [-15, -5],
          [-2, -7, 8, -12, 21, -15],
        ],
        null,
        '#381319',
        7,
      )
    c.restore()
  }
  ellipse(c, 0, 0, 16, 10.6, '#281519', 0.07, '#4f0e11', 1.5)
  ellipse(c, -4, -4, 7, 2.4, '#fbdaba', -0.19)
  c.restore()
}

export function head(c, i, x, y, s, clock, look, panic = false, nod = 0) {
  const air = s.air[i],
    q = clamp((air - 44) / 56)
  const width = clamp(0.95 + (s.pin[i] - 326) / 1240, 0.84, 1.1),
    lean = (s.slant[i] || 0) * 0.004
  const pressure = air < 44 ? 0.4 + (0.6 * air) / 44 : 1 + q * q * (panic ? 0.96 : 0.43)
  const shrink = clamp((air - 8) / 30, 0.15, 1)
  const ears = clamp((s.span[i] || 350) / 355, 0.64, 1.27)
  const tucked = s.span[i] && s.span[i] < [368, 358, 347][i] - 39
  c.save()
  c.translate(x, y + (1 - shrink) * 28)
  c.rotate([-0.23, 0.028, 0.2][i] + lean + nod)
  c.scale(pressure * width, pressure * (0.81 + 0.19 * shrink))
  const r = 61
  for (const d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    c.translate(14, -r + 12)
    c.rotate(0.06 * Math.sin(clock * 4 + i * 3 + d) + lean * d - (tucked && d === 1 ? -1.18 : 0))
    c.scale(ears, ears)
    sausage(c, 0, 8, 42, -26, 19, air)
    sausage(c, 42, -25, 82, 35, 21.8, air)
    c.restore()
  }
  latex(c, 0, 1, 65, 61, 0, air)
  c.save()
  c.translate(i === 0 ? 8 : i === 2 ? -8 : 0, 0)
  face(c, i, clock, look, panic || air < 31)
  c.restore()
  c.restore()
}

export function ghost(c, s) {
  c.save()
  c.globalAlpha = 0.76
  c.setLineDash([4, 8])
  const sketch = (x, y, w, h, a = 0) => ellipse(c, x, y, w, h, '#abd0b307', a, '#c0dbc3a3', 2.4)
  if (s.made < 4) {
    sketch(453, 373, 22, 60, 0.22)
    sketch(404, 375, 23, 60, 0.38)
  }
  if (s.made < 5) {
    sketch(594, 376, 22, 59, 0.1)
    sketch(644, 379, 21, 58, -0.09)
    c.beginPath()
    c.moveTo(670, 312)
    c.bezierCurveTo(741, 180, 827, 325, 762, 332)
    c.bezierCurveTo(719, 336, 723, 286, 765, 297)
    fill(c, null, '#c0dbc3a3', 2.7)
  }
  if (s.made < 4) sketch(540, 311, 127, 43, 0.035)
  for (let i = 0; i < 3; i++) {
    if (i < s.made) continue
    const [x, y] = heads[i]
    c.save()
    c.translate(x, y)
    c.rotate([-0.23, 0.028, 0.2][i])
    sketch(0, 0, 65, 62)
    for (let d of [-1, 1]) {
      sketch(34 * d, -60, 34, 18, -0.65 * d)
      sketch(76 * d, -43, 19, 44, -0.58 * d)
    }
    ellipse(c, 0, 0, 14, 9, '#bcdbca61')
    for (let d of [-1, 1]) ellipse(c, d * 15, -18, 4, 7, '#bcdbca70')
    c.restore()
    const angle = Math.atan2(267 - y, 462 - x)
    sketch((x + 462) / 2, (y + 267) / 2, Math.hypot(x - 462, y - 267) / 2 - 15, 23, angle)
  }
  if (!s.made) ellipse(c, 467, 278, 35, 23, null, 0, '#c0dbc3aa', 2.4)
  c.restore()
}

export const heads = [
  [286, 159],
  [480, 108],
  [678, 158],
]
export function dog(c, s, t, look, opts = {}) {
  const { nods = [0, 0, 0], full = false } = opts
  const panic = s.phase === 4
  if (!full) ghost(c, s)
  if (!s.made && !full) return
  const count = full ? 5 : s.made
  const wag = Math.sin(t * 3.8)
  if (count >= 5 && (s.threaded || full)) {
    c.save()
    c.translate(649, 307)
    c.rotate(0.055 * wag)
    sausage(c, 2, 3, 55, -58, 21, 49)
    sausage(c, 58, -57, 109, -30, 18, 54)
    join(c, 109, -24, 12, 0.6)
    sausage(c, 109, -25, 94, 5, 14, 54)
    latex(c, 81, 4, 17, 12, -0.45)
    c.restore()
  }
  const leg = (i, x, back) => {
    const factor = clamp(s.span[i] / (i === 3 ? 299 : 336), 0.66, 1.34)
    const end = 417 + (factor - 1) * 79 + (back ? -6 : 0)
    const off = (i === 3 ? -24 : 22) + (s.slant[i] || 0) * 0.25
    sausage(c, x, 333, x + off, end, back ? 22 : 25, s.air[i])
    latex(c, x + off - 7, end, back ? 26 : 28, 16, -0.15, s.air[i])
  }
  if (count >= 4) leg(3, 482, true)
  if (count >= 5) leg(4, 571, true)
  if (count >= 4) latex(c, 538, 315, 131, 48, 0.035, 59)
  if (count >= 4) leg(3, 432, false)
  if (count >= 5) leg(4, 624, false)
  const order = [0, 2, 1]
  for (const i of order) {
    if (i >= count) continue
    const [x, y] = heads[i]
    const offset = Math.sin(t * 3.24 + i) * 3
    sausage(c, 459 + 13 * i, 266, x, y + offset, 26, s.air[i])
  }
  for (const i of order
    .slice()
    .sort((a, b) => (a === s.danger && panic ? 1 : b === s.danger && panic ? -1 : 0))) {
    if (i >= count) continue
    const [x, y] = heads[i],
      nod = nods[i] || 0
    const j = panic && i === s.danger
    head(
      c,
      i,
      x + nod * 30,
      y + Math.sin(t * 3.24 + i) * 3,
      s,
      t,
      look,
      j || (panic && i === 1),
      nod,
    )
  }
  if (count > 0) {
    c.save()
    c.translate(467, 278)
    c.rotate(0.09)
    if (!s.valve) {
      latex(c, 0, 0, 58, 17, 0, 57)
      join(c, 0, 0, 14, 0.15, 0, true)
      path(
        c,
        [
          [0, 31],
          [-37, 7, -6, -6, 0, 11],
          [13, -5, 29, 11, 0, 31],
        ],
        '#f8ae29',
        '#8e3518',
        1.8,
      )
      ellipse(c, -7, 11, 4, 2, '#fff2a8', -0.5)
    } else {
      ellipse(c, 0, 0, 38, 27, '#07272894', 0, '#851923', 12)
      ellipse(c, 0, -2, 38, 27, null, 0, '#ff4b2b', 8)
      ellipse(c, 0, -3, 38, 26, null, 0, '#ffc194', 1.8)
    }
    c.restore()
  }
}
