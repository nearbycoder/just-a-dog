// These commands match player gestures. No state injection or debug exports.
import { K } from '../site/play/engine.js'
import assert from 'node:assert/strict'
export function wait(g, n) {
  for (let i = 0; i < n; i++) g.tick()
}
export function grab(g, k, h, dx = 0) {
  const [x, y] = g.point(k)
  g.input(K.GRIP, h, x + dx, y)
  assert.equal(g.state.grip[h], k)
}
export function fold(g, dx = 0, dy = 0, span = 0) {
  const made = g.state.made
  grab(g, K.BASE, 0, dx)
  g.input(K.TURN, 1)
  grab(g, K.TIP, 1, span)
  g.input(K.TURN, 1)
  const { ax, bx, turn } = g.state
  for (let i = 1; i <= 28; i++) {
    g.input(
      K.MOVE,
      0,
      bx + ((ax - bx) * i) / 28,
      K.AXIS - 90 * Math.sin((i / 28) * Math.PI) + (dy * i) / 28,
    )
    g.tick()
  }
  assert.ok(g.folded)
  g.input(K.TURN, turn)
  assert.equal(g.state.made, made + 1)
}
export function share(g) {
  assert.equal(g.state.phase, K.SHARE)
  grab(g, K.NECK, 0)
  grab(g, K.CLASP, 1)
  g.input(K.TURN, -1)
  let n = 0
  while (g.state.air[2] < 48 && n++ < 200) g.tick()
  g.input(K.TURN, 1)
  assert.equal(g.state.phase, K.SHAPE)
}
export function tail(g) {
  assert.equal(g.state.phase, K.TAIL)
  grab(g, K.CLASP, 0)
  g.input(K.TURN, -1)
  grab(g, K.END, 1)
  for (let i = 1; i <= 60; i++) {
    g.input(
      K.MOVE,
      0,
      K.TAIL_X + ((K.RING_X - K.TAIL_X) * i) / 60,
      K.TAIL_Y + ((K.RING_Y - K.TAIL_Y) * i) / 60,
    )
    g.tick()
  }
  assert.equal(g.state.threaded, 1)
  g.input(K.TURN, 1)
  g.input(K.DROP_ALL)
}
export function stand(g) {
  for (let i = 0; i <= g.state.night; i++) {
    wait(g, 166)
    assert.equal(g.state.phase, K.LEAK)
    wait(g, 50)
    grab(g, K.NECK + g.state.danger, 1)
    wait(g, 40)
    g.input(K.TURN, -1)
    assert.equal(g.state.phase, K.STAND)
    g.input(K.DROP_ALL)
  }
  wait(g, 198)
  assert.equal(g.state.phase, K.WON)
}
export function five(g) {
  fold(g)
  wait(g, 32)
  fold(g)
  share(g)
  wait(g, 32)
  fold(g)
  wait(g, 32)
  fold(g)
  wait(g, 32)
  fold(g)
}
