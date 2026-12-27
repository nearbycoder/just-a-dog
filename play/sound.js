import clips from '../audio/voices.js'
import foley from '../audio/effects.js'
import { K } from './engine.js'

const maps = { voices: clips, effects: foley }
const files = { voices: 'voices', effects: 'effects', music: 'after-hours' }
const values = (volume, max) => (volume / 100) ** 1.5 * max
export class Sound {
  constructor(prefs, subtitle) {
    this.prefs = prefs
    this.subtitle = subtitle
    this.buffers = {}
    this.sources = new Set()
    this.requests = {}
    this.downloads = {}
    this.cap = ''
    this.remaining = 0
    this.said = new Set()
    this.finished = new Set()
    this.wait = 0
    this.cooldown = 0
    this.pending = []
    this.queueTime = 0
    this.active = true
    this.time = 0
  }
  bytes(type) {
    const src = '../audio/' + files[type] + '.mp3'
    return (this.downloads[type] ??= fetch(new URL(src, import.meta.url))
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null))
  }
  warm() {
    // Fetch compressed speech while the sign is visible. The audio context
    // and the score still wait for a real input gesture.
    if (!navigator.connection?.saveData && !this.prefs.silent) {
      this.bytes('voices')
      this.bytes('effects')
    }
  }
  start() {
    if (!this.ctx) {
      try {
        const ac = new AudioContext()
        this.ctx = ac
        this.master = ac.createGain()
        const limit = ac.createDynamicsCompressor()
        limit.threshold.value = -7
        limit.ratio.value = 12
        limit.knee.value = 4
        limit.attack.value = 0.004
        limit.release.value = 0.18
        this.master.connect(limit).connect(ac.destination)
        this.gains = {}
        for (const type of Object.keys(files)) {
          const node = ac.createGain()
          this.gains[type] = node
          node.connect(this.master)
          this.requests[type] = this.bytes(type)
            .then((data) => ac.decodeAudioData(data))
            .then((buffer) => {
              this.buffers[type] = buffer
              if (type === 'music') this.score()
            })
            .catch(() => {
              this.unavailable = true
            })
        }
        this.levels(true)
      } catch {
        this.ctx = null
        this.unavailable = true
        return
      }
    }
    if (this.ctx.state !== 'running' && this.active) this.ctx.resume().catch(() => {})
  }
  levels(instant = false) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    const set = (p, n, t) => {
      p.cancelScheduledValues(now)
      if (instant) p.value = n
      else p.setTargetAtTime(n, now, t)
    }
    set(this.master.gain, this.prefs.silent ? 0 : 0.86, 0.015)
    set(this.gains.music.gain, values(this.prefs.music, this.cap ? 0.29 : 0.58), 0.13)
    set(this.gains.effects.gain, values(this.prefs.effects, 0.83), 0.03)
    set(this.gains.voices.gain, values(this.prefs.voices, 1), 0.025)
  }
  score() {
    const src = this.ctx.createBufferSource()
    src.loop = true
    src.buffer = this.buffers.music
    src.connect(this.gains.music)
    src.start()
    this.music = src
  }
  pause(v) {
    this.active = !v
    if (this.ctx) (v ? this.ctx.suspend() : this.ctx.resume()).catch(() => {})
  }
  play(type, name, rate = 1, level = 1, delay = 0) {
    const buffer = this.buffers[type],
      ac = this.ctx
    if (!ac || !buffer || !maps[type]?.[name]) return
    const [offset, time] = maps[type][name]
    const src = ac.createBufferSource(),
      g = ac.createGain()
    src.buffer = buffer
    src.playbackRate.value = rate
    const when = ac.currentTime + delay
    g.gain.value = level
    src.connect(g).connect(this.gains[type])
    src.start(when, offset, time)
    this.sources.add(src)
    src.onended = () => {
      this.sources.delete(src)
      g.disconnect()
    }
    return src
  }
  fx(name, rate = 1, level = 1, delay = 0) {
    return this.play('effects', name, rate, level, delay)
  }
  say(key, force = false) {
    if (!clips[key] || (!force && (this.said.has(key) || this.cooldown > 0))) return false
    if (this.speech) {
      this.speech.stop()
      this.speech = null
    }
    this.said.add(key)
    this.cap = key
    this.remaining = clips[key][1]
    this.cooldown = this.remaining + 2.2
    this.subtitle(this.prefs.captions ? clips[key][2] : '')
    this.levels()
    this.wait = 0
    if (this.buffers.voices) this.speech = this.play('voices', key)
    else if (this.requests.voices) {
      this.wait = !this.prefs.silent && this.prefs.voices ? 2.25 : 0
      this.requests.voices.then(() => {
        if (this.cap !== key) return
        this.wait = 0
        if (this.remaining > clips[key][1] - 0.12) this.speech = this.play('voices', key)
      })
    }
    return true
  }
  clear() {
    if (this.speech) this.speech.stop()
    this.speech = null
    this.cap = ''
    this.remaining = 0
    this.cooldown = 0
    this.pending = []
    this.wait = 0
    this.subtitle('')
    this.levels()
  }
  update(dt) {
    this.time += dt
    if (this.wait > 0) {
      this.wait -= dt
      return 0
    }
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.remaining = Math.max(0, this.remaining - dt)
    if (this.cap && this.remaining <= 0) {
      this.finished.add(this.cap)
      this.subtitle('')
      this.cap = ''
      this.levels()
    }
    if (this.pending.length && !this.cap && this.time >= this.queueTime) {
      this.say(this.pending.shift(), true)
    }
    return dt
  }
  refresh() {
    this.subtitle(this.prefs.captions && this.cap ? clips[this.cap][2] : '')
    this.levels()
  }
  narrative(...lines) {
    this.pending = lines.filter((x) => !this.said.has(x))
    this.queueTime = this.time + 0.45
  }
  event(s, code) {
    const v = 1 + ((s.serial % 5) - 2) * 0.052
    switch (code) {
      case K.PINCHED:
        this.fx(s.active ? 'grip' : 'pinch', v)
        break
      case K.TWISTED:
        this.fx('twist', v, 1)
        if (s.made === 0) this.say(s.tb ? 'fold' : 'other')
        break
      case K.LOCKED:
        this.fx('pair', v)
        this.fx('bell', 0.94 + s.made * 0.07, 0.84, 0.18)
        if (s.made === 1) this.narrative('boy')
        if (s.made === 2) this.narrative('birthday', 'gate', 'air')
        if (s.made === 3) this.narrative(...this.pending.filter((k) => k !== 'air'), 'feet')
        if (s.made === 4) this.narrative(...this.pending, 'beats', 'shift')
        if (s.made === 5) this.fx('jingle', v, 0.8)
        break
      case K.LOOSE:
        this.fx('spring', v)
        this.say('sausage')
        break
      case K.HISS:
        this.fx('grip', 0.64 * v, 0.7)
        break
      case K.PUMPED:
        this.fx('pump', v)
        break
      case K.CRACK:
        this.clear()
        this.fx('pop', 1, 0.84)
        this.fx('eyes', 1, 0.82, 0.35)
        break
      case K.THREAD:
        this.fx('pair', 0.89)
        this.fx('jingle', 1.1, 0.82, 0.12)
        break
      case K.UNSEAL:
        this.fx('ooze', 0.92)
        break
      case K.SEAL:
        this.fx('twist', 1.36)
        this.fx('plonk', 0.92, 0.8, 0.42)
        break
      case K.BEAT:
        this.fx('beat', 0.93 + 0.09 * s.beats, 1.1)
        break
      case K.SQUEAL:
        this.fx('beat', 1.06)
        this.squeak = this.fx('squeal', s.night ? 0.91 : 0.69, 0.85, 0.22)
        if (!this.cap && !this.said.has('which')) this.say('which', true)
        break
      case K.CAUGHT:
        this.squeak?.stop()
        this.fx('whine', 0.9)
        break
      case K.FIXED:
        this.fx('ooze', 1.32)
        this.fx('bell', 1.27, 0.65, 0.34)
        break
      case K.SAVED:
        this.fx('plonk', v)
        break
      case K.SPILT:
      case K.BACK:
        this.fx('unwind', v)
        break
      case K.MISS:
        this.fx('plonk', 0.72 * v, 0.6)
        break
      case K.FOLDED:
        this.fx('grip', 0.81 * v)
        break
      case K.TROPHY:
        this.fx('beat', 1.2)
        this.fx('bell', 0.95, 1, 0.2)
        this.fx('jingle', 1, 0.75, 0.68)
        break
    }
  }
}
