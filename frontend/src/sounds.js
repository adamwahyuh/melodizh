let ctx

function tone(freq, start, duration, volume = 0.2) {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume() // Safari starts it suspended until a user gesture
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = freq
  osc.type = 'triangle'
  gain.gain.setValueAtTime(volume, ctx.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration)
}

export function playCorrect() {
  tone(660, 0, 0.15)
  tone(880, 0.12, 0.25)
}

export function playWrong() {
  tone(300, 0, 0.2)
  tone(220, 0.15, 0.3)
}

// A short, quiet tick in the same key as the answer sounds (E6), for every button press.
export function playClick() {
  tone(1320, 0, 0.06, 0.07)
}

// Every button and every link (anything that takes you somewhere) ticks.
// Answer buttons (.option) already get playCorrect/playWrong, so they don't tick as well.
const CLICKABLE = 'button, a[href], .btn, [role="button"], [role="tab"]'
export function listenForClicks() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.(CLICKABLE)
    if (el && !el.closest('.option')) playClick()
  })
}
