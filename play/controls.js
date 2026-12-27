import { K } from './engine.js'
import { clamp } from './paint.js'
import { direction, focusPoint } from './direction.js'

const isTool = (k) => k === K.BASE || k === K.TIP
const arrows = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']
const bound = new Set([
  ...arrows,
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
  'KeyU',
  'KeyR',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'Enter',
])
const hot = { KeyA: 'left', KeyD: 'right', KeyW: 'cw', KeyS: 'ccw', KeyR: 'drop', Space: 'pump' }

export class Controls {
  constructor(api) {
    Object.assign(this, api)
    this.keys = new Set()
    this.buttons = []
    this.repeat = 0
    this.wheel = -Infinity
    this.wheelSign = 0
    this.captured = null
    this.track = false
    this.padWasDown = false
    this.fromMouse = false
    this.pointer = this.ui.pointer
    this.mat.addEventListener('contextmenu', (e) => e.preventDefault())
    this.mat.addEventListener('pointerdown', (e) => this.down(e))
    this.mat.addEventListener('pointermove', (e) => this.move(e))
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      this.mat.addEventListener(name, (e) => {
        if (this.captured === e.pointerId) {
          this.captured = null
          this.track = false
        }
      })
    this.mat.addEventListener('pointerleave', () => {
      if (this.captured === null) this.pointer.show = false
    })
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.playing() || e.ctrlKey || !e.deltaY) return
        e.preventDefault()
        // Deduplicate the decaying tail of a trackpad gesture. A wheel detent
        // or a new direction is a deliberate turn, however fast it arrives.
        const t = performance.now(),
          sign = Math.sign(e.deltaY)
        const tail =
          !e.deltaMode && Math.abs(e.deltaY) < 88 && this.wheelSign === sign && t - this.wheel < 115
        this.wheel = t
        this.wheelSign = sign
        if (tail) return
        this.type('mouse')
        this.send(K.TURN, e.deltaY < 0 ? 1 : -1)
      },
      { passive: false },
    )
    window.addEventListener(
      'pointerdown',
      (e) => {
        this.type(e.pointerType === 'touch' ? 'touch' : 'mouse')
        this.sound.start()
        if (window !== window.top && !document.hasFocus()) window.focus()
      },
      true,
    )
    window.addEventListener('keydown', (e) => this.handle(e))
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      this.flash(hot[e.code], false)
      if (this.playing() && !this.prefs.latch && ['KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        this.send(K.DROP, e.code === 'KeyA' ? 0 : 1)
      }
    })
    for (const b of document.querySelectorAll('[data-do]')) {
      const activate = () => {
        this.tool(b.dataset.do)
        this.mat.focus({ preventScroll: true })
      }
      // A quick tap after a drag can deliver pointerup without a synthetic
      // click. Use the finger release itself and consume a follow-up click.
      // Keyboard and assistive clicks continue to work independently.
      let touch = false
      b.onpointerdown = (e) => {
        touch = e.pointerType === 'touch' || e.pointerType === 'pen'
      }
      b.onpointerup = (e) => {
        if (!touch) return
        const r = b.getBoundingClientRect()
        if (
          e.clientX >= r.left - 5 &&
          e.clientX <= r.right + 5 &&
          e.clientY >= r.top - 5 &&
          e.clientY <= r.bottom + 5
        )
          activate()
      }
      b.onclick = (e) => {
        if (touch && (e.detail || e.pointerType === 'touch' || e.pointerType === 'pen')) return
        activate()
      }
    }
  }
  type(name) {
    if (this.ui.type !== name) {
      this.ui.type = name
      if (name === 'touch') this.pointer.show = false
      this.refresh()
    }
  }
  flash(name, on) {
    if (name) document.querySelector('[data-do="' + name + '"]')?.classList.toggle('pressed', on)
  }
  playing() {
    return this.ui.view === 'table' && !this.paused()
  }
  cancel() {
    this.keys.clear()
    this.captured = null
    this.track = false
    this.pointer.show = false
    this.armed = false
    for (const b of document.querySelectorAll('.tool.pressed')) b.classList.remove('pressed')
  }
  home() {
    const s = this.g.state,
      d = direction(this.g, s)
    this.aim(...focusPoint(this.g, s, d), isTool(d.target) ? 'tube' : 'dog', false)
    this.pointer.show = ['keys', 'pad'].includes(this.ui.type)
    this.armed = false
  }
  aim(x, y, space, move = true) {
    const p = this.pointer
    p.x = clamp(x, 0, 1000)
    p.y = clamp(y, 0, 620)
    p.space = space
    p.show = this.ui.type !== 'touch'
    if (move) this.send(K.MOVE, 0, p.x, p.y)
  }
  snap(undo = false) {
    const s = this.g.state,
      d = direction(this.g, s)
    if (undo && s.made && [K.SHAPE, K.TAIL].includes(s.phase)) {
      this.aim(...this.g.point(K.NECK + s.made - 1), 'dog', false)
      this.armed = true
      return
    }
    if (d.action === 'fold') this.selectMoving(s)
    this.aim(
      ...focusPoint(this.g, s, d),
      isTool(d.target) ? 'tube' : 'dog',
      d.action === 'slide' || d.action === 'fold',
    )
    this.armed = true
  }
  selectMoving(s) {
    const key = s.phase === K.TAIL ? K.END : K.TIP
    const h = s.grip.indexOf(key)
    if (h >= 0 && h !== s.active) this.send(K.SELECT, h)
  }
  latch(h, override = false) {
    const s = this.g.state,
      p = this.pointer
    if (s.grip[h]) {
      if (this.prefs.latch || override) this.send(K.DROP, h)
      else this.send(K.SELECT, h)
      this.armed = false
      return
    }
    if (!this.armed && !this.fromMouse) this.snap()
    this.send(K.GRIP, h, p.x, p.y)
    this.armed = false
  }
  tool(name) {
    if (!this.playing()) return
    switch (name) {
      case 'cw':
        this.send(K.TURN, 1)
        break
      case 'ccw':
        this.send(K.TURN, -1)
        break
      case 'pump':
        this.send(K.PUMP)
        break
      case 'drop':
        this.send(K.DROP_ALL)
        this.home()
        break
      case 'left':
      case 'right': {
        this.fromMouse = false
        this.armed = false
        this.latch(name === 'left' ? 0 : 1, true)
        break
      }
    }
  }
  project(e, drag = false) {
    const r = this.mat.getBoundingClientRect()
    return this.stage.at(e.clientX - r.left, e.clientY - r.top, this.g, drag)
  }
  down(e) {
    if (!this.playing() || this.captured !== null) return
    e.preventDefault()
    this.mat.focus({ preventScroll: true })
    if (e.button === 1) {
      this.send(K.PUMP)
      return
    }
    this.captured = e.pointerId
    this.mat.setPointerCapture(e.pointerId)
    const s = this.g.state,
      d = direction(this.g, s)
    const [x, y] = this.project(e)
    const k = this.g.pick(x, y)
    this.fromMouse = false
    if (d.action === 'fold' || (d.action === 'lock' && s.phase === K.SHAPE)) {
      this.selectMoving(s)
      this.aim(...this.project(e, true), s.phase === K.SHAPE ? 'tube' : 'dog')
      this.track = true
      return
    }
    if (d.action === 'slide') {
      this.aim(x, y, 'tube')
      this.track = true
      return
    }
    this.aim(x, y, isTool(k) ? 'tube' : 'dog', false)
    if (k && s.grip.includes(k)) {
      this.send(K.SELECT, s.grip.indexOf(k))
      this.track = true
      return
    }
    const h =
      e.button === 2 ? 1 : s.grip[0] && !s.grip[1] ? 1 : s.grip[0] && s.grip[1] ? s.active : 0
    this.send(K.GRIP, h, x, y)
    this.track = !!k
  }
  move(e) {
    if (!this.playing() || (this.captured !== null && this.captured !== e.pointerId)) return
    if (e.pointerType === 'touch' && this.captured === null) return
    if (e.pointerType === 'mouse') this.type('mouse')
    const s = this.g.state,
      active = s.grip[s.active]
    const dragging =
      this.track ||
      this.keys.has('KeyD') ||
      this.keys.has('KeyA') ||
      (this.fromMouse && this.prefs.latch && !!active)
    const [x, y] = this.project(e, dragging)
    const k = this.g.pick(x, y)
    const target = dragging ? active : k
    this.fromMouse = true
    this.armed = true
    this.aim(x, y, isTool(target) || (!target && s.phase === K.SHAPE) ? 'tube' : 'dog', dragging)
  }
  handle(e) {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    this.sound.start()
    if (e.code === 'KeyM' && !e.repeat) {
      this.mute()
      e.preventDefault()
      return
    }
    if (e.code === 'Escape') {
      if (!e.repeat) this.escape()
      e.preventDefault()
      return
    }
    if (this.paused()) return
    if (!this.playing()) {
      if (e.repeat) return
      if (e.code === 'Tab' || e.code === 'Enter' || e.code === 'Space') this.type('keys')
      if (e.target.matches('button,a,input')) return
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        if (this.ui.view === 'story') this.advanceStory()
        else this.press()
      }
      return
    }
    if (!bound.has(e.code)) return
    if ((e.code === 'Enter' || e.code === 'Space') && e.target.matches('button,a,input')) return
    e.preventDefault()
    this.type('keys')
    if (e.repeat) return
    this.keys.add(e.code)
    this.flash(hot[e.code], true)
    if (arrows.includes(e.code)) {
      this.nudge(e.code, 8)
      return
    }
    if (e.code.startsWith('Shift')) {
      this.fromMouse = false
      this.snap()
      return
    }
    if (e.code === 'KeyU') {
      this.fromMouse = false
      this.snap(true)
      return
    }
    if (e.code === 'KeyA' || e.code === 'KeyD') {
      this.latch(e.code === 'KeyA' ? 0 : 1)
      return
    }
    if (e.code === 'Enter' && this.g.state.phase === K.POP) {
      this.send(K.DROP_ALL)
      return
    }
    this.tool(hot[e.code])
  }
  nudge(code, n) {
    const i = arrows.indexOf(code)
    this.shift([n, -n, 0, 0][i], [0, 0, -n, n][i])
  }
  shift(dx, dy) {
    const p = this.pointer
    const s = this.g.state
    if (!p.show && !this.armed) this.home()
    this.fromMouse = false
    this.armed = true
    const space =
      s.phase === K.SHAPE && (p.y + dy > 402 || s.grip.includes(K.TIP) || s.grip.includes(K.BASE))
        ? 'tube'
        : 'dog'
    this.aim(p.x + dx, p.y + dy, space)
  }
  navigate(j, confirm, back) {
    if (back) {
      this.escape()
      return
    }
    const query = this.paused()
      ? '#panel button,#panel input,#panel #help'
      : this.ui.view === 'ending'
        ? '#ending button'
        : 'button,a'
    const items = [...document.querySelectorAll(query)].filter(
      (x) =>
        !x.disabled &&
        x.getClientRects().length &&
        x.closest('[hidden]') === null &&
        (this.paused() || !x.closest('#panel')),
    )
    if (!items.length) return
    let i = items.indexOf(document.activeElement)
    if (i < 0) i = 0
    const focus = items[i]
    if (confirm) {
      if (this.ui.view === 'story' && !this.paused() && document.activeElement === document.body) {
        this.advanceStory()
        return
      }
      focus.click()
      return
    }
    if (!j) return
    if (focus.id === 'help' && Math.abs(j) === 1) {
      const canScroll =
        j > 0 ? focus.scrollTop + focus.clientHeight < focus.scrollHeight - 1 : focus.scrollTop > 0
      if (canScroll) {
        focus.scrollTop += j * focus.clientHeight * 0.72
        return
      }
    }
    if (Math.abs(j) === 2 && focus.type === 'range') {
      focus.value = clamp(Number(focus.value) + Math.sign(j) * 5, 0, 100)
      focus.dispatchEvent(new Event('input', { bubbles: true }))
    } else items[(i + Math.sign(j) + items.length) % items.length].focus()
  }
  poll(dt) {
    if (this.playing()) {
      for (const key of this.keys) if (arrows.includes(key)) this.nudge(key, dt * 445)
    }
    let pad
    try {
      pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected)
    } catch {
      return
    }
    if (!pad) {
      this.buttons = []
      this.axisDir = 0
      return
    }
    const bs = pad.buttons.map((b) => b.pressed || b.value > 0.58)
    const pressed = (n) => bs[n] && !this.buttons[n]
    const dead = (x) => (Math.abs(x || 0) < 0.22 ? 0 : (Math.sign(x) * (Math.abs(x) - 0.22)) / 0.78)
    const x = dead(pad.axes[0]),
      y = dead(pad.axes[1])
    const live = x || y || bs.some(Boolean)
    if (live) {
      if (!this.padWasDown) this.sound.start()
      this.type('pad')
      this.fromMouse = false
    }
    this.padWasDown = !!live
    if (pressed(9)) {
      this.pause()
    } else if (this.playing()) {
      if (pressed(12)) this.snap()
      if (pressed(13)) this.snap(true)
      if (x || y || bs[14] || bs[15])
        this.shift((x + (bs[15] ? 1 : 0) - (bs[14] ? 1 : 0)) * dt * 509, y * dt * 509)
      if (pressed(2)) this.latch(0, true)
      if (pressed(0)) this.latch(1, true)
      if (pressed(4)) this.tool('ccw')
      if (pressed(5)) this.tool('cw')
      if (pressed(3)) this.tool('pump')
      if (pressed(1)) this.tool('drop')
      if (pressed(8)) this.mute()
    } else {
      const j =
        bs[12] || y < -0.46
          ? -1
          : bs[13] || y > 0.46
            ? 1
            : bs[14] || x < -0.46
              ? -2
              : bs[15] || x > 0.46
                ? 2
                : 0
      this.repeat -= dt
      if (pressed(0) || pressed(1) || (j && (j !== this.axisDir || this.repeat <= 0))) {
        this.navigate(j, pressed(0), pressed(1))
        this.repeat = j !== this.axisDir ? 0.38 : 0.14
      }
      this.axisDir = j
    }
    this.buttons = bs
  }
}
