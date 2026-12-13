import type { DialogLine } from '../types'
import { bgm } from './bgm'

export type SpeechStatus = 'idle' | 'speaking' | 'error' | 'unsupported'

export interface SpeechSnapshot {
  supported: boolean
  status: SpeechStatus
  activeText: string | null
  lastError: string | null
  voiceCount: number
  englishVoices: Array<{ voiceURI: string; name: string; lang: string; localService: boolean }>
  preferredVoiceURI: string | null
  selectedVoiceName: string | null
  selectedVoiceLang: string | null
  standalonePwa: boolean
}

const VOICE_PREF_KEY = 'engquest_speech_voice_uri'

let enabled = true
let defaultRate = 1.0
let voices: SpeechSynthesisVoice[] = []
let listenersBound = false
let playSeq = 0
let status: SpeechStatus = 'idle'
let activeText: string | null = null
let lastError: string | null = null
let preferredVoiceURI: string | null = (() => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(VOICE_PREF_KEY) : null
  } catch {
    return null
  }
})()

// Strong reference set prevents iOS WebKit from garbage-collecting active utterances mid-flight.
const activeUtterances = new Set<SpeechSynthesisUtterance>()
const subscribers = new Set<(snap: SpeechSnapshot) => void>()

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return !!nav.standalone || !!window.matchMedia?.('(display-mode: standalone)').matches
}

function devLog(...args: unknown[]) {
  if (import.meta.env.DEV) {
    console.debug('[EngQuest Speech]', ...args)
  }
}

function loadVoices() {
  const s = synth()
  if (!s) return
  try {
    const list = s.getVoices()
    if (list && list.length) voices = list
  } catch {
    /* ignore */
  }
}

function getEnglishVoicesList(): SpeechSynthesisVoice[] {
  if (!voices.length) loadVoices()
  return voices.filter((v) => (v.lang || '').replace('_', '-').toLowerCase().startsWith('en'))
}

function pickVoice(alt = 0): SpeechSynthesisVoice | undefined {
  const en = getEnglishVoicesList()
  if (!en.length) return undefined

  // 1. User-selected preferred voice if still available on this device
  if (preferredVoiceURI && alt === 0) {
    const exact = en.find((v) => v.voiceURI === preferredVoiceURI)
    if (exact) return exact
  }

  // 2. Prefer localService en-US voices (most reliable in iOS Safari & standalone PWA), then any en-US, then any en
  const isUs = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase() === 'en-us'
  const localUs = en.filter((v) => isUs(v) && v.localService)
  const anyUs = en.filter(isUs)
  const localEn = en.filter((v) => v.localService)
  const pool = localUs.length ? localUs : anyUs.length ? anyUs : localEn.length ? localEn : en

  // Prefer natural/built-in clear English voices when multiple exist
  const nat = pool.filter((v) => /samantha|ava|allison|alex|nicky|aaron|natural|google|aria|jenny|zira/i.test(v.name))
  const list = nat.length ? nat : pool
  return list[alt % list.length]
}

export function getSpeechSnapshot(): SpeechSnapshot {
  const s = synth()
  const supported = !!s
  const en = supported ? getEnglishVoicesList() : []
  const chosen = supported ? pickVoice(0) : undefined
  return {
    supported,
    status: supported ? status : 'unsupported',
    activeText,
    lastError: supported ? lastError : '此瀏覽器不支援語音合成功能。',
    voiceCount: voices.length,
    englishVoices: en.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    })),
    preferredVoiceURI,
    selectedVoiceName: chosen?.name ?? null,
    selectedVoiceLang: chosen?.lang ?? 'en-US',
    standalonePwa: isStandalonePwa(),
  }
}

function notify() {
  const snap = getSpeechSnapshot()
  subscribers.forEach((fn) => fn(snap))
}

export function subscribeSpeech(fn: (snap: SpeechSnapshot) => void): () => void {
  subscribers.add(fn)
  fn(getSpeechSnapshot())
  return () => subscribers.delete(fn)
}

function bindGlobalListeners() {
  if (listenersBound || typeof window === 'undefined') return
  listenersBound = true
  const s = synth()
  if (s) {
    loadVoices()
    s.addEventListener?.('voiceschanged', () => {
      loadVoices()
      devLog('voiceschanged', voices.length)
      notify()
    })
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const cur = synth()
        if (cur) {
          loadVoices()
          try {
            if (cur.paused) cur.resume()
          } catch {
            /* ignore */
          }
        }
        // Reset stuck speaking flag if app returned from background
        if (status === 'speaking' && !synth()?.speaking) {
          status = 'idle'
          activeText = null
          bgm.setDucked(false)
        }
        notify()
      }
    })
  }
}

/** Safe initializer: loads voices and binds lifecycle listeners without queuing silent utterances that wedge iOS. */
export function initSpeech() {
  bindGlobalListeners()
  const s = synth()
  if (!s) {
    status = 'unsupported'
    notify()
    return
  }
  loadVoices()
  try {
    if (s.paused) s.resume()
  } catch {
    /* ignore */
  }
  notify()
}

/** Explicit re-init button handler for Settings diagnostics. */
export function resetSpeechService() {
  const s = synth()
  playSeq += 1
  activeUtterances.clear()
  bgm.setDucked(false)
  if (!s) {
    status = 'unsupported'
    lastError = '此裝置瀏覽器不支援語音合成。'
    notify()
    return
  }
  try {
    if (s.speaking || s.pending) s.cancel()
    if (s.paused) s.resume()
  } catch {
    /* ignore */
  }
  voices = []
  loadVoices()
  status = 'idle'
  activeText = null
  lastError = null
  devLog('resetSpeechService', { voices: voices.length, standalone: isStandalonePwa() })
  notify()
}

export function setPreferredVoiceURI(uri: string | null) {
  preferredVoiceURI = uri || null
  try {
    if (preferredVoiceURI) localStorage.setItem(VOICE_PREF_KEY, preferredVoiceURI)
    else localStorage.removeItem(VOICE_PREF_KEY)
  } catch {
    /* ignore */
  }
  notify()
}

export function setSpeechEnabled(v: boolean) {
  enabled = v
  if (!v) stopSpeech()
}

export function setSpeechRate(r: number) {
  defaultRate = r
}

export function getSpeechRate() {
  return defaultRate
}

function createUtterance(
  text: string,
  rate: number,
  pitch: number,
  alt: number,
  seq: number,
  allowFallbackRetry: boolean,
  useSystemDefaultVoice = false,
): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text)
  const v = useSystemDefaultVoice ? undefined : pickVoice(alt)
  if (v) {
    u.voice = v
    u.lang = v.lang || 'en-US'
  } else {
    u.lang = 'en-US'
  }
  u.rate = Math.max(0.5, Math.min(1.5, rate))
  u.pitch = pitch
  u.volume = 1.0

  u.onstart = () => {
    if (seq !== playSeq) return
    status = 'speaking'
    activeText = text
    lastError = null
    bgm.setDucked(true)
    devLog('onstart', { text, rate: u.rate, voice: v?.voiceURI ?? 'system-default', lang: u.lang })
    notify()
  }

  u.onend = () => {
    activeUtterances.delete(u)
    if (seq !== playSeq) return
    if (activeUtterances.size === 0) {
      status = 'idle'
      activeText = null
      bgm.setDucked(false)
      devLog('onend', { text })
      notify()
    }
  }

  u.onerror = (ev) => {
    activeUtterances.delete(u)
    const errCode = (ev as SpeechSynthesisErrorEvent).error || 'unknown'
    devLog('onerror', { errCode, text, voice: v?.voiceURI ?? 'system-default' })
    // Ignore normal cancellations when user taps another word quickly
    if (seq !== playSeq || errCode === 'canceled' || errCode === 'interrupted') {
      if (activeUtterances.size === 0 && seq === playSeq) {
        status = 'idle'
        activeText = null
        bgm.setDucked(false)
        notify()
      }
      return
    }
    // Automatic one-time fallback: if an explicit voice failed, retry with system default en-US
    if (allowFallbackRetry && v) {
      const s = synth()
      if (s) {
        const retry = createUtterance(text, rate, pitch, alt, seq, false, true)
        activeUtterances.add(retry)
        try {
          s.speak(retry)
          return
        } catch {
          activeUtterances.delete(retry)
        }
      }
    }
    status = 'error'
    activeText = null
    lastError = '英文語音暫時無法播放，請再點擊試聽。'
    bgm.setDucked(false)
    notify()
  }

  return u
}

/**
 * Synchronously triggers English speech directly inside a user tap/click gesture (iOS Safari & PWA safe).
 * Avoids unconditional speechSynthesis.cancel() when idle (which silently drops utterances on iOS WebKit).
 */
export function speak(text: string, rate = defaultRate, force = false) {
  bindGlobalListeners()
  const s = synth()
  if (!s) {
    status = 'unsupported'
    lastError = '此裝置不支援英文語音朗讀。'
    notify()
    return
  }
  if ((!enabled && !force) || !text.trim()) return

  const clean = text.trim()
  const seq = ++playSeq
  lastError = null

  try {
    if (s.paused) s.resume()
    const hadActive = s.speaking || s.pending || activeUtterances.size > 0
    if (hadActive) {
      activeUtterances.clear()
      s.cancel()
    }
    const u = createUtterance(clean, rate, 1, 0, seq, true)
    activeUtterances.add(u)
    // Call s.speak synchronously to preserve iOS user-gesture activation!
    s.speak(u)
  } catch (e) {
    devLog('speak exception', e)
    status = 'error'
    lastError = '英文語音暫時無法播放，請再點擊試聽。'
    bgm.setDucked(false)
    notify()
  }
}

/** Speak a two-person dialog; speakers differ by voice (if possible) and pitch. */
export function speakDialog(lines: DialogLine[], rate = defaultRate, force = false) {
  bindGlobalListeners()
  const s = synth()
  if (!s || (!enabled && !force) || !lines.length) return

  const seq = ++playSeq
  lastError = null

  try {
    if (s.paused) s.resume()
    if (s.speaking || s.pending || activeUtterances.size > 0) {
      activeUtterances.clear()
      s.cancel()
    }
    const multi = new Set(lines.map((l) => l.spk)).size > 1
    lines.forEach((ln) => {
      const isB = ln.spk === 'B'
      const u = createUtterance(ln.text.trim(), rate, multi ? (isB ? 1.2 : 0.9) : 1, isB ? 1 : 0, seq, false)
      activeUtterances.add(u)
      s.speak(u)
    })
  } catch {
    status = 'error'
    lastError = '英文語音暫時無法播放，請再點擊試聽。'
    bgm.setDucked(false)
    notify()
  }
}

export function stopSpeech() {
  playSeq += 1
  activeUtterances.clear()
  bgm.setDucked(false)
  const s = synth()
  try {
    if (s && (s.speaking || s.pending)) s.cancel()
  } catch {
    /* ignore */
  }
  status = 'idle'
  activeText = null
  notify()
}
