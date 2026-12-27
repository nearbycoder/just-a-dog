import { K } from './engine.js'
import { direction, focusPoint, gloveKeys } from './direction.js'
import {
  TAU,
  cream,
  gold,
  ink,
  mint,
  coral,
  clamp,
  mix,
  ease,
  rand,
  ellipse,
  fill,
  path,
  pill,
  word,
  star,
  rays,
  arrow,
  grainFill,
  latex,
  sausage,
  join,
  eye,
  face,
  dog,
  heads,
} from './paint.js'
const world = (u, x, y) => ({
  u,
  x,
  y,
  use(c) {
    c.translate(x, y)
    c.scale(u, u)
  },
  screen(a, b) {
    return [x + a * u, y + b * u]
  },
  invert(a, b) {
    return [(a - x) / u, (b - y) / u]
  },
})
const isTube = (k) => k === K.BASE || k === K.TIP

export function camera(w, h, top, bottom, phase) {
  const room = h - bottom - top
  const work = phase === K.SHAPE
  const pad = Math.min(w * 0.014, 18)
  const u = Math.min((w - 2 * pad) / 936, room / 615)
  const zoom = work
    ? Math.min((w - 2 * pad) / 657, (room - 178 * u) / 438, 1.57 * u)
    : Math.min((w - 2 * pad) / (phase === K.TAIL ? 827 : 755), room / 544)
  const height = work ? zoom * 428 + u * 176 : zoom * 478
  const y = top + (room - height) / 2
  const d = world(zoom, w / 2 - zoom * (phase === K.TAIL ? 513 : 491), y - 2 * zoom)
  const t = world(u, w / 2 - u * 500, y + zoom * 428 - u * 411)
  return { w, h, top, bottom, d, t, work, byKey: (k) => (isTube(k) ? t : d) }
}

function halo(c, x, y, r, t, color = gold, focus = true) {
  c.save()
  c.translate(x, y)
  if (focus) {
    c.globalAlpha = 0.17 + 0.08 * Math.cos(t * 4)
    ellipse(c, 0, 0, r + 14, r + 14, color)
  }
  c.globalAlpha = 1
  c.setLineDash([9, 7])
  c.lineDashOffset = -t * 27
  ellipse(c, 0, 0, r + 4, r + 4, null, 0, '#0625259c', 6)
  ellipse(c, 0, 0, r + 4, r + 4, null, 0, color, 3.6)
  c.restore()
}
function tag(c, x, y, str, color = gold, scale = 1, below = false) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.font = '24px Bill, sans-serif'
  const w = c.measureText(str).width + 32
  path(
    c,
    below
      ? [
          [-9, -15],
          [1, -30],
          [10, -15],
        ]
      : [
          [-9, 15],
          [1, 30],
          [10, 15],
        ],
    color,
  )
  pill(c, -w / 2, -21, w, 39, 14, color, ink, 2)
  word(c, str, 0, -0.5, 24, ink)
  c.restore()
}
function arcMeter(c, x, y, r, n, col) {
  c.beginPath()
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(n))
  fill(c, null, '#082023', 10)
  fill(c, null, col, 6)
}
function knotRing(c, x, y, r, col = gold) {
  c.save()
  ellipse(c, x, y, r * 0.32, r + 5, null, 0, '#6c2110', 6)
  ellipse(c, x, y, r * 0.32, r + 5, null, 0, col, 3.6)
  c.restore()
}
function chevrons(c, x1, y1, x2, y2, t, curve = 0, clr = gold) {
  const dx = x2 - x1,
    dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 66) return
  const n = Math.max(2, Math.round(len / 46))
  for (let i = 0; i < n; i++) {
    const u = (((i + t * 1.5) % n) + 0.15) / (n + 0.3)
    const x = mix(x1, x2, u),
      y = mix(y1, y2, u) - curve * Math.sin(Math.PI * u)
    const angle = Math.atan2(dy - curve * Math.PI * Math.cos(Math.PI * u), dx)
    arrow(c, x, y, angle, '#531f1f88', 14)
    arrow(c, x, y, angle, clr, 11)
  }
}

// A variable radius, crimped tube. Integrating the upper and lower outlines
// as a single closed path keeps a pressure packet visible at every pinch.
function hose(c, start, end, y, r, air, glow, crimps, t, softEnd = true) {
  if (end <= start) return
  const pts = []
  const hi = clamp((air - 42) / 58)
  const span = end - start,
    count = Math.max(12, Math.ceil(span / 6))
  for (let i = 0; i <= count; i++) {
    const x = start + (i * span) / count
    let v = (r + Math.min(18, (air - 53) * 0.27)) * (0.99 + 0.012 * Math.sin(x * 0.036 + t * 2))
    if (glow >= 0) v += 19 * Math.exp(-(((x - glow) / 39) ** 2))
    for (const j of crimps) v *= 1 - 0.78 * Math.exp(-(((x - j) / 19) ** 2))
    const a = clamp((x - start) / (r * 1.15)),
      b = clamp((end - x) / (r * 1.4))
    v *= Math.sqrt(1 - (1 - a) ** 2)
    if (softEnd) v *= Math.max(0.21, Math.sqrt(1 - (1 - b) ** 2))
    pts.push([x, v])
  }
  const reverse = pts.slice().reverse()
  c.save()
  c.translate(0, y)
  const outline = [...pts.map(([x, v]) => [x, -v]), ...reverse, null]
  const g = c.createLinearGradient(0, -r - 8, 0, r + 10)
  for (const [p, col] of [
    [0, '#ffac6d'],
    [0.07, '#d02019'],
    [0.19, '#ff4929'],
    [0.33, '#ff6332'],
    [0.48, '#fb3621'],
    [0.66, '#d01318'],
    [0.8, '#9b0a17'],
    [0.91, '#dc251f'],
    [0.97, '#ff7351'],
    [1, '#9a0e21'],
  ])
    g.addColorStop(p, col)
  c.save()
  c.translate(4, 11)
  path(c, outline, '#020b1485')
  c.restore()
  path(c, outline, g, '#71151e', 2)
  grainFill(c)
  const v = pts.slice(2, -2)
  if (v.length) {
    path(
      c,
      [
        ...v.map(([x, r]) => [x, -r * 0.75]),
        ...v
          .slice()
          .reverse()
          .map(([x, r]) => [x, -r * (0.65 - hi ** 2 * 0.36)]),
        null,
      ],
      '#ffe9c8d8',
    )
    c.save()
    c.setLineDash([46, 6, 5, 3, 110, 2, 17, 10])
    path(
      c,
      v.map(([x, r]) => [x, -r * 0.71]),
      null,
      '#fffbe8',
      2.4,
    )
    path(
      c,
      v.map(([x, r]) => [x, r * 0.88]),
      null,
      '#ff7340b3',
      2.5,
    )
    c.restore()
  }
  if (glow >= start && glow <= end) {
    const p = pts[Math.round(((glow - start) / span) * count)]
    ellipse(c, glow, 0, 15, p[1] + 1, null, 0, '#fff7c8', 4)
    arrow(c, glow - 29, 0, Math.PI, cream)
  }
  c.restore()
}

function tube(c, s, t, g, d, shake) {
  c.save()
  const ax = s.ax || s.target_a,
    y = K.AXIS,
    x = s.target_a
  const to = s.to === K.LINE ? (s.bx || s.ax || 786) + 27 : 193
  const glow = s.pulse ? mix(912, to, 1 - s.pulse / 32) : -1
  const start = 107,
    end = 900,
    radial = 39
  if (shake) c.translate(Math.sin(t * 44) * shake, Math.cos(t * 76) * shake * 0.6)
  const press = s.air[s.made]
  const fall = 1 - clamp(s.fx - ax, 0, s.bx - ax) / Math.max(1, s.bx - ax)
  // The feed side remains one connected line even as the working end folds back.
  if (s.tb && s.ta) {
    hose(c, s.fx - 8, end, 481, radial * 0.84, s.air[6], glow, [], t)
    if (Math.abs(s.fy - y) > 10) {
      sausage(c, s.fx, s.fy, s.fx + 46, y, 23, 53)
    }
  } else if (!s.ta) {
    if (s.ax || s.tb) {
      const pinch = s.ax || s.fx
      hose(c, start, pinch + 3, y, radial, press, glow, [], t)
      hose(c, pinch - 2, end, y, radial, s.air[6], glow, s.tb ? [s.fx] : [], t)
      if (s.tb && s.fy !== y) sausage(c, s.fx, s.fy, s.fx, y, 23, 55)
    } else hose(c, start, end, y, radial, press, glow, [], t)
    // Implied divisions are chalk only. Until pinched this is one chamber.
    if (!s.ax) {
      for (const j of [s.target_b]) {
        c.save()
        c.setLineDash([3, 6])
        ellipse(c, j, y, 10, 42, null, 0, '#fff6d572', 2.6)
        c.restore()
      }
    }
  } else {
    hose(c, ax + 3, end, y, radial * 0.92, s.air[6], glow, s.bx ? [s.bx] : [], t)
  }
  // Long, soft uninflated end and rolled nozzle.
  path(
    c,
    [
      [end - 2, y - 9],
      [917, y - 6, 929, y - 4],
      [932, y + 6],
      [914, y + 6, end - 2, y + 10],
    ],
    '#d72120',
    '#7c1613',
    2,
  )
  latex(c, 931, y, 8, 19, 0.05, 57)
  ellipse(c, 933, y, 3.2, 12, '#590f1b')
  if (!s.made) {
    path(c, [[111, y], [78, y - 15], [78, y + 15], null], '#ee321d', '#8b1013', 2)
    join(c, 101, y, 9, 0.1, 0, true)
  }
  if (s.ta) {
    const q = clamp((press - 58) / 42)
    const length = ax - 116
    const factor = clamp(length / 222, 0.63, 1.4)
    const cx = start + length * 0.5,
      r = 58 + q * 22
    latex(c, cx, y, length * 0.5 + 6, r, 0.012 * Math.sin(t * 4), press)
    if (s.made < 3) {
      c.save()
      c.translate(cx - 4, y + 2)
      c.scale(0.87 * factor, 0.87)
      face(c, s.made, t, [1, -0.3], press > 88)
      c.restore()
    }
    if (s.tb) {
      const fx = s.fx,
        fy = s.fy
      const height = (s.bx - ax) * 0.37 * clamp(fall, 0, 1)
      const m = (fx + ax) / 2,
        v = (fy + y) / 2 - height
      const spread = clamp(fall) * 48
      const r = s.made < 3 ? 33 : 37
      sausage(c, ax + 3, y - 2, m - spread, v, r, press)
      sausage(c, m + spread, v, fx, fy, r, press)
      if (spread > 6) sausage(c, m - spread, v, m + spread, v, Math.min(24, spread), press)
      join(c, m, v, 11, 0.2, 0, true)
      if (!g.folded)
        chevrons(c, fx - 14, fy - 34, ax + 34, y - 37, t, Math.min(54, Math.abs(fx - ax) / 2), mint)
    }
    join(c, ax, y, 16, 0.09, t * 2 * s.ta + 0.01)
  }
  if (s.tb) join(c, s.fx, s.fy, 17, -0.07, t * 2 * s.tb + 0.01)
  if (s.air[6] > 80 && (s.ax || s.tb)) {
    const rightmost = s.tb ? s.fx : s.bx || s.ax
    for (let i = 0; i < 3; i++) knotRing(c, Math.min(848, rightmost + 65) + i * 16, y, 47, cream)
  }
  const activeA = !s.ta,
    activeB = s.ta && !s.tb
  if (activeA || activeB) {
    const target = activeA ? x : s.target_b
    const actual = activeA ? s.ax : s.bx
    const span = s.tolerance
    const ready = actual && Math.abs(actual - target) <= span
    const color = ready ? mint : gold
    // Fat chalk brackets indicate the full allowed range.
    for (const side of [-1, 1]) {
      const xx = target + side * span
      path(
        c,
        [
          [xx - side * 12, y - 54],
          [xx, y - 54],
          [xx, y - 40],
        ],
        null,
        color,
        3,
      )
      path(
        c,
        [
          [xx - side * 12, y + 54],
          [xx, y + 54],
          [xx, y + 40],
        ],
        null,
        color,
        3,
      )
    }
    if (!actual || !ready) knotRing(c, target, y, 42)
    if (actual) {
      knotRing(c, actual, y, 17, ready ? mint : coral)
      if (!ready)
        arrow(c, actual + Math.sign(target - actual) * 24, y, actual < target ? 0 : Math.PI, cream)
    }
  }
  if (d.target && isTube(d.target)) {
    const [a, b] = focusPoint(g, s, d)
    const warn = d.urgent,
      color = warn ? coral : d.action === 'lock' ? mint : gold
    const r = d.action === 'fold' ? s.fold_radius * 0.76 : d.action === 'pin' ? 51 : 36
    if (d.action === 'fold' || d.action === 'lock' || warn) halo(c, a, b, r, t, color)
    const cx = d.action === 'fold' || d.action === 'lock' ? a - 15 : a
    const cy = d.action === 'lock' || d.action === 'fold' ? b - 95 : b - 93
    tag(c, cx, cy + Math.sin(t * 4) * 3, d.tag, color, 1.12)
  }
  if (s.unwind) {
    const looseTip = s.tb && !s.grip.includes(K.TIP)
    arcMeter(c, looseTip ? s.fx : ax, looseTip ? s.fy : y, 37, 1 - s.unwind / g.slip, coral)
  }
  if (s.tension)
    arcMeter(
      c,
      s.fx,
      s.fy,
      34,
      1 - s.tension / g.budget,
      s.tension / g.budget > 0.68 ? coral : gold,
    )
  c.restore()
}

function airpath(c, m, n, t, col = cream, r = 14) {
  const [x, y] = m,
    [b, d] = n
  const v = (t * 1.24) % 1
  const px = mix(x, b, v),
    py = mix(y, d, v)
  ellipse(c, px, py, r + 6, r + 6, '#ffdd6c38')
  ellipse(c, px, py, r, r, null, 0, col, 3)
  arrow(c, px, py, Math.atan2(d - y, b - x), col, r * 0.74)
}
function airGauge(c, x, y, n, low, scale = 1) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  const col = n >= 83 ? coral : n >= low ? mint : gold
  pill(c, -61, -17, 122, 34, 14, ink, col, 2)
  pill(c, -47, -5, 93, 10, 5, '#426063')
  pill(c, -47, -5, 0.93 * clamp(n, 0, 100), 10, 5, col)
  const xx = -47 + 0.93 * low
  path(
    c,
    [
      [xx, -11],
      [xx, 11],
    ],
    null,
    cream,
    2.7,
  )
  c.restore()
}
function marker(c, x, y, r, s, t, k, d, threat = false) {
  const held = s.grip.includes(k),
    selected = d.target === k
  const col = threat ? coral : held ? mint : selected ? gold : cream
  halo(c, x, y, r, t, col, selected)
  if (selected && d.tag) {
    const catchTag = s.phase === K.LEAK || k === K.NECK
    const up = catchTag ? r + 49 : k === K.END ? -70 : -r - 45
    tag(
      c,
      x + (catchTag ? (k === K.NECK ? -47 : 47) : 0),
      y + up + 3 * Math.sin(t * 3),
      d.tag,
      col,
      1.08,
      catchTag,
    )
  }
  if (held) {
    ellipse(c, x, y, 14, 14, ink, 0, mint, 2)
    word(c, d.keys[s.grip[0] === k ? 0 : 1], x, y, 18, cream)
  }
}

function tail(c, s, g, t) {
  if (s.threaded) return
  const x = s.tx,
    y = s.ty,
    budget = clamp(g.spare / 265, 0.12, 1.2)
  const reach = budget * 94
  // A bent tube is several strokes of different width, never a flat warp.
  const points = [
    [649, 312],
    [765 + reach, 186, 818, 221 + reach, x, y],
  ]
  for (const [r, color, off] of [
    [35, '#08161bad', 8],
    [33, '#780c16', 2],
    [30, '#c21517', 0],
    [24, '#ec2e1b', -2],
    [11, '#ff5029', -6],
    [3.2, '#ffdbc0', -10],
  ]) {
    c.save()
    c.translate(0, off)
    path(c, points, null, color, r)
    c.restore()
  }
  latex(c, x, y, 27, 21, 0.12, s.air[5])
  join(c, x, y, 12, 0.2, 0, true)
  if (s.valve && !s.threaded) chevrons(c, x - 18, y - 4, K.RING_X + 30, K.RING_Y, t, 39, gold)
}

function particular(c, s, g, t, d) {
  if (s.phase === K.SHARE) {
    if (s.valve) {
      const path = [
        [488, 135],
        [467, 270],
        [646, 173],
      ]
      if (s.drift < 0) path.reverse()
      sausage(c, 467, 267, 648, 173, 19, 50)
      airpath(c, path[0], path[1], t)
      airpath(c, path[1], path[2], t + 0.32)
    }
    if (s.made < 3) {
      const a = s.air[2]
      if (!s.valve) sausage(c, 473, 267, 655, 181, 15, 40)
      c.save()
      c.translate(676, 164)
      c.scale(0.37 + a * 0.012, 0.37 + a * 0.012)
      latex(c, 0, 0, 67, 55, 0, a)
      face(c, 2, t, [-1, 0], a < 38)
      c.restore()
    }
    airGauge(c, 482, 26, s.air[1], 37)
    airGauge(c, 684, 67, s.air[2], 43)
    marker(c, ...g.point(K.NECK), 29, s, t, K.NECK, d)
    marker(c, ...g.point(K.CLASP), 37, s, t, K.CLASP, d)
  }
  if (s.phase === K.TAIL) {
    const soft = s.air[2] < K.MIN_MUZZLE
    if (g.spare < 100 || soft || s.grip.includes(K.REAR))
      marker(c, ...g.point(K.REAR), 30, s, t, K.REAR, d)
    if (soft) {
      airGauge(c, 680, 51, s.air[2], K.MIN_MUZZLE)
      rays(c, 675, 165, -0.41, 89, 3, coral)
      if (s.valve) airpath(c, [477, 267], [637, 183], t, cream)
    }
    if (g.spare >= 100) {
      marker(c, ...g.point(K.CLASP), 35, s, t, K.CLASP, d)
      if (!s.threaded) marker(c, ...g.point(K.END), 32, s, t, K.END, d)
    }
  }
  if (s.pulse && s.phase !== K.SHAPE) {
    const dest = s.to <= 2 ? heads[s.to] : [s.tx, s.ty]
    const f = 1 - s.pulse / 32
    const p =
      f < 0.5
        ? [mix(633, 467, f * 2), mix(337, 278, f * 2)]
        : [mix(467, dest[0], f * 2 - 1), mix(278, dest[1], f * 2 - 1)]
    ellipse(c, ...p, 28, 28, '#ffdfa875', 0, cream, 4)
    arrow(c, ...p, f < 0.5 ? -2.77 : Math.atan2(dest[1] - 278, dest[0] - 467), ink, 12)
  }
  if (s.phase === K.LEAK) {
    const k = s.danger + K.NECK
    const [x, y] = g.point(k)
    const held = s.grip.includes(k)
    if (!held) {
      airpath(c, [476, 160], [465, 262], t, cream, 13)
      airpath(c, [470, 264], [x, y], t + 0.26, cream, 15)
      rays(c, heads[s.danger][0], heads[s.danger][1], s.danger === 0 ? -2.6 : -0.24, 112)
    }
    marker(c, x, y, 44, s, t, k, d, !held)
    if (!held)
      arcMeter(c, x, y, 53, Math.min((101 - s.air[s.danger]) / 44, (s.air[1] - 4) / 48), coral)
  }
  if (s.chain) arcMeter(c, K.RING_X, K.RING_Y, 52, 1 - s.chain / g.limit, coral)
  if (s.phase === K.STAND || s.phase === K.LEAK) {
    c.save()
    c.translate(262, 400)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 75
      ellipse(c, x, 0, 26, 26, j < s.beats ? gold : ink, 0, cream, 3)
      word(c, '' + (j + 1), x, 0, 33, j < s.beats ? ink : cream)
    }
    c.restore()
  }
}

// Tip anchors and wrist coordinates in the three poses on the transparent sheet.
const poses = [
  [168, 522, 611, 236, 347, 640],
  [815, 452, 1123, 28, 1017, 635],
  [1491, 475, 1780, 110, 1677, 632],
]
function glove(c, img, x, y, u, side, pose, rot, extent, held, mark, label) {
  if (!img?.complete || !img.naturalWidth) return
  const [sx, w, ax, ay, wx, wy] = poses[pose]
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.scale(side ? -u : u, u)
  c.scale(0.26, 0.26)
  c.translate(-ax, -ay)
  c.save()
  c.translate(wx, wy)
  c.rotate(0.08)
  const height = Math.min(5200, Math.max(750, extent / u / 0.26))
  const pts = [[-104, -24], [-151, height], [145, height], [98, -24], null]
  path(c, pts, '#f8e7c7', '#38232b', 5)
  c.save()
  c.clip()
  for (let i = 0; i < height + 200; i += 185) {
    path(
      c,
      [[-160, i - 59], [0, i - 7, 175, i - 69], [170, i + 33], [0, i + 87, -170, i + 25], null],
      '#345591',
    )
  }
  const grad = c.createLinearGradient(-120, 0, 116, 0)
  grad.addColorStop(0, '#28194170')
  grad.addColorStop(0.4, '#ffdd9f18')
  grad.addColorStop(1, '#5d221645')
  path(c, pts, grad)
  grainFill(c)
  c.restore()
  c.restore()
  c.drawImage(img, sx, 0, w, 732, sx, 0, w, 732)
  if (held) {
    c.save()
    c.translate(wx, wy - 35)
    c.scale(side ? -1 : 1, 1)
    c.rotate(-rot)
    ellipse(c, 0, 1, 45, 45, mark ? gold : '#183b43', 0, ink, 6)
    word(c, label, 0, 2, 62, mark ? ink : cream)
    c.restore()
  }
  c.restore()
}

// A pair of paper eyes always gets its own receipt on the counter.
function claimStub(c, m) {
  const u = m.t.u
  c.save()
  c.translate(m.w * 0.884, m.h - m.bottom - 60 * u)
  c.scale(u, u)
  c.rotate(-0.12)
  const stub = [
    [-77, -64],
    [77, -64],
    [77, 56],
  ]
  for (let i = 7; i >= 0; i--) stub.push([i * 19 - 6, 48], [i * 19 - 16, 56])
  stub.push(null)
  c.save()
  c.translate(3, 7)
  path(c, stub, '#04131994')
  c.restore()
  path(c, stub, '#ffe7b5', '#c69353', 1.4)
  word(c, 'ORDER  03', 0, -40, 21, ink)
  c.setLineDash([5, 5])
  path(
    c,
    [
      [-60, -23],
      [60, -23],
    ],
    null,
    '#9c5f40',
    1.7,
  )
  path(
    c,
    [
      [-60, 31],
      [60, 31],
    ],
    null,
    '#9c5f40',
    1.7,
  )
  c.restore()
}

export class Stage {
  constructor(canvas, gloves) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.img = gloves
    this.dots = []
    this.hands = []
    this.nods = [0, 0, 0]
    this.flourish = 0
    this.lastPhase = K.SHAPE
    this.scale = 1
    this.animTime = 0
    this.slot = -1
  }
  resize(above, below, phase) {
    const r = this.canvas.getBoundingClientRect()
    const w = Math.max(1, r.width),
      h = Math.max(1, r.height)
    this.scale = Math.min(2, devicePixelRatio || 1, Math.sqrt(3050000 / (w * h)))
    this.canvas.width = Math.round(w * this.scale)
    this.canvas.height = Math.round(h * this.scale)
    const prev = this.m
    this.m = camera(w, h, above, below, phase)
    this.lastPhase = phase
    this.hands = []
    this.dots = this.dots.filter((p) => p.paper && phase === K.POP)
    for (const p of this.dots) {
      p.x0 *= w / prev.w
      p.y0 *= h / prev.h
      p.endX = p.id < 2 ? w * 0.884 + (p.id - 0.5) * this.m.t.u * 33 : (p.endX * w) / prev.w
      p.floor = h - below - ((prev.h - prev.bottom - p.floor) * this.m.t.u) / prev.t.u
    }
  }
  transform(g, phase) {
    if (this.lastPhase !== phase && phase !== K.POP && phase !== K.WON) {
      const next = this.m
      this.m = camera(next.w, next.h, next.top, next.bottom, phase)
      this.lastPhase = phase
    }
  }
  at(x, y, g, drag = false) {
    const m = this.m,
      s = g.state
    const [tx, ty] = m.t.invert(x, y)
    if (!m.work) return m.d.invert(x, y)
    if (drag && isTube(s.grip[s.active])) return [tx, ty]
    const [dx, dy] = m.d.invert(x, y)
    const k = g.pick(tx, ty)
    if (isTube(k)) return [tx, ty]
    if (dy < 403 && g.pick(dx, dy) >= K.NECK) return [dx, dy]
    return [tx, ty]
  }
  event(g, code, reduced) {
    const s = g.state,
      k = s.knot
    const { d, t } = this.m
    if (code === K.CRACK) {
      const origin = s.made >= 3 ? d.screen(488, 229) : t.screen(352, 480)
      this.spray(...origin, 72, true, reduced)
      this.shake = 0.21
    }
    if (code === K.LOCKED) {
      const at = k <= 2 ? heads[k] : g.point(K.NECK + k)
      this.spray(...d.screen(...at), 19, false, reduced)
      this.slot = k
      this.flourish = 0.55
      if (k < 3) this.nods[k] = 0.35
    }
    if ([K.SPILT, K.BACK].includes(code)) {
      this.unmake = 0.6
      this.slot = k
    }
    if ([K.LOOSE, K.TWISTED, K.FOLDED].includes(code)) this.wiggle = 0.28
    if ([K.CAUGHT, K.FIXED, K.SAVED, K.TROPHY, K.THREAD, K.SEAL].includes(code)) {
      this.spray(
        ...d.screen(...(code === K.FIXED ? heads[s.danger] : [467, 261])),
        code === K.TROPHY ? 63 : 12,
        false,
        reduced,
      )
    }
  }
  spray(x, y, n, eyes, reduced) {
    const random = rand(137 + n),
      unit = this.m.t.u
    for (let i = 0; i < (reduced ? Math.min(n, 8) : n); i++) {
      const paper = eyes && i < 6
      const speed = reduced ? 0.24 : 1
      const { bottom, h, w } = this.m
      const endX =
        paper && i < 2
          ? w - 0.116 * w + (i - 0.5) * unit * 33
          : clamp(x + (random() - 0.5) * unit * 864, 30, w - 30)
      const ground = h - bottom - unit * (paper && i < 2 ? 56 + 4 * i : 34 + random() * 46)
      this.dots.push({
        x,
        y,
        dx: (random() - 0.5) * 790 * unit * speed,
        dy: -(random() * 410 + 164) * unit * speed,
        a: TAU * random(),
        da: random() * 16 - 8,
        life: paper ? Infinity : random() * 0.64 + 0.75,
        size: unit * (random() * 7 + 6),
        color: [gold, coral, cream, '#ee5c75', mint][i % 5],
        paper,
        floor: ground,
        endX,
        t: 0,
        x0: x,
        y0: y,
        id: i,
      })
    }
  }
  particles(c, dt, still) {
    const u = this.m.t.u
    for (const p of this.dots) {
      p.t += dt
      p.life -= dt
      p.a += dt * p.da
      p.dy += 918 * u * dt
      if (p.paper) {
        const f = clamp(p.t * (still ? 4 : 1.2))
        p.x = mix(p.x0, p.endX, ease(f))
        p.y = mix(p.y0, p.floor, f * f) - u * (still ? 0 : 156) * Math.sin(f * Math.PI)
        if (f >= 1) p.da = 0
      } else {
        p.x += dt * p.dx
        p.y += dt * p.dy
        if (p.y > p.floor && p.dy > 0) {
          p.dy *= -0.25
          p.dx *= 0.6
          p.y = p.floor
        }
      }
      c.save()
      c.globalAlpha = clamp(p.life * 3)
      c.translate(p.x, p.y)
      c.rotate(p.a)
      if (p.paper) eye(c, 0, 0, u * 15, 0.18, -0.15)
      else if (p.id % 4 === 0) star(c, 0, 0, p.size, p.color)
      else pill(c, -p.size, -p.size * 0.48, p.size * 1.9, p.size * 0.95, 1, p.color)
      c.restore()
    }
    this.dots = this.dots.filter((p) => p.life > 0)
  }
  draw(g, ui, dt) {
    const c = this.ctx,
      s = g.state
    this.transform(g, s.phase)
    const m = this.m
    const { d, t, w, h } = m,
      u = t.u,
      reduced = ui.reduced
    const stage = s.phase,
      target = direction(g, s)
    target.keys = gloveKeys[ui.type] ?? gloveKeys.keys
    const aim = ui.pointer
    this.animTime += dt
    const time = reduced ? 0 : this.animTime
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    c.clearRect(0, 0, w, h)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.save()
    if (this.shake > 0 && !reduced)
      c.translate(Math.sin(time * 88) * this.shake * 45, Math.cos(time * 56) * this.shake * 35)
    this.shake = Math.max(0, (this.shake || 0) - dt)
    this.flourish = Math.max(0, this.flourish - dt)
    this.wiggle = Math.max(0, (this.wiggle || 0) - dt)
    this.unmake = Math.max(0, (this.unmake || 0) - dt)
    if (stage !== K.POP) {
      const look = [(aim.x - 490) / 340, (aim.y - 150) / 270]
      if (stage === K.SHAPE && s.made) {
        // This path connects the stored part of the sculpture to the active
        // strand. Draw in screen coordinates to bridge the two mobile scales.
        const start = d.screen(...(s.made < 4 ? [448, 282] : [421, 323]))
        const end = t.screen(132, 479)
        const reach = t.screen(77, 370)
        for (const [weight, col, off] of [
          [31, '#00151a6a', 7],
          [29, '#760b18', 2],
          [25, '#cd1519', 0],
          [21, '#e9261d', -2],
          [11, '#ff4c28', -4],
          [2.5, '#ffdfac', -7],
        ]) {
          c.save()
          c.translate(0, off * u)
          path(
            c,
            [
              start,
              [start[0] - 123 * u, start[1] + 54 * u, reach[0] - 44 * u, reach[1] - 58 * u, ...end],
            ],
            null,
            col,
            weight * u,
          )
          c.restore()
        }
      }
      c.save()
      d.use(c)
      if (stage === K.TAIL) tail(c, s, g, time)
      if (!reduced && s.phase === K.STAND && !s.grip[0] && !s.grip[1]) {
        c.translate(476, 424)
        const lean = (s.span[4] - s.span[3] - 37) / 2300
        c.rotate(lean + Math.sin(time * 4) * 0.017)
        c.translate(-476, -424)
      }
      for (let i = 0; i < 3; i++) this.nods[i] *= Math.exp(-dt * 6)
      dog(c, s, time, look, {
        nods: this.nods.map((n) => (reduced ? 0 : n * Math.sin(this.flourish * 21))),
      })
      particular(c, s, g, time, target)
      if (stage === K.SHAPE && s.made > 0) {
        const k = K.NECK + s.made - 1
        const [a, b] = g.point(k)
        join(c, a, b, 12, 0.27, 0, true)
        if (g.pick(aim.x, aim.y) === k || s.grip.includes(k))
          marker(c, a, b, 27, s, time, k, target)
      }
      c.restore()
      if (stage === K.SHAPE) {
        c.save()
        t.use(c)
        tube(c, s, time, g, target, reduced ? 0 : this.wiggle * 8)
        c.restore()
      }
      if (this.flourish && !reduced && this.slot >= 0) {
        const at = this.slot <= 2 ? heads[this.slot] : g.point(K.NECK + this.slot)
        const end = d.screen(...at),
          from = t.screen(361, 450)
        const p = ease(1 - this.flourish / 0.55)
        c.save()
        c.globalAlpha = clamp((1 - p) * 2)
        c.translate(
          mix(from[0], end[0], p),
          mix(from[1], end[1], p) - 115 * u * Math.sin(p * Math.PI),
        )
        c.scale(u, u)
        c.rotate((1 - p) * 1.3)
        latex(c, 0, 0, 68, 46, 0, 55)
        sausage(c, -4, -27, -53, -75, 18)
        sausage(c, 5, -27, 54, -75, 18)
        c.restore()
      }
      if (this.unmake && !reduced && this.slot >= 0) {
        const start = d.screen(...(this.slot <= 2 ? heads[this.slot] : g.point(K.NECK + this.slot)))
        const end = t.screen(218, 478)
        const q = 1 - this.unmake / 0.6
        for (let j = 0; j < 6; j++) {
          const f = clamp(q * 1.4 - j * 0.07)
          c.save()
          c.translate(
            mix(start[0], end[0], f),
            mix(start[1], end[1], f) + Math.sin(f * 13) * 39 * u,
          )
          c.scale(u, u)
          join(c, 0, 0, 18, f * 5, 1 + f * 14)
          c.restore()
        }
      }
      if (aim.show) {
        const key = g.pick(aim.x, aim.y)
        const pos = (aim.space === 'dog' ? d : t).screen(aim.x, aim.y)
        if (aim.space === 'dog' || m.work) {
          ellipse(c, ...pos, 9 * u, 9 * u, ink, 0, key ? mint : cream, 3)
          ellipse(c, ...pos, 3 * u, 3 * u, key ? mint : cream)
        }
      }
    } else claimStub(c, m)
    if (stage !== K.WON) this.drawHands(c, s, g, ui, dt, time, target.keys)
    this.particles(c, dt, reduced)
    c.restore()
  }
  drawHands(c, s, g, ui, dt, time, labels) {
    const m = this.m,
      { t, d, h } = m
    const u = t.u
    for (const side of [1 - s.active, s.active]) {
      const k = s.grip[side],
        held = !!k,
        active = s.active === side
      const portrait = m.w < h * 1.06
      const restX = portrait ? 210 : 134
      const pos = k
        ? m.byKey(k).screen(...g.point(k))
        : t.screen(side ? 1000 - restX : restX, portrait ? 608 : 555)
      let [x, y] = pos
      let rot = (side ? -1 : 1) * (held ? 0.41 : 0.19)
      const index =
        !held &&
        ui.pointer.show &&
        !s.grip[1 - side] &&
        side === 0 &&
        ui.type !== 'touch' &&
        s.phase === K.SHAPE
      if (index) {
        const a = ui.pointer
        const [cx, cy] = (a.space === 'dog' ? d : t).screen(a.x, a.y)
        x = clamp(cx - 14 * u, 0, m.w)
        y = clamp(cy + 24 * u, m.top, h)
        rot = 0.38
      }
      if (!held && !index) y += Math.sin(3.1 * time + side * 4.2) * 6 * u
      if (held) {
        x += (side ? 1 : -1) * 18 * u
        y += 13 * u
        if ((s.tb && g.folded) || s.threaded) rot *= 1.38
      }
      if (s.phase === K.POP) y = h + 90 * u
      if (!this.hands[side]) this.hands[side] = { x, y, rot }
      const a = this.hands[side]
      const damp = ui.reduced ? 1 : 1 - Math.exp(-dt * (held ? 29 : 15))
      a.x = mix(a.x, x, damp)
      a.y = mix(a.y, y, damp)
      a.rot = mix(a.rot, rot, damp)
      const flick =
        active && held && !ui.reduced ? this.wiggle * 1.25 * Math.sin(37 * this.wiggle) : 0
      glove(
        c,
        this.img,
        a.x,
        a.y,
        u * (held ? 1.04 : portrait ? 1.54 : 1.26),
        side,
        held ? 2 : index ? 1 : 0,
        a.rot + flick,
        h - y,
        held,
        active,
        labels[side],
      )
    }
  }
}
