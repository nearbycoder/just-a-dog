import cues from './audio/effects.js'
const $ = (q) => document.querySelector(q)
const $$ = (q) => Array.from(document.querySelectorAll(q))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const pressed = (el, value) => el.setAttribute('aria-pressed', String(value))

// Let a visitor pet a head without turning on any background audio. Respect
// the mute switch and effects level they last used in the game.
let audio, foley
async function chirp(id, rate = 1, gain = 0.56) {
  try {
    let prefs = {}
    try {
      prefs = JSON.parse(localStorage.getItem('just-a-dog:v1:options') || '{}') || {}
    } catch {}
    if (prefs.silent || prefs.effects === 0) return
    audio ??= new AudioContext()
    await audio.resume()
    foley ??= fetch(new URL('./audio/effects.mp3', import.meta.url))
      .then((res) => res.arrayBuffer())
      .then((b) => audio.decodeAudioData(b))
    const buffer = await foley
    const src = audio.createBufferSource(),
      level = audio.createGain()
    src.buffer = buffer
    src.playbackRate.value = rate
    level.gain.value = gain * Math.min(1, Math.max(0, (prefs.effects ?? 75) / 75))
    src.connect(level).connect(audio.destination)
    src.start(0, ...cues[id])
  } catch {} // All interactions also have a visual response.
}
const replies = [
  ['Easy…', 'Was that a pin?', 'Still here?'],
  ['Again!', 'Who’s a good boy?', 'Me! Me! Me!'],
  ['I am a wolf.', 'No photographs.', 'One more pat.'],
]
let clearBark,
  lastPet = -Infinity
for (const b of $$('[data-pet]')) {
  const j = Number(b.dataset.pet)
  let times = 0
  b.onclick = () => {
    const now = performance.now()
    if (now - lastPet < 230) return
    lastPet = now
    const bark = $('#bark')
    const r = b.getBoundingClientRect(),
      box = $('#hero').getBoundingClientRect()
    bark.style.setProperty('--x', r.left + r.width / 2 - box.left + 'px')
    bark.style.setProperty('--y', Math.max(24, r.top - box.top - 26) + 'px')
    bark.textContent = replies[j][times++ % replies[j].length]
    clearTimeout(clearBark)
    clearBark = setTimeout(() => (bark.textContent = ''), 1750)
    chirp(['whine', 'pair', 'woof'][j], [1.03, 1.22, 0.87][j], 0.41)
  }
}
const photo = $('#photo')
photo.onclick = () => {
  const open = photo.getAttribute('aria-pressed') !== 'true'
  pressed(photo, open)
  photo.setAttribute(
    'aria-label',
    open ? 'One very good boy. Fold the family photo' : 'Unfold the photo of the family dog',
  )
  $('#photoNote').textContent = open ? 'One very good boy.' : 'Unfold the photo'
  $('#reveal').textContent = open
    ? 'The family dog has three heads on a single collar.'
    : 'Only the middle head is showing.'
  chirp('paper', open ? 1.12 : 1.34, 0.48)
}
const gate = $('#gate')
let cake
gate.onclick = () => {
  const up = gate.getAttribute('aria-pressed') !== 'true'
  pressed(gate, up)
  gate.setAttribute('aria-label', up ? 'Put the dominoes back' : 'Lift the tiny red safety gate')
  clearTimeout(cake)
  $('#favorNote').textContent = up ? 'Oh no, the candle…' : 'Careful with the cake.'
  if (up)
    cake = setTimeout(
      () => ($('#favorNote').textContent = 'Make a wish, all three of you!'),
      reduced.matches ? 0 : 1150,
    )
}

const keyMap = {
  keys: {
    rows: [
      ['Aim', 'Mouse or arrow keys'],
      ['Pinch', 'Hold A or D'],
      ['Roll right / left', 'W / S or scroll'],
      ['Line up a fold', 'Move or press Shift'],
      ['Pump air', 'Space'],
      ['Release both', 'R'],
      ['Pause', 'Esc'],
    ],
    tip: 'Shift aims at the current mark. U aims at the last lock. M mutes. Use Tab and Enter in menus.',
  },
  click: {
    rows: [
      ['Pinch', 'Tap a ring'],
      ['Use both gloves', 'Tap the next ring'],
      ['Roll', 'Use the tray or wheel'],
      ['Fold', 'Drag or tap the first ring'],
      ['Pump', 'Tap Pump'],
      ['Release', 'Tap a glove or Release'],
      ['Pause', 'Tap the pause icon'],
    ],
    tip: 'Each pinch stays put. A second tap on the first spiral folds the new one back. To adjust a pinch, drag it along the tube.',
  },
  pad: {
    rows: [
      ['Aim', 'Left stick'],
      ['Pinch', 'X or A'],
      ['Roll right / left', 'RB / LB'],
      ['Line up a fold', 'Move or D-pad up'],
      ['Pump air', 'Y'],
      ['Release both', 'B'],
      ['Pause', 'Start'],
    ],
    tip: 'D-pad up aims at the current mark. Down aims at the last lock. Use the D-pad, A and B in menus. Labels follow the standard Xbox layout.',
  },
}
const tabs = $$('[role=tab]')
function choose(id) {
  const { rows, tip } = keyMap[id]
  for (const b of tabs) {
    b.setAttribute('aria-selected', String(id === b.id))
    b.tabIndex = id === b.id ? 0 : -1
  }
  const list = $('#mapping dl')
  $('#mapping').setAttribute('aria-labelledby', id)
  $('#mapping p').textContent = tip
  list.replaceChildren()
  for (const [name, action] of rows) {
    const row = document.createElement('div'),
      dt = document.createElement('dt'),
      dd = document.createElement('dd')
    dt.textContent = name
    dd.textContent = action
    row.append(dt, dd)
    list.append(row)
  }
}
for (const [i, b] of tabs.entries()) {
  b.onclick = () => choose(b.id)
  b.onkeydown = (e) => {
    const j = { Home: 0, End: 2, ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3 }[e.key]
    if (j === undefined) return
    e.preventDefault()
    tabs[j].focus()
    choose(tabs[j].id)
  }
}
if (matchMedia('(pointer:coarse)').matches) choose('click')

const cinema = $('#cinema'),
  player = $('video'),
  lightbox = $('#lightbox')
let firstScreening = true
function screenTrailer() {
  const play = () => player.play().catch(() => {}) // Native controls remain available.
  if (document.readyState === 'complete' || player.readyState || navigator.connection?.saveData)
    return play()

  // An immediate tap can put the first frames in competition with the page
  // artwork. Buffer a little while that loads. Manual play always takes over.
  const pending = new AbortController()
  const options = { signal: pending.signal }
  const title = $('#cinema h2 span')
  const label = title.textContent
  title.textContent = '· Loading trailer…'
  function clear() {
    clearTimeout(limit)
    pending.abort()
    title.textContent = label
  }
  function begin() {
    clear()
    if (cinema.open) play()
  }
  // A blocked image or a browser that ignores preload must not strand Play.
  const limit = setTimeout(begin, 8000)
  cinema.addEventListener(
    'close',
    () => {
      clear()
      player.preload = 'none'
      player.load()
    },
    options,
  )
  player.addEventListener('play', clear, options)
  window.addEventListener('load', begin, options)
  player.addEventListener(
    'progress',
    () => {
      if (player.buffered.length && player.buffered.end(0) >= 1.5) begin()
    },
    options,
  )
  player.preload = 'auto'
}
for (const modal of [cinema, lightbox]) {
  modal.querySelector('.close').onclick = () => modal.close()
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      modal.close()
  })
}
for (const link of $$('[data-screen]'))
  link.onclick = (e) => {
    if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || !cinema.showModal) return
    e.preventDefault()
    cinema.showModal()
    cinema.scrollTop = 0
    // WebKit can leave even a default captions track disabled. Select English
    // on first open only, so a visitor's later choice survives closing the reel.
    if (firstScreening && player.textTracks[0]) {
      player.textTracks[0].mode = 'showing'
      firstScreening = false
    }
    screenTrailer()
  }
cinema.addEventListener('close', () => player.pause())

const shots = [
  ['thread', 'Thread the tail', $('#shot').alt],
  [
    'first-fold',
    'Fold the first pair',
    'The left hand holds a little dog nose. The right hand folds the twisted ear toward it.',
  ],
  [
    'collar',
    'Share the air',
    'A glove guards the left neck. The other opens the collar to feed a tiny third muzzle.',
  ],
  [
    'tail',
    'Four feet, six ears',
    'The three heads watch the clown prepare to loop the last stretch of rubber.',
  ],
  [
    'wrong-neck',
    'Not that cheek!',
    'At the second beat, the left head swells while the clown grabs the other side.',
  ],
]
let shot = 0,
  swipe
function show(i) {
  shot = (i + shots.length) % shots.length
  const [id, caption, alt] = shots[shot]
  const href = 'media/' + id + '.jpg'
  $('#shot').src = href
  $('#shot').alt = alt
  $('#zoom').href = href
  $('#number').textContent = shot + 1 + ' / ' + shots.length
  $('#caption').textContent = caption
  if (lightbox.open) {
    $('#large').src = href
    $('#large').alt = alt
    $('#lightbox p').textContent = caption
  }
}
for (const el of $$('.deck button'))
  el.onclick = () => show(shot + (el.classList.contains('next') ? 1 : -1))
for (const section of [$('#gallery'), lightbox]) {
  section.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    show(shot + (e.key === 'ArrowLeft' ? -1 : 1))
  }
  section.onpointerdown = (e) => {
    swipe = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null
  }
  section.onpointerup = (e) => {
    if (!swipe) return
    const dx = e.clientX - swipe[0],
      dy = e.clientY - swipe[1]
    swipe = null
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      show(shot + Math.sign(-dx))
      swipe = 'done'
    }
  }
  section.onpointercancel = () => (swipe = null)
}
$('#zoom').onclick = (e) => {
  if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || !lightbox.showModal) return
  e.preventDefault()
  if (swipe === 'done' && e.detail) {
    swipe = null
    return
  }
  lightbox.showModal()
  show(shot)
}
