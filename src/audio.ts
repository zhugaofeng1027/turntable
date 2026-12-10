let audio: AudioContext | undefined

export function unlockAudio() {
  try {
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return
    if (!audio || audio.state === 'closed') audio = new Audio()
    // Called synchronously from the tap so Safari can grant audio playback.
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    // The wheel works normally on devices without audio support.
  }
}

function tone(context: AudioContext, at: number, frequency: number, length: number, volume: number, type: OscillatorType, endFrequency = frequency) {
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, at)
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, at + length)
  envelope.gain.setValueAtTime(0.0001, at)
  envelope.gain.exponentialRampToValueAtTime(volume, at + 0.003)
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
  oscillator.connect(envelope).connect(context.destination)
  oscillator.start(at)
  oscillator.stop(at + length + 0.01)
}

let nextTick = 0

export function playTicks(crossed: number) {
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime
  nextTick = Math.max(now, nextTick)
  // A frame can cross multiple boundaries. Don't build an audio backlog after a slow frame.
  for (let i = 0; i < crossed && nextTick < now + 0.025; i++) {
    tone(audio, nextTick, 1380, 0.035, 0.052, 'triangle', 460)
    nextTick += 0.009
  }
}

export function playWin() {
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime + 0.045
  for (const [index, frequency] of [659.25, 880, 1046.5].entries()) {
    tone(audio, now + index * 0.085, frequency, index === 2 ? 0.27 : 0.16, 0.075, 'sine')
  }
}
