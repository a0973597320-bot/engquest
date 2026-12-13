// Pure Web Audio API retro SFX engine + Chiikawa character voice clips.
let ctx: AudioContext | null = null
let enabled = true
let voiceEnabled = true

export type VoiceId =
  | 'start'
  | 'chiikawa_ok'
  | 'chiikawa_fail'
  | 'usagi_ok'
  | 'usagi_crit'
  | 'usagi_fail'
  | 'hachiware_cutin'
  | 'defeat'
  | 'armor_shop'

const VOICE_URL: Record<VoiceId, string> = {
  start: '/assets/audio/voice_start.mp3',
  chiikawa_ok: '/assets/audio/voice_chiikawa_ok.mp3',
  chiikawa_fail: '/assets/audio/voice_chiikawa_fail.mp3',
  usagi_ok: '/assets/audio/voice_usagi_ok.mp3',
  usagi_crit: '/assets/audio/voice_usagi_crit.mp3',
  usagi_fail: '/assets/audio/voice_usagi_fail.mp3',
  hachiware_cutin: '/assets/audio/voice_hachiware_cutin.mp3',
  defeat: '/assets/audio/voice_defeat.mp3',
  armor_shop: '/assets/audio/voice_armor_shop.mp3',
}

const voicePool = new Map<VoiceId, HTMLAudioElement>()
let activeVoice: HTMLAudioElement | null = null

// C major pentatonic, climbing up for combos
const PENTA = [0, 2, 4, 7, 9]
function comboFreq(combo: number): number {
  const i = Math.max(0, Math.min(combo - 1, 14))
  const oct = Math.floor(i / PENTA.length)
  const semis = PENTA[i % PENTA.length] + oct * 12
  return 261.63 * Math.pow(2, semis / 12) // from C4
}

function ac(): AudioContext | null {
  if (!enabled) return null
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.12, delay = 0, slideTo?: number) {
  const a = ac()
  if (!a) return
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function noise(dur: number, vol = 0.1, delay = 0, hp = 800) {
  const a = ac()
  if (!a) return
  const t = a.currentTime + delay
  const len = Math.floor(a.sampleRate * dur)
  const buf = a.createBuffer(1, len, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const s = a.createBufferSource()
  s.buffer = buf
  const f = a.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = hp
  const g = a.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(a.destination)
  s.start(t)
}

export const sfx = {
  setEnabled(v: boolean) {
    enabled = v
  },
  setVoiceEnabled(v: boolean) {
    voiceEnabled = v
    if (!v && activeVoice) {
      activeVoice.pause()
      activeVoice.currentTime = 0
    }
  },
  playVoice(id: VoiceId) {
    if (!voiceEnabled || typeof window === 'undefined') return
    try {
      if (activeVoice) {
        activeVoice.pause()
        activeVoice.currentTime = 0
      }
      let el = voicePool.get(id)
      if (!el) {
        el = new Audio(VOICE_URL[id])
        el.preload = 'auto'
        voicePool.set(id, el)
      }
      el.currentTime = 0
      el.volume = 0.85
      activeVoice = el
      void el.play().catch(() => {
        /* ignore autoplay/missing */
      })
    } catch {
      /* ignore */
    }
  },
  /** Call on first user gesture to wake the AudioContext. */
  unlock() {
    const prev = enabled
    enabled = true
    const a = ac()
    enabled = prev
    if (a) {
      const o = a.createOscillator()
      const g = a.createGain()
      g.gain.value = 0.0001
      o.connect(g).connect(a.destination)
      o.start()
      o.stop(a.currentTime + 0.01)
    }
  },
  click() {
    tone(660, 0.05, 'square', 0.06)
  },
  /** slash hit; pitch climbs with combo */
  hit(combo: number) {
    const f = comboFreq(combo)
    noise(0.12, 0.08, 0, 2500)
    tone(f, 0.12, 'square', 0.1)
    tone(f * 2, 0.16, 'triangle', 0.08, 0.05)
  },
  crit() {
    // thick chord
    const base = 220
    ;[1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.4, 'sawtooth', 0.07, i * 0.02))
    noise(0.25, 0.12, 0, 1500)
  },
  kill(combo = 1) {
    noise(0.35, 0.14, 0, 400)
    tone(180, 0.3, 'sawtooth', 0.1, 0, 40)
    const f = comboFreq(combo)
    tone(f * 2, 0.1, 'square', 0.08, 0.12)
  },
  coin() {
    tone(988, 0.08, 'square', 0.08, 0.05)
    tone(1319, 0.2, 'square', 0.08, 0.12)
  },
  hurt() {
    tone(110, 0.3, 'sawtooth', 0.18, 0, 45)
    noise(0.2, 0.12, 0, 200)
  },
  bossIntro() {
    tone(98, 0.9, 'sawtooth', 0.14, 0)
    tone(147, 0.9, 'sawtooth', 0.1, 0.0)
    tone(98, 0.6, 'sawtooth', 0.14, 1.0)
    tone(131, 0.9, 'sawtooth', 0.12, 1.0)
  },
  rage() {
    tone(80, 0.7, 'sawtooth', 0.16, 0, 40)
    noise(0.5, 0.1, 0, 300)
  },
  buy() {
    tone(784, 0.07, 'square', 0.08)
    tone(1047, 0.07, 'square', 0.08, 0.07)
    tone(1568, 0.16, 'square', 0.08, 0.14)
  },
  heal() {
    ;[523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.1, i * 0.07))
  },
  victory() {
    ;[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'square', 0.09, i * 0.11))
    tone(1568, 0.6, 'triangle', 0.1, 0.8)
  },
  starPop(index: number) {
    const freqs = [880, 1047, 1319]
    const f = freqs[index % freqs.length]
    tone(f, 0.11, 'triangle', 0.11)
    tone(f * 1.5, 0.14, 'sine', 0.06, 0.04)
  },
  stamp() {
    tone(160, 0.09, 'triangle', 0.14, 0, 72)
    noise(0.06, 0.08, 0, 500)
  },
  weedPop() {
    tone(360, 0.06, 'sine', 0.09, 0, 620)
    noise(0.04, 0.04, 0.01, 1600)
  },
  weedTug() {
    tone(240, 0.09, 'triangle', 0.1, 0, 520)
    noise(0.07, 0.06, 0.01, 900)
  },
  collectibleChime() {
    tone(1047, 0.11, 'sine', 0.09)
    tone(1319, 0.13, 'sine', 0.09, 0.07)
    tone(1568, 0.18, 'triangle', 0.08, 0.14)
  },
  defeat() {
    ;[392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, i * 0.2))
  },
}
