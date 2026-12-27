import { K } from './engine.js'

export const heading = [
  'One good boy',
  'The middle child',
  'Tiny muzzle',
  'Front paws',
  'Back paws',
]
export const act = ['One good boy', 'The shared collar', 'Four feet and a tail', 'Three beats']
export const phaseNames = ['Shape', 'Share', 'Tail', 'Stand', 'Catch', 'Won', 'Pop']
export const turnName = (dir) => (dir > 0 ? 'right' : 'left')
export const gloveKeys = { keys: 'AD', mouse: 'AD', touch: 'LR', pad: 'XA' }
const misses = {
  1: 'Aim at the bright ring on the rubber.',
  2: 'That knot already has a glove on it.',
  3: 'Slide your pinch inside the gold marks.',
  4: 'Bring the two spirals together before rolling.',
  5: 'Wrong way! Twist the end and fold again.',
  6: 'Catch the loose spiral with your free glove.',
  7: 'A little more air. Open the collar again.',
  8: 'Hold the brass heart and roll left to open.',
  9: 'Roll right to shut the collar.',
  10: 'Open the heart, then pull the tail through it.',
  11: 'The middle head is low. Open it again.',
  12: 'Tail too short! Undo the back legs and trim them.',
  13: 'Roll left to undo this piece.',
  14: 'The collar slipped. Rebuild the lost piece.',
  16: 'It’s slipping! Catch the loose spiral.',
  17: 'Wrong one! Catch the glowing cheek.',
  18: 'Keep holding! Roll left to send the air back.',
  19: 'Let go of both gloves to start the count.',
  20: 'Soft cheek! Pump or undo the back legs.',
}
export function chapter(s) {
  if (s.phase >= K.STAND && s.phase !== K.POP) return 3
  return s.made === 0 ? 0 : s.made < 3 ? 1 : 2
}
export function part(s) {
  return [
    heading[s.made],
    'Share the air',
    'Thread the tail',
    'Hands off!',
    'A leak!',
    'Shift change',
    'Pop!',
  ][s.phase]
}
// The director only describes the state returned by Blood. Targets also feed
// focus movement and optional snap navigation on keyboard and gamepad.
export function direction(g, s) {
  const has = (k) => s.grip.includes(k)
  const inHand = s.grip[s.active]
  const order = (target, action, tip, sign = 0, tag = '', urgent = false) => ({
    target,
    action,
    sign,
    tag,
    urgent,
    tip: (s.note > 0 && misses[s.message]) || tip,
  })
  if (s.phase === K.SHAPE) {
    if (inHand === K.NECK + s.made - 1 && s.made)
      return order(inHand, 'roll', 'Roll left to undo, or release to keep it.', -1, 'Undo?')
    if (s.tb && !has(K.TIP)) return order(K.TIP, 'pin', 'Catch the loose end!', 0, 'Catch!', true)
    if (s.ta && !has(K.BASE))
      return order(K.BASE, 'pin', 'Catch the first spiral before it slips!', 0, 'Catch!', true)
    const k = s.ta ? K.TIP : K.BASE
    if (s.ta && s.tb) {
      if (!g.folded)
        return order(K.BASE, 'fold', 'Move the second spiral onto the first.', 0, 'Fold here')
      return order(
        K.BASE,
        'lock',
        'Roll ' + turnName(s.turn) + ' to lock the pair.',
        s.turn,
        'Lock',
      )
    }
    if (!has(k)) {
      const what = s.made < 3 ? 'snout' : 'leg'
      return order(
        k,
        'pin',
        s.ta
          ? 'Keep holding. Pinch the next gold ring.'
          : s.tb
            ? 'One spiral left! Remake the first pinch.'
            : 'Pinch the gold ring to start the ' + what + '.',
        0,
        s.ta ? 'Other glove' : 'Pinch',
      )
    }
    const dx = k === K.BASE ? s.target_a - s.ax : s.target_b - s.bx
    if (Math.abs(dx) > s.tolerance)
      return order(
        k,
        'slide',
        'Slide your pinch ' + (dx > 0 ? 'right' : 'left') + ' into the gold marks.',
        0,
        'Slide',
      )
    return order(
      k,
      'roll',
      s.ta ? 'Twist the second pinch either way.' : 'Hold the pinch. Roll either way to twist.',
      0,
      'Twist',
    )
  }
  if (s.phase === K.SHARE) {
    if (!has(K.NECK) && !has(K.NECK + 1))
      return order(
        K.NECK,
        'pin',
        s.valve
          ? 'Protect the left neck before it unravels!'
          : 'Pinch the left neck to protect both knots.',
        0,
        'Guard',
        !!s.valve,
      )
    if (!has(K.CLASP))
      return order(
        K.CLASP,
        'pin',
        'Keep the guard. Pinch the heart with the other glove.',
        0,
        'Collar',
      )
    if (!s.valve)
      return order(
        K.CLASP,
        'roll',
        'Roll left to open. Close when both marks light up.',
        -1,
        'Open',
      )
    if (s.air[1] >= 37 && s.air[2] >= 43)
      return order(K.CLASP, 'lock', 'Roll right now to trap the air!', 1, 'Close!', true)
    return order(K.CLASP, 'wait', 'Watch the bulge. Wait for both marks to light.', 0, 'Wait')
  }
  if (s.phase === K.TAIL) {
    if (g.spare < 100 || has(K.REAR)) {
      if (!has(K.REAR))
        return order(K.REAR, 'pin', 'Short tail! Pinch the back legs to trim them.', 0, 'Trim')
      return order(
        K.REAR,
        'roll',
        s.air[2] < K.MIN_MUZZLE
          ? 'Roll left to feed air back to the cheek.'
          : 'Roll left. Rebuild closer to the short edge.',
        -1,
        'Undo',
      )
    }
    if (s.air[2] < K.MIN_MUZZLE) {
      if (!has(K.CLASP))
        return order(K.CLASP, 'pin', 'Soft cheek! Pinch the heart or undo a leg.', 0, 'Air')
      if (!s.valve)
        return order(K.CLASP, 'roll', 'Open the heart to feed the soft cheek.', -1, 'Open')
      return order(
        K.NECK + 2,
        'pump',
        s.pulse ? 'Look! The cheek is filling.' : 'Pump once to refill the right cheek.',
        0,
        'Air!',
        true,
      )
    }
    if (!has(K.CLASP))
      return order(K.CLASP, 'pin', 'Pinch the collar at the brass heart.', 0, 'Collar')
    if (!s.valve)
      return order(K.CLASP, 'roll', 'Roll left to open the collar. Be quick!', -1, 'Open')
    if (s.threaded)
      return order(K.CLASP, 'lock', 'Roll right to seal the collar!', 1, 'Seal!', true)
    if (!has(K.END)) return order(K.END, 'pin', 'Keep the collar open. Grab the end!', 0, 'Tail')
    return order(K.CLASP, 'fold', 'Pull the tail through the gold ring.', 0, 'Through!')
  }
  if (s.phase === K.STAND) {
    if (s.grip[0] || s.grip[1])
      return order(0, 'release', 'Let go with both gloves. Count to three.')
    return order(
      0,
      'watch',
      s.saved > s.night
        ? 'No hands. Just three little beats.'
        : 'Hands off. Be ready to catch a swelling cheek.',
    )
  }
  if (s.phase === K.LEAK) {
    const k = K.NECK + s.danger
    if (!has(k))
      return order(
        k,
        'pin',
        'Pinch the swelling ' + (s.danger ? 'right' : 'left') + ' cheek!',
        0,
        'Catch!',
        true,
      )
    return order(k, 'lock', 'Roll left to send the air back.', -1, 'Reverse!')
  }
  return order(0, 'watch', '')
}

export function focusPoint(g, s, d) {
  if (
    d.action === 'slide' ||
    (d.action === 'pin' && ((d.target === K.TIP && !s.tb) || (d.target === K.BASE && !s.ta)))
  )
    return [d.target === K.BASE ? s.target_a : s.target_b, K.AXIS]
  if (d.action === 'fold' && s.phase === K.SHAPE) return [s.ax + 10, K.AXIS - 4]
  return d.target ? g.point(d.target) : [500, 270]
}
