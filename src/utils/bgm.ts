import type { BgmTrack } from '../types'

const TRACK_URL: Record<BgmTrack, string> = {
  pajama: '/assets/audio/bgm_pajama.mp3',
  hachiware: '/assets/audio/bgm_hachiware.mp3',
}

let enabled = true
let volume = 0.4
let ducked = false
let track: BgmTrack = 'pajama'
let inBattle = false
let audio: HTMLAudioElement | null = null
let currentSrc = ''
let fadeTimer: number | null = null
let pendingUnlock = false
let fallbackMode = false
let fallbackTimer: number | null = null
let fallbackCtx: AudioContext | null = null
let fallbackStep = 0
let visBound = false

// Gentle music-box fallback notes (C major pentatonic) if MP3 cannot load
const BOX_NOTES = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 880.0]

function clearFade() {
  if (fadeTimer !== null) {
    window.clearInterval(fadeTimer)
    fadeTimer = null
  }
}

function stopFallback() {
  if (fallbackTimer !== null) {
    window.clearInterval(fallbackTimer)
    fallbackTimer = null
  }
}

function startFallback() {
  if (fallbackTimer !== null || !shouldPlay()) return
  const playNote = () => {
    if (!shouldPlay()) return
    try {
      if (!fallbackCtx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (!AC) return
        fallbackCtx = new AC()
      }
      if (fallbackCtx.state === 'suspended') void fallbackCtx.resume()
      const t = fallbackCtx.currentTime
      const o = fallbackCtx.createOscillator()
      const g = fallbackCtx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(BOX_NOTES[fallbackStep++ % BOX_NOTES.length], t)
      const peak = Math.max(0.005, volume * 0.14)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(peak, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
      o.connect(g).connect(fallbackCtx.destination)
      o.start(t)
      o.stop(t + 0.58)
    } catch {
      /* ignore */
    }
  }
  playNote()
  fallbackTimer = window.setInterval(playNote, 620)
}

function shouldPlay(): boolean {
  return enabled && !inBattle && typeof document !== 'undefined' && !document.hidden
}

function bindVisibility() {
  if (visBound || typeof document === 'undefined') return
  visBound = true
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseImmediate()
    } else if (shouldPlay()) {
      fadeInPlay()
    }
  })
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null
  bindVisibility()
  const targetUrl = TRACK_URL[track]
  if (!audio || currentSrc !== targetUrl) {
    clearFade()
    if (audio) {
      audio.pause()
      audio.src = ''
    }
    fallbackMode = false
    stopFallback()
    const el = new Audio(targetUrl)
    el.loop = true
    el.preload = 'auto'
    el.volume = 0
    el.addEventListener('error', () => {
      fallbackMode = true
      if (shouldPlay()) startFallback()
    })
    audio = el
    currentSrc = targetUrl
  }
  return audio
}

function pauseImmediate() {
  clearFade()
  stopFallback()
  if (audio && !audio.paused) {
    audio.pause()
    audio.volume = 0
  }
}

function fadeOutPause(ms = 250) {
  clearFade()
  stopFallback()
  if (!audio || audio.paused) return
  const el = audio
  const startVol = el.volume
  if (startVol <= 0.01) {
    el.pause()
    el.volume = 0
    return
  }
  const steps = 10
  let step = 0
  fadeTimer = window.setInterval(() => {
    step++
    el.volume = Math.max(0, startVol * (1 - step / steps))
    if (step >= steps) {
      clearFade()
      el.pause()
      el.volume = 0
    }
  }, Math.max(15, Math.floor(ms / steps)))
}

function fadeInPlay(ms = 320) {
  if (!shouldPlay()) return
  if (fallbackMode) {
    startFallback()
    return
  }
  const el = ensureAudio()
  if (!el) return
  clearFade()
  const target = Math.max(0, Math.min(1, volume))
  if (el.paused) {
    el.volume = 0
    const p = el.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        pendingUnlock = false
        rampVolume(el, target, ms)
      }).catch(() => {
        // Autoplay blocked; wait for first user gesture
        pendingUnlock = true
      })
    } else {
      rampVolume(el, target, ms)
    }
  } else {
    rampVolume(el, target, ms)
  }
}

function rampVolume(el: HTMLAudioElement, target: number, ms: number) {
  clearFade()
  const start = el.volume
  const steps = 10
  let step = 0
  fadeTimer = window.setInterval(() => {
    step++
    el.volume = Math.max(0, Math.min(1, start + (target - start) * (step / steps)))
    if (step >= steps) {
      clearFade()
      el.volume = target
    }
  }, Math.max(16, Math.floor(ms / steps)))
}

export const bgm = {
  configure(opts: { enabled?: boolean; volume?: number; track?: BgmTrack }) {
    const prevTrack = track
    if (opts.enabled !== undefined) enabled = opts.enabled
    if (opts.volume !== undefined) volume = Math.max(0, Math.min(1, opts.volume))
    if (opts.track !== undefined) track = opts.track

    if (!shouldPlay()) {
      fadeOutPause(220)
      return
    }
    if (prevTrack !== track) {
      ensureAudio()
      fadeInPlay(300)
    } else if (audio && !audio.paused) {
      clearFade()
      audio.volume = ducked ? volume * 0.22 : volume
    } else {
      fadeInPlay(300)
    }
  },

  setDucked(v: boolean) {
    ducked = v
    if (audio && !audio.paused) {
      clearFade()
      audio.volume = ducked ? volume * 0.22 : volume
    }
  },

  setInBattle(battle: boolean) {
    if (inBattle === battle) return
    inBattle = battle
    if (inBattle) fadeOutPause(250)
    else if (shouldPlay()) fadeInPlay(350)
  },

  /** Call on first user gesture to satisfy browser autoplay policy. */
  unlock() {
    if (shouldPlay() && (pendingUnlock || !audio || audio.paused)) {
      pendingUnlock = false
      fadeInPlay(300)
    }
  },
}
