import { Workshop, K } from './engine.js'
import { Stage } from './mat.js'
import { clamp, dog } from './paint.js'
import { act, chapter, part, direction, phaseNames, turnName, gloveKeys } from './direction.js'
import { Sound } from './sound.js'
import { Controls } from './controls.js'
import { postcard } from './postcard.js'
import lines from '../audio/voices.js'

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
const text = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const setAttr = (el, k, value) => {
  if (el.getAttribute(k) !== String(value)) el.setAttribute(k, value)
}
const screen = $('#game'),
  panel = $('#panel'),
  mat = $('#mat')
const dataKey = 'just-a-dog:v1:'
let hasStorage = true
const read = (key, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem(dataKey + key)) ?? fallback
  } catch {
    hasStorage = false
    return fallback
  }
}
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(dataKey + key)
    else localStorage.setItem(dataKey + key, JSON.stringify(value))
  } catch {
    hasStorage = false
  }
}
const defaults = {
  music: 57,
  effects: 78,
  voices: 95,
  silent: false,
  captions: true,
  reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
  latch: false,
  gentle: false,
}
const prefs = { ...defaults },
  current = read('options', {})
for (const [key, defaultValue] of Object.entries(defaults)) {
  const savedValue = current[key]
  if (typeof savedValue === typeof defaultValue)
    prefs[key] = typeof savedValue === 'number' ? clamp(savedValue, 0, 100) : savedValue
}
const record = {
  pops: 0,
  wins: 0,
  least: Infinity,
  night: false,
  pumpless: false,
  ears: false,
  ...read('record', {}),
}
let saved = read('run'),
  shop = read('window')
const ui = {
  view: 'menu',
  type: matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse',
  pointer: { x: 336, y: 480, space: 'tube', show: false },
  reduced: prefs.reduced,
}
let g, stage, controls, story, confirmTimer
let paused = false,
  result = '',
  elapsed = 0,
  acc = 0,
  sinceSave = 0,
  hintAt = 0,
  lastHud = '',
  sinceStart = 0
const sound = new Sound(prefs, (caption) => {
  text($('#line'), caption)
  $('.captions').hidden = !caption
})
const images = {}
const upright = matchMedia('(max-aspect-ratio: 9/10)')
function art(name) {
  const key = name + (['booth', 'scared', 'home'].includes(name) && upright.matches ? '-phone' : '')
  if (images[key]) return images[key]
  const i = new Image()
  i.src = '../art/' + key + '.webp'
  images[key] = i
  return i
}
for (const name of ['counter', 'gloves', 'booth', 'photo']) art(name)
function view(name) {
  ui.view = name
  screen.dataset.view = name
  for (const k of ['menu', 'table', 'story', 'ending'])
    $('#' + k).hidden = k !== name && !(k === 'table' && name === 'ending' && result === 'pop')
  $('#table').inert = name !== 'table'
  const active = name === 'table' || name === 'story'
  $('#toggle').setAttribute('aria-label', active ? 'Pause and settings' : 'Settings')
  $('#toggle use').setAttribute('href', '../icons.svg#' + (active ? 'pause' : 'tune'))
  $('.corner').hidden = name === 'ending'
  controls?.cancel()
  elapsed = 0
  acc = 0
  if (name === 'table') {
    mat.focus({ preventScroll: true })
    resize()
    updateHud(true)
  }
}
function cancelDiscard() {
  clearTimeout(confirmTimer)
  $('#newRun').dataset.confirm = '0'
  text($('#newRun'), 'Fresh balloon')
}
function updateMenu() {
  cancelDiscard()
  text($('#start span'), saved ? 'Continue' : 'Open shop')
  $('#newRun').hidden = !saved
  $('#windowBtn').hidden = !shop
}
function menu() {
  sound.clear()
  result = ''
  updateMenu()
  view('menu')
}
function begin(fromStart = false) {
  sound.start()
  if (saved && !fromStart && g.restore(saved)) {
    work(true)
    return
  }
  if (fromStart && saved) {
    saved = null
    write('run', null)
  }
  g.reset()
  storyStart(false)
}
function work(restore = false, night = false) {
  sound.clear()
  if (!restore) g.reset(night)
  if (g.state.made >= 2) {
    art('home')
    art('scared')
  }
  result = ''
  view('table')
  controls.home()
  sinceStart = 0
  hintAt = restore ? Infinity : 1.1
  if (!restore && record.pops > 0 && record.wins === 0) {
    const choices = ['upstairs', 'sausage', 'hands']
    const chosen = choices[(record.pops - 1) % choices.length]
    if (!sound.said.has(chosen)) sound.narrative(chosen)
  }
  saveNow()
}
function resize() {
  if (ui.view === 'story' && story) showPainting()
  if (!stage || $('#table').hidden) return
  const t = $('#hud').getBoundingClientRect().bottom
  const b = $('#dock').getBoundingClientRect().height
  stage.resize(t + Math.max(4, innerHeight * 0.009), b + 5, g.state.phase)
  if (paused || ui.view === 'ending') stage.draw(g, ui, 0)
}
function saveNow() {
  if (!g || ui.view !== 'table' || g.state.phase >= K.WON) return
  saved = g.save()
  write('run', saved)
  sinceSave = 0
}

const startLines = ['last', 'picture', 'unfold', 'cerberus', 'hands']
const endLines = ['real', 'scared', 'night', 'cake', 'two', 'wide']
const alts = {
  booth: 'A little girl on a box offers a folded photo to the clown at the last booth by the gate.',
  photo: 'The three-headed family dog sits by the gate. Only the middle head is smiling.',
  scared:
    'Three large furry heads cower behind the giggling girl at the sight of the little balloon dog.',
  home: 'The clown minds the iron gate. The girl and her two dogs walk home. The gate eyes a slice of cake.',
}
function storyStart(end) {
  view('story')
  // A returning player can resume after the birthday conversation. Bring
  // that detail back over the photo if it has not played in this sitting.
  const missed = end ? ['birthday', 'gate'].filter((key) => !sound.finished.has(key)) : []
  sound.clear()
  story = { end, index: -1, keys: end ? [...missed, ...endLines] : startLines, remain: 0 }
  $('#picture').hidden = true
  $('#story').classList.remove('photo')
  text($('#skip'), end ? 'Skip ending' : 'Skip story')
  advanceStory()
}
function showPainting() {
  const id = story.keys[story.index]
  const picture = story.end
    ? ['birthday', 'gate'].includes(id)
      ? 'photo'
      : ['real', 'scared'].includes(id)
        ? 'scared'
        : 'home'
    : 'booth'
  const src = art(picture).src
  if ($('#still').src !== src) $('#still').src = src
  $('#still').classList.toggle('memory', picture === 'photo')
  $('#still').alt = alts[picture]
}
function advanceStory() {
  story.index++
  if (story.index >= story.keys.length) {
    finishStory()
    return
  }
  const id = story.keys[story.index]
  const photo = !story.end && story.index >= 2
  showPainting()
  $('#picture').hidden = !photo
  $('#story').classList.toggle('photo', photo)
  if (id === 'unfold') sound.fx('paper', 0.95, 0.83)
  if (id === 'real') sound.fx('woof', 1, 0.65)
  if (id === 'night') sound.fx('jingle', 0.85, 0.65)
  story.remain = lines[id][1] + 0.16
  sound.say(id, true)
  text(
    $('#next span'),
    story.index !== story.keys.length - 1 ? 'Next' : story.end ? 'Window' : 'Play',
  )
}
function finishStory() {
  const end = story.end
  story = null
  sound.clear()
  if (end) showResult('win')
  else work()
}

function onEvent(code) {
  if (!code) return
  const s = g.state
  stage.event(g, code, prefs.reduced)
  sound.event(s, code)
  if (code === K.LOCKED && s.made === 2) {
    art('home')
    art('scared')
  }
  if (code === K.CRACK) {
    elapsed = 0
    saved = null
    write('run', null)
    record.pops++
    write('record', record)
    controls.cancel()
  }
  if (code === K.TROPHY) {
    elapsed = 0
    shop = g.save()
    saved = null
    write('run', null)
    write('window', shop)
    record.wins++
    record.least = Math.min(record.least ?? Infinity, s.time)
    record.ears ||= s.ears === 6
    record.night ||= !!s.night
    record.pumpless ||= s.pumps === 0
    write('record', record)
    controls.cancel()
  }
  if ([K.LOCKED, K.SPILT, K.BACK, K.SEAL, K.FIXED, K.SQUEAL].includes(code)) {
    saveNow()
    stage.transform(g, s.phase)
    controls.home()
  }
}
function send(a, b = 0, x = 0, y = 0) {
  if (paused || ui.view !== 'table') return
  if (g.state.phase === K.POP && elapsed > 0.43 && a !== K.MOVE && a !== K.DROP) {
    retry()
    return
  }
  onEvent(g.input(a, b, x, y))
  if (a !== K.MOVE) {
    updateHud(true)
    saveNow()
  }
}
const toolMap = {
  left: 'Left',
  right: 'Right',
  ccw: 'Roll left',
  cw: 'Roll right',
  pump: 'Pump',
  drop: 'Release',
}
function method(d, s) {
  const pad = ui.type === 'pad',
    touch = ui.type === 'touch',
    key = ui.type === 'keys'
  if (d.action === 'pin') {
    const h = s.grip[0] ? 'D' : s.grip[1] ? 'A' : 'A or D'
    if (touch) return 'Tap the marked spot to hold it'
    if (pad)
      return 'D-pad ↑ aims  ·  ' + (h === 'D' ? 'A' : h === 'A' ? 'X' : 'X or A') + ' pinches'
    if (key) return 'Arrows / Shift to aim  ·  ' + (prefs.latch ? 'Tap ' : 'Hold ') + h
    return 'Click to latch  ·  or hold ' + h
  }
  if (d.action === 'slide')
    return touch
      ? 'Drag the glove along the tube'
      : pad
        ? 'Move the left stick'
        : 'Move the pointer or use ← →'
  if (d.action === 'fold')
    return touch
      ? 'Drag or tap the marked spot'
      : pad
        ? 'Move the left stick toward the mark'
        : key
          ? 'Use the arrow keys  ·  Shift to align'
          : 'Drag, or click the marked spot'
  if (d.action === 'watch') return '● '.repeat(s.beats) + '○ '.repeat(3 - s.beats)
  if (d.action === 'pump')
    return pad ? 'Y to pump' : touch ? 'Tap Pump' : 'Press Space or the Pump button'
  if (d.action === 'release')
    return pad
      ? 'B to release'
      : touch
        ? 'Tap Release'
        : key && !prefs.latch
          ? 'Let go of A and D or press R'
          : 'Click Release or press R'
  if (d.action === 'wait') return 'Middle ' + s.air[1] + ' / 37+   ·   Right ' + s.air[2] + ' / 43+'
  const label = d.sign ? 'Roll ' + turnName(d.sign) : 'Roll either way'
  if (touch) return 'Tap ' + (d.sign ? label : 'either roll button')
  if (pad) return (d.sign ? (d.sign > 0 ? 'RB' : 'LB') : 'LB or RB') + '  ·  ' + label
  return (
    (d.sign ? (d.sign > 0 ? 'W  ·  Scroll up' : 'S  ·  Scroll down') : 'W or S  ·  Scroll') +
    '  ·  ' +
    label
  )
}
function updateHud(force = false) {
  if (ui.view !== 'table') return
  const s = g.state
  const d = direction(g, s),
    phase = s.phase
  const bar = s.pulse ? s.to : g.outlet
  const hash = [
    s.serial,
    d.tip,
    ui.type,
    s.beats,
    s.air[bar],
    s.air[1],
    s.air[2],
    s.pulse > 0,
    phase,
    s.grip[0],
    s.grip[1],
  ].join('/')
  if (hash === lastHud && !force) return
  lastHud = hash
  const unit = chapter(s)
  setAttr(mat, 'data-phase', phaseNames[phase])
  setAttr(mat, 'data-pieces', s.made)
  setAttr(mat, 'data-action', d.action)
  const prefix = (s.night ? 'Night ' : 'Act ') + ['I', 'II', 'III', 'IV'][unit]
  setAttr($('.chapter'), 'data-act', prefix)
  text($('#chapter'), prefix + '  ·  ' + act[unit])
  text($('#part'), s.made === 0 && s.phase === K.SHAPE ? 'First snout' : part(s))
  const idx = s.phase === K.SHARE ? 2 : s.made + (s.made > 1 ? 1 : 0) + (s.phase >= K.STAND ? 1 : 0)
  for (const [i, p] of [...$('#track').children].entries())
    p.className = i < idx ? 'done' : i === idx ? 'current' : ''
  text(
    $('#tip'),
    s.phase === K.POP ? 'Six eyes. One spare.' : s.phase === K.WON ? 'He’s standing!' : d.tip,
  )
  text(
    $('#method'),
    s.phase === K.POP ? 'Tap to try again' : s.phase === K.WON ? 'Three beats' : method(d, s),
  )
  $('#guide').classList.toggle('alarm', d.urgent || !!s.note)
  const wanted =
    d.action === 'roll' || d.action === 'lock'
      ? d.sign > 0
        ? ['cw']
        : d.sign < 0
          ? ['ccw']
          : ['cw', 'ccw']
      : d.action === 'release'
        ? ['drop']
        : d.action === 'pump'
          ? ['pump']
          : d.action === 'pin'
            ? [s.grip[0] ? 'right' : 'left']
            : []
  for (const b of $$('#dock button')) {
    const name = b.dataset.do,
      i = name === 'left' ? 0 : name === 'right' ? 1 : -1
    b.classList.toggle('next', wanted.includes(name))
    if (i >= 0) {
      setAttr(b, 'aria-pressed', !!s.grip[i])
      text(b.querySelector('span'), s.grip[i] ? 'Held' : toolMap[name])
      text(b.querySelector('b'), gloveKeys[ui.type][i])
    } else {
      const pad = ui.type === 'pad'
      text(
        b.querySelector('kbd'),
        (pad
          ? { cw: 'RB', ccw: 'LB', pump: 'Y', drop: 'B' }
          : { cw: 'W', ccw: 'S', pump: 'Space', drop: 'R' })[name],
      )
    }
  }
  const n = s.air[bar]
  const tail = g.spare < 100 ? 'Short' : g.spare < 161 ? 'Tight' : 'Ready'
  text($('#airCount'), n + ' %')
  text($('#spareCount'), tail)
  $('#airMeter i').style.width = clamp(n, 0, 100) + '%'
  $('#airMeter i').classList.toggle('risk', n > 80)
  const sums = [Math.min(s.made, 3) + ' / 3', s.ears + ' / 6', Math.max(0, s.made - 3) * 2 + ' / 4']
  $$('#tally b').forEach((b, i) => text(b, sums[i]))
  text(
    $('#compact'),
    (innerWidth < innerHeight ? s.ears + ' of 6 ears  ·  ' : '') +
      (s.made >= 3 ? 'Tail ' + tail.toLowerCase() + '  ·  ' : '') +
      'Air ' +
      n +
      '%',
  )
}
function button(parent, label, handler, cls = 'link') {
  const b = document.createElement('button')
  b.className = cls
  b.textContent = label
  b.onclick = handler
  parent.append(b)
}
function retry() {
  sound.start()
  work(false, !!g.state.night)
}
function showResult(kind) {
  result = kind
  sound.clear()
  view('ending')
  const loss = kind === 'pop',
    gallery = kind === 'window'
  $('#ending').classList.toggle('lost', loss)
  $('#endFrame').hidden = loss
  const actions = $('.endActions'),
    stats = $('#stats')
  stats.replaceChildren()
  actions.replaceChildren()
  if (loss) {
    text($('#endKicker'), 'Burst balloon  ·  No. ' + record.pops)
    text($('#endTitle'), 'POP!')
    text(
      $('#endText'),
      g.state.beats === 2
        ? 'Two beats. Catch the swelling cheek, then roll left before the third.'
        : g.state.knot === K.LINE
          ? 'The pinch trapped too much air. Let go to open the feed before pumping.'
          : 'The last white ring was the warning. Try sharing air through the collar.',
    )
    button(actions, 'Try again', retry, 'button sun')
    button(actions, 'Main menu', menu)
  } else {
    const copy = g.save()
    g.restore(shop)
    const s = g.state
    const pic = $('#keepsake'),
      c = pic.getContext('2d')
    c.clearRect(0, 0, pic.width, pic.height)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.save()
    c.translate(-102, 9)
    c.scale(0.94, 0.94)
    dog(c, s, 0, [-0.2, 0.04], { full: true })
    c.restore()
    g.restore(copy)
    $('#savePhoto').onclick = () => {
      sound.fx('paper', 1.29, 0.52)
      postcard(s, formatTime(s.time), images.counter, $('h1 img'))
    }
    text(
      $('#endKicker'),
      gallery
        ? 'The shop window  ·  ' + record.wins + ' shift' + (record.wins === 1 ? '' : 's')
        : 'Shift complete  ·  Three beats',
    )
    text($('#endTitle'), gallery ? 'Our good boy' : 'Off to the party!')
    const next = record.night
      ? 'Watch the ears. Short folds save rubber but can hide one.'
      : 'Night shift has quicker folds and a second surprise.'
    text(
      $('#endText'),
      gallery
        ? 'Best time ' + formatTime(record.least || s.time) + '. ' + next
        : 'A copy for the window. One happy family. And a very full gate.',
    )
    for (const v of [
      s.ears + ' ears',
      s.pumps + ' pump' + (s.pumps === 1 ? '' : 's'),
      s.losses + ' slips',
      formatTime(s.time),
      s.ears === 6 ? '★ All ears accounted for' : '',
      s.pumps === 0 ? '★ No extra air' : '',
      s.night ? '★ Night shift' : '',
    ]) {
      if (!v) continue
      const b = document.createElement('b')
      b.textContent = v
      if (v[0] === '★') b.className = 'award'
      stats.append(b)
    }
    if (gallery && saved) button(actions, 'Continue', () => begin(), 'button sun')
    else {
      button(actions, 'Night shift', () => work(false, true), 'button sun')
      button(actions, 'Play again', () => work(), 'button')
    }
    button(actions, 'Main menu', menu)
  }
  if (ui.type === 'keys' || ui.type === 'pad') actions.firstChild.focus()
}
function formatTime(t) {
  return Math.floor(t / 3600) + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0')
}

function bindHelp(tab) {
  const messages = {
    touch:
      'Tap or click the tube to latch one glove. Tap the next spot to use the other. Use the roll buttons or wheel. To fold, drag the new spiral back or tap the first spiral. Tap a lit glove to release it. The pump and both rolls are on the tray.',
    keys: 'Aim with mouse or arrows. Shift snaps to the current mark. Hold A or D for each glove. The first stays when the second takes over. W or wheel up rolls right, S or wheel down rolls left. Space pumps. R releases. U aims at the last lock. Esc pauses, M mutes. Latch mode makes the glove keys toggles.',
    pad: 'Left stick or D-pad moves. D-pad up aims at the mark, down aims at the last lock. X / A latch the two gloves. LB rolls left, RB rolls right. Y pumps. B releases both. Start pauses. Use the D-pad, A and B in menus.',
  }
  text($('#binding'), messages[tab])
  $$('.tabs button').forEach((b) => setAttr(b, 'aria-pressed', b.dataset.tab === tab))
}
function tab(help) {
  $('#options').hidden = help
  $('#help').hidden = !help
  setAttr($('#helpTab'), 'aria-pressed', help)
  setAttr($('#optionsTab'), 'aria-pressed', !help)
  $('#help').scrollTop = 0
  if (help) bindHelp(ui.type === 'pad' ? 'pad' : ui.type === 'keys' ? 'keys' : 'touch')
}
function settings(help = false) {
  if (paused || ui.view === 'ending' || !g) return
  saveNow()
  paused = true
  sound.pause(true)
  controls.cancel()
  text($('#panelTitle'), ui.view === 'menu' ? 'The booth' : 'Intermission')
  text($('#resume'), ui.view === 'menu' ? 'Back' : 'Resume')
  $('#restart').hidden = ui.view !== 'table'
  $('#toMenu').hidden = ui.view === 'menu'
  text($('#restart'), 'New balloon')
  text(
    $('#storageNote'),
    !hasStorage ? 'Storage is unavailable. This run will only last until you close the page.' : '',
  )
  $('#full').hidden = !document.fullscreenEnabled
  tab(help)
  panel.showModal()
  $('#resume').focus()
}
function resume() {
  if (!paused) return
  panel.close()
  paused = false
  sound.pause(false)
  controls.cancel()
  acc = 0
  if (ui.view === 'table') {
    mat.focus({ preventScroll: true })
    updateHud(true)
  }
}
function options() {
  for (const [key, value] of Object.entries(prefs)) {
    const el = document.getElementById(key)
    if (!el) continue
    if (el.type === 'checkbox') el.checked = value
    else {
      el.value = value
      el.nextElementSibling.value = value
    }
  }
  document.documentElement.dataset.motion = prefs.reduced ? 'low' : 'full'
  ui.reduced = prefs.reduced
  $('#mute use').setAttribute('href', '../icons.svg#' + (prefs.silent ? 'mute' : 'sound'))
  setAttr($('#mute'), 'aria-label', prefs.silent ? 'Unmute audio' : 'Mute audio')
  setAttr($('#mute'), 'aria-pressed', prefs.silent)
  sound.refresh()
}
function mute() {
  prefs.silent = !prefs.silent
  options()
  write('options', prefs)
}
function pause() {
  if (paused) resume()
  else settings()
}
function escape() {
  if (paused) resume()
  else if (ui.view === 'ending') menu()
  else if (ui.view === 'story') finishStory()
  else settings()
}

function initControls() {
  $('#start').onclick = () => begin()
  $('#newRun').onclick = () => {
    if ($('#newRun').dataset.confirm === '1') {
      cancelDiscard()
      begin(true)
    } else {
      $('#newRun').dataset.confirm = '1'
      text($('#newRun'), 'Discard saved run?')
      confirmTimer = setTimeout(cancelDiscard, 3800)
    }
  }
  $('#windowBtn').onclick = () => showResult('window')
  $('#next').onclick = advanceStory
  $('#skip').onclick = finishStory
  $('#mute').onclick = mute
  $('#toggle').onclick = () => settings()
  $('#manual').onclick = () => settings(true)
  $('.reference').onclick = () => settings(true)
  $('#resume').onclick = resume
  $('#close').onclick = resume
  $('#toMenu').onclick = () => {
    resume()
    menu()
  }
  $('#restart').onclick = () => {
    if ($('#restart').dataset.armed === '1') {
      $('#restart').dataset.armed = ''
      resume()
      retry()
    } else {
      $('#restart').dataset.armed = '1'
      text($('#restart'), 'Discard run?')
    }
  }
  $('#optionsTab').onclick = () => tab(false)
  $('#helpTab').onclick = () => tab(true)
  $$('.tabs button').forEach((b) => (b.onclick = () => bindHelp(b.dataset.tab)))
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      text($('#storageNote'), 'Full screen is unavailable in this view.')
    }
  }
  panel.addEventListener('cancel', (e) => {
    e.preventDefault()
    resume()
  })
  panel.addEventListener('close', () => {
    $('#restart').dataset.armed = ''
  })
  $$('#options input').forEach((input) => {
    input.oninput = () => {
      prefs[input.id] = input.type === 'checkbox' ? input.checked : Number(input.value)
      options()
      write('options', prefs)
    }
  })
  for (let i = 0; i < 8; i++) $('#track').append(document.createElement('i'))
  for (const name of ['Heads', 'Ears', 'Feet']) {
    const p = document.createElement('p')
    p.append(name, document.createElement('b'))
    $('#tally').append(p)
  }
  const softPause = () => {
    saveNow()
    if (!paused && (ui.view === 'table' || ui.view === 'story')) settings()
    if (document.hidden) sound.pause(true)
  }
  window.addEventListener('blur', softPause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) softPause()
    else if (!paused) sound.pause(false)
  })
  window.addEventListener('pagehide', saveNow)
  window.addEventListener('resize', resize)
  new ResizeObserver(resize).observe(screen)
  if (window !== window.top) $('#backHome').hidden = true
}

let last = null
function animate(now) {
  const dt = last === null ? 0 : clamp((now - last) / 1000, 0, 0.1)
  last = now
  controls.poll(dt)
  if (!paused) {
    const spoken = sound.update(dt)
    elapsed += dt
    if (ui.view === 'story') {
      story.remain -= spoken
      if (story.remain <= 0) advanceStory()
    } else if (ui.view === 'table') {
      sinceStart += dt
      sinceSave += dt
      const phase = g.state.phase
      if (phase < K.WON) {
        if (sinceStart >= hintAt) {
          hintAt = Infinity
          if (!g.state.made && !g.state.ta && !g.state.night) sound.say('pinch')
        }
        acc += dt * (prefs.gentle ? 0.58 : 1)
        while (acc >= 1 / 60) {
          onEvent(g.tick())
          acc -= 1 / 60
        }
        if (sinceSave > 1.1) saveNow()
        updateHud()
      }
      stage.draw(g, ui, dt)
      if (phase === K.POP && elapsed > 1.32) showResult('pop')
      if (phase === K.WON && elapsed > 1.36) storyStart(true)
    } else if (ui.view === 'ending' && result === 'pop' && elapsed < 3.2) stage.draw(g, ui, dt)
  }
  requestAnimationFrame(animate)
}

async function init() {
  options()
  const [engine] = await Promise.all([
    Workshop.load(),
    images.gloves.decode(),
    images.counter.decode(),
    document.fonts.load('18px Bill'),
  ])
  g = engine
  if (saved && (!g.restore(saved) || g.state.phase === K.WON)) saved = null
  if (shop && (!g.restore(shop) || g.state.phase !== K.WON)) shop = null
  g.reset()
  stage = new Stage(mat, images.gloves)
  controls = new Controls({
    g,
    stage,
    mat,
    ui,
    send,
    prefs,
    sound,
    pause,
    escape,
    advanceStory,
    finishStory,
    paused: () => paused,
    refresh: () => updateHud(true),
    mute,
    press: () => {
      if (ui.view === 'ending') $('.endActions button').click()
      else if (ui.view === 'menu') $('#start').click()
    },
  })
  initControls()
  updateMenu()
  $('#start').disabled = false
  screen.dataset.view = 'menu'
  sound.warm()
  requestAnimationFrame(animate)
}
init().catch((error) => {
  console.error(error)
  $('#loadError').hidden = false
  text(
    $('#loadError'),
    'The booth could not open. Reload with WebAssembly enabled and a working connection.',
  )
  text($('#start span'), 'Reload')
  $('#start').disabled = false
  $('#start').onclick = () => location.reload()
})
