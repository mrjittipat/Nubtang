const SOUND_KEY = 'nubtung:sound'

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== '0'
  } catch {
    return true
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? '1' : '0')
  } catch {
    // ignore storage errors
  }
}

let audioCtx: AudioContext | null = null
function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) audioCtx = new Ctor()
  if (audioCtx.state === 'suspended') void audioCtx.resume()
  return audioCtx
}

function tone(ctx: AudioContext, freq: number, start: number, dur: number, gainPeak: number, type: OscillatorType = 'sine') {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

/** สังเคราะห์เสียงเหรียญตกกระปุก / ฉลองถึงเป้า / เด้งน้องกระรอก ด้วย Web Audio API */
export function playSound(kind: 'coin' | 'fanfare' | 'pop' = 'coin'): void {
  if (!isSoundEnabled()) return
  const ctx = getCtx()
  if (!ctx) return
  const t = ctx.currentTime
  if (kind === 'coin') {
    tone(ctx, 1318.5, t, 0.12, 0.12, 'triangle') // E6
    tone(ctx, 1975.5, t + 0.065, 0.24, 0.14, 'sine') // B6
  } else if (kind === 'fanfare') {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5] // C5 E5 G5 C6 E6
    notes.forEach((f, i) => tone(ctx, f, t + i * 0.075, 0.28, 0.13, i % 2 === 0 ? 'triangle' : 'sine'))
  } else {
    tone(ctx, 520, t, 0.08, 0.09, 'sine')
    tone(ctx, 740, t + 0.04, 0.1, 0.08, 'sine')
  }
}

export function triggerCoinBurst(intensity: 'normal' | 'big' = 'normal'): void {
  playSound(intensity === 'big' ? 'fanfare' : 'coin')
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nubtung:coins', { detail: { intensity } }))
  }
}
