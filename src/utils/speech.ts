import type { DialogLine } from '../types'

let enabled = true
let defaultRate = 1.0
let voices: SpeechSynthesisVoice[] = []
let inited = false

const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)

function loadVoices() {
  const s = synth()
  if (s) voices = s.getVoices()
}

/** Call from the first click (iOS Safari / Android Chrome need a user gesture). */
export function initSpeech() {
  const s = synth()
  if (!s) return
  loadVoices()
  if (!inited) {
    inited = true
    s.addEventListener?.('voiceschanged', loadVoices)
    try {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      s.cancel()
      s.speak(u)
    } catch {
      /* ignore */
    }
  }
}

export function setSpeechEnabled(v: boolean) {
  enabled = v
  if (!v) synth()?.cancel()
}

export function setSpeechRate(r: number) {
  defaultRate = r
}

export function getSpeechRate() {
  return defaultRate
}

function pickVoice(alt = 0): SpeechSynthesisVoice | undefined {
  if (!voices.length) loadVoices()
  const us = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === 'en-us')
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const pool = us.length ? us : en
  if (!pool.length) return undefined
  // prefer natural-sounding voices first
  const nat = pool.filter((v) => /natural|google|samantha|aria|jenny|zira|siri/i.test(v.name))
  const list = nat.length ? nat : pool
  return list[alt % list.length]
}

function makeUtter(text: string, rate: number, pitch = 1, alt = 0) {
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice(alt)
  if (v) {
    u.voice = v
    u.lang = v.lang
  } else u.lang = 'en-US'
  u.rate = rate
  u.pitch = pitch
  return u
}

export function speak(text: string, rate = defaultRate, force = false) {
  const s = synth()
  if (!s || (!enabled && !force) || !text) return
  try {
    s.cancel()
    s.speak(makeUtter(text, rate))
  } catch {
    /* ignore */
  }
}

/** Speak a two-person dialog; speakers differ by voice (if possible) and pitch. */
export function speakDialog(lines: DialogLine[], rate = defaultRate, force = false) {
  const s = synth()
  if (!s || (!enabled && !force) || !lines.length) return
  try {
    s.cancel()
    const multi = new Set(lines.map((l) => l.spk)).size > 1
    lines.forEach((ln) => {
      const isB = ln.spk === 'B'
      const u = makeUtter(ln.text, rate, multi ? (isB ? 1.35 : 0.8) : 1, isB ? 1 : 0)
      s.speak(u)
    })
  } catch {
    /* ignore */
  }
}

export function stopSpeech() {
  synth()?.cancel()
}
