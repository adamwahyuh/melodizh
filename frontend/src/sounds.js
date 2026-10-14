let ctx

function tone(freq, start, duration) {
  ctx ??= new AudioContext()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = freq
  osc.type = 'triangle'
  gain.gain.setValueAtTime(0.2, ctx.currentTime + start)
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
