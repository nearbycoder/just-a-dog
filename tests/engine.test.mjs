import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { K, Workshop } from '../site/play/engine.js'
import { grab, fold, share, five, wait, tail, stand } from './path.mjs'

const module = new WebAssembly.Module(
  readFileSync(new URL('../site/play/kennel.wasm', import.meta.url)),
)
const make = () => new Workshop(module)
const sum = (g) => g.state.air.reduce((a, b) => a + b, 0)

test('game runs in standalone Blood WebAssembly without imported rules', () => {
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const names = WebAssembly.Module.exports(module).map((x) => x.name)
  for (const name of ['blood_alloc', 'kennel_init', 'kennel_tick', 'kennel_pick', 'kennel_input'])
    assert.ok(names.includes(name))
  const a = make(),
    b = make()
  fold(a)
  assert.equal(b.state.made, 0)
  assert.equal(a.state.made, 1)
  a.dispose()
  b.dispose()
})

for (const mode of [0, 1])
  test(['closing time', 'night shift'][mode] + ' · six ears, no pump, no shortcuts', () => {
    const g = make()
    g.reset(mode)
    const air = sum(g)
    five(g)
    tail(g)
    stand(g)
    assert.equal(g.state.pumps, 0)
    assert.equal(g.state.ears, 6)
    assert.equal(g.state.saved, mode + 1)
    assert.equal(g.state.beats, 3)
    assert.equal(sum(g), air)
    const final = g.save()
    g.input(K.PUMP)
    wait(g, 300)
    assert.deepEqual(g.save(), final)
  })

test('a wrong pinch slides, a lone turn unwinds, a good lock holds', () => {
  const g = make()
  grab(g, K.BASE, 1, -111)
  assert.equal(g.input(K.TURN, 1), K.MISS)
  assert.equal(g.state.ta, 0)
  g.input(K.MOVE, 0, g.state.target_a, 505)
  g.input(K.TURN, -1)
  g.input(K.DROP, 1)
  wait(g, g.slip - 1)
  assert.equal(g.state.ta, -1)
  g.tick()
  assert.equal(g.state.ta, 0)
  fold(g, 44, 35, -48)
  wait(g, 1000)
  assert.equal(g.state.made, 1)
  assert.equal(g.state.ears, 1)
  assert.notEqual(g.state.slant[0], 0)
})

function loose(g) {
  grab(g, K.BASE, 0)
  g.input(K.TURN, 1)
  grab(g, K.TIP, 1)
  g.input(K.TURN, 1)
}

test('a released pair loses its second turn first and can be caught', () => {
  const g = make()
  loose(g)
  g.input(K.DROP_ALL)
  wait(g, g.slip)
  assert.equal(g.state.tb, 0)
  assert.equal(g.state.ta, 1)
  wait(g, g.slip - 1)
  grab(g, K.BASE, 1)
  assert.equal(g.tick(), K.SAVED)
  grab(g, K.TIP, 0)
  g.input(K.TURN, -1)
  g.input(K.MOVE, 0, g.state.ax, 480)
  assert.equal(g.input(K.TURN, 1), K.LOCKED)
})

test('an anchored second hand preserves the second spiral', () => {
  const g = make()
  loose(g)
  g.input(K.DROP, 0)
  wait(g, g.slip + 2)
  assert.equal(g.state.ta, 0)
  assert.equal(g.state.tb, 1)
  grab(g, K.BASE, 0)
  g.input(K.TURN, 1)
  g.input(K.SELECT, 1)
  g.input(K.MOVE, 0, g.state.ax, 480)
  assert.equal(g.input(K.TURN, 1), K.LOCKED)
})

test('a mistimed backward roll peels off the end, not the older lock', () => {
  const g = make()
  fold(g)
  loose(g)
  g.input(K.MOVE, 0, g.state.ax, 480)
  assert.equal(g.input(K.TURN, 1), K.LOOSE)
  assert.equal(g.state.made, 1)
  assert.equal(g.state.ta, 1)
  assert.equal(g.state.tb, 0)
  g.input(K.TURN, 1)
  g.input(K.MOVE, 0, g.state.ax, 480)
  assert.equal(g.input(K.TURN, -1), K.LOCKED)
})

test('an unguarded valve strips a head, then recovery works', () => {
  const g = make()
  fold(g)
  fold(g)
  grab(g, K.CLASP, 1)
  g.input(K.TURN, -1)
  wait(g, g.limit)
  assert.equal(g.state.made, 1)
  assert.equal(g.state.losses, 1)
  fold(g)
  share(g)
  assert.equal(g.state.ears, 4)
})

test('the collar can be resealed early, reopened and caught on recoil', () => {
  const g = make()
  fold(g)
  fold(g)
  const air = sum(g)
  grab(g, K.NECK, 0)
  grab(g, K.CLASP, 1)
  g.input(K.TURN, -1)
  wait(g, 14)
  g.input(K.TURN, 1)
  assert.equal(g.state.phase, K.SHARE)
  g.input(K.TURN, -1)
  wait(g, 230)
  assert.equal(g.state.drift, -1)
  wait(g, 95)
  assert.ok(g.state.air[2] >= 43)
  g.input(K.TURN, 1)
  assert.equal(g.state.phase, K.SHAPE)
  assert.equal(sum(g), air)
})

test('the same pump can be blocked mid-stroke or burst the exposed chamber', () => {
  const g = make()
  g.input(K.PUMP)
  wait(g, 10)
  grab(g, K.BASE, 0)
  wait(g, 22)
  assert.equal(g.state.air[6], 62)
  assert.equal(g.state.air[0], 58)
  g.input(K.DROP, 0)
  wait(g, 80)
  assert.equal(g.state.air[0], 60)
  for (let i = 0; i < 3; i++) {
    g.input(K.PUMP)
    wait(g, 36)
  }
  assert.equal(g.state.phase, K.POP)
  const end = g.save()
  g.input(K.GRIP, 1, 300, 400)
  assert.deepEqual(g.save(), end)
  g.reset()
  assert.equal(g.state.pumps, 0)
})

test('a long folded leg can be deliberately fed into a muzzle and re-made', () => {
  const g = make()
  five(g)
  const air = sum(g)
  const before = g.state.air[2]
  grab(g, K.REAR, 0)
  assert.equal(g.input(K.TURN, -1), K.BACK)
  assert.equal(g.state.made, 4)
  assert.ok(g.state.air[2] > before)
  assert.equal(sum(g), air)
  wait(g, 30)
  fold(g)
  tail(g)
  stand(g)
})

test('a rushed expert run exhausts the tail until the player trims it', () => {
  const g = make()
  g.reset(1)
  fold(g)
  fold(g)
  share(g)
  fold(g)
  fold(g)
  fold(g)
  assert.ok(g.spare < 100)
  grab(g, K.CLASP, 0)
  g.input(K.TURN, -1)
  grab(g, K.END, 1)
  g.input(K.MOVE, 0, K.RING_X, K.RING_Y)
  assert.equal(g.state.threaded, 0)
  g.input(K.DROP_ALL)
  grab(g, K.REAR, 0)
  g.input(K.TURN, -1)
  wait(g, 24)
  fold(g, -15, 0, -15)
  assert.ok(g.spare >= 100)
  tail(g)
  stand(g)
})

test('a wrong catch accelerates the second-beat disaster', () => {
  const g = make()
  five(g)
  tail(g)
  wait(g, 180)
  assert.equal(g.state.phase, K.LEAK)
  grab(g, K.NECK + 2, 0)
  wait(g, 115)
  assert.equal(g.state.phase, K.POP)
  assert.equal(g.state.made, 5)
  assert.equal(g.state.ears, 6)
})

test('resuming the player record reproduces the rest of the run exactly', () => {
  const a = make(),
    b = make()
  five(a)
  tail(a)
  wait(a, 180)
  assert.ok(b.restore(JSON.parse(JSON.stringify(a.save()))))
  for (const g of [a, b]) {
    grab(g, K.NECK, 0)
    g.input(K.TURN, -1)
    g.input(K.DROP_ALL)
    wait(g, 225)
    assert.equal(g.state.phase, K.WON)
  }
  assert.deepEqual(a.save(), b.save())
  assert.equal(b.restore([100]), false)
  assert.equal(b.restore(a.save().map(() => 12345)), false)
  assert.deepEqual(a.save(), b.save())
})

test('seeded pointer and controller noise stays bounded', () => {
  let seed = 209
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  const g = make()
  for (let i = 0; i < 15000; i++) {
    if (g.state.phase >= K.WON) g.reset(random(2))
    g.input(random(8), random(5) - 2, random(1200) - 100, random(750) - 50)
    wait(g, random(12))
    const s = g.state
    assert.ok(s.made >= 0 && s.made <= 5 && s.ears >= 0 && s.ears <= 6)
    assert.ok(s.air.every((v) => v >= 0 && v <= 120))
  }
})

for (const pump of [true, false])
  test(
    'oversized rear legs deflate the right muzzle · ' + (pump ? 'pump rescue' : 'no-pump rescue'),
    () => {
      const g = make(),
        start = sum(g)
      fold(g)
      fold(g)
      share(g)
      wait(g, 32)
      fold(g, -20)
      wait(g, 28)
      fold(g, -26, 0, -12)
      fold(g, 29, 0, 37)
      assert.equal(g.state.phase, K.TAIL)
      assert.ok(g.spare >= 100)
      assert.ok(g.state.air[2] < K.MIN_MUZZLE)
      assert.equal(sum(g), start)
      grab(g, K.CLASP, 0)
      g.input(K.TURN, -1)
      grab(g, K.END, 1)
      assert.equal(g.input(K.MOVE, 0, K.RING_X, K.RING_Y), K.MISS)
      assert.equal(g.state.threaded, 0)
      if (pump) {
        assert.equal(g.outlet, 2)
        g.input(K.PUMP)
        wait(g, 35)
        assert.ok(g.state.air[2] >= K.MIN_MUZZLE)
        g.input(K.MOVE, 0, K.RING_X, K.RING_Y)
        g.input(K.TURN, 1)
        g.input(K.DROP_ALL)
      } else {
        g.input(K.DROP_ALL)
        grab(g, K.REAR, 1)
        g.input(K.TURN, -1)
        assert.equal(g.state.made, 4)
        assert.ok(g.state.air[2] >= K.MIN_MUZZLE)
        wait(g, 33)
        fold(g, -20)
        tail(g)
      }
      stand(g)
      assert.equal(sum(g), start + (pump ? 20 : 0))
      assert.equal(g.state.pumps, Number(pump))
    },
  )
