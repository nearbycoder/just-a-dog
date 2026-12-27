// Host for the standalone Blood build. Read-only snapshots let the renderer keep a
// previous frame for interpolation, even across a WebAssembly memory growth.
import { K, WORDS, decode } from './abi.js'
export { K }

export class Workshop {
  #exports
  #ptr
  constructor(module) {
    const e = new WebAssembly.Instance(module).exports
    e.__wasm_call_ctors?.()
    if (e.kennel_size() !== WORDS * 4) throw Error('Version mismatch. Please reload.')
    this.#ptr = e.blood_alloc(WORDS * 4, 16)
    if (!this.#ptr) throw Error('Could not allocate work mat')
    this.#exports = e
    this.reset()
  }
  static async load() {
    const res = await fetch(new URL('kennel.wasm', import.meta.url))
    if (!res.ok) throw Error('Workshop failed to load (' + res.status + ')')
    return new Workshop(await WebAssembly.compile(await res.arrayBuffer()))
  }
  get #words() {
    return new Int32Array(this.#exports.memory.buffer, this.#ptr, WORDS)
  }
  get state() {
    return decode(this.#words.slice())
  }
  reset(night = 0) {
    this.#exports.kennel_init(this.#ptr, Number(night))
  }
  input(action, hand = 0, x = 0, y = 0) {
    return this.#exports.kennel_input(this.#ptr, action, hand, Math.round(x), Math.round(y))
  }
  tick() {
    return this.#exports.kennel_tick(this.#ptr)
  }
  point(k) {
    const e = this.#exports
    return [e.kennel_x(this.#ptr, k), e.kennel_y(this.#ptr, k)]
  }
  pick(x, y) {
    return this.#exports.kennel_pick(this.#ptr, Math.round(x), Math.round(y))
  }
  get folded() {
    return Boolean(this.#exports.kennel_together(this.#ptr))
  }
  get spare() {
    return this.#exports.kennel_spare(this.#ptr)
  }
  get outlet() {
    return this.#exports.kennel_outlet(this.#ptr)
  }
  get limit() {
    return this.#exports.kennel_limit(this.#ptr)
  }
  get budget() {
    return this.#exports.kennel_budget(this.#ptr)
  }
  get slip() {
    return this.#exports.kennel_unwind(this.#ptr)
  }
  save() {
    return Array.from(this.#words)
  }
  restore(words) {
    // A corrupt or obsolete local save cannot address WASM memory outside
    // this record. Never replace a live run until all range checks pass.
    if (
      !Array.isArray(words) ||
      words.length !== WORDS ||
      words.some((n) => !Number.isInteger(n) || n < -10000 || n > 100000000)
    )
      return false
    const copy = Int32Array.from(words),
      s = decode(copy)
    const bit = (n) => n === 0 || n === 1
    if (
      s.version !== this.state.version ||
      s.phase < 0 ||
      s.phase >= K.POP ||
      s.made < 0 ||
      s.made > 5 ||
      s.air.some((n) => n < 0 || n > 100) ||
      s.grip.some((n) => n < 0 || n > K.REAR) ||
      !bit(s.active) ||
      !bit(s.night) ||
      (s.grip[0] && s.grip[0] === s.grip[1]) ||
      [s.ta, s.tb, s.drift, s.turn].some((n) => Math.abs(n) > 1) ||
      Math.abs(s.turn) !== 1 ||
      s.time < 0 ||
      s.since < 0 ||
      s.beats < 0 ||
      s.beats > 3 ||
      s.saved < 0 ||
      s.saved > 2 ||
      s.ears < 0 ||
      s.ears > 2 * Math.min(3, s.made) ||
      s.pulse < 0 ||
      s.pulse > 32 ||
      s.fold_radius < 1 ||
      s.fold_radius > 90 ||
      s.tolerance < 1 ||
      s.tolerance > 80 ||
      s.slant.some((n) => Math.abs(n) > 55) ||
      s.pumps < 0 ||
      s.losses < 0 ||
      s.danger < 0 ||
      s.danger > 2 ||
      s.to < 0 ||
      s.to > K.LINE ||
      (s.phase === K.SHAPE && s.made === 5) ||
      (s.phase === K.SHARE && s.made !== 2) ||
      (s.phase >= K.TAIL && s.made !== 5) ||
      s.pin.some((n) => n < 0 || n > 540) ||
      s.span.some((n) => n < 0 || n > 900) ||
      !bit(s.threaded) ||
      !bit(s.valve) ||
      (s.valve && ![K.SHARE, K.TAIL].includes(s.phase)) ||
      [s.ax, s.bx, s.fx, s.fy, s.tx, s.ty, s.target_a, s.target_b].some((n) => n < 0 || n > 1050)
    )
      return false
    this.#words.set(copy)
    return true
  }
  dispose() {
    this.#exports.blood_free(this.#ptr, WORDS * 4)
  }
}
