import { useEffect, useState } from 'react'
import { Volume2, Turtle } from 'lucide-react'
import { getSpeechSnapshot, speak, speakDialog, subscribeSpeech, type SpeechSnapshot } from '../utils/speech'
import type { DialogLine } from '../types'

export function SpeakBtns({ text, lines, compact, mini }: { text?: string; lines?: DialogLine[]; compact?: boolean; mini?: boolean }) {
  const [snap, setSnap] = useState<SpeechSnapshot>(() => getSpeechSnapshot())
  const [activeBtn, setActiveBtn] = useState<number | null>(null)

  useEffect(() => subscribeSpeech(setSnap), [])

  const targetText = lines && lines.length ? lines[0].text : text || ''
  const isSpeakingThis = snap.status === 'speaking' && !!targetText && snap.activeText === targetText.trim()

  // Trigger speech synchronously inside the click handler (no sfx.click() / async delay before speak on iOS!)
  const play = (rate: number) => {
    setActiveBtn(rate)
    if (lines && lines.length > 1) speakDialog(lines, rate, true)
    else speak(targetText, rate, true)
  }

  const baseCls = mini
    ? 'inline-flex min-h-[36px] items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 active:scale-95'
    : `inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-500/15 text-sky-200 active:scale-95 ${compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm font-bold'}`

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <span className="inline-flex gap-1.5">
        <button
          type="button"
          className={`${baseCls} ${isSpeakingThis && activeBtn === 1.0 ? 'ring-2 ring-sky-400' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            play(1.0)
          }}
          aria-label="正常速朗讀"
        >
          <Volume2 size={mini ? 13 : compact ? 15 : 16} className={isSpeakingThis && activeBtn === 1.0 ? 'animate-pulse' : ''} />
          {mini ? '聽整句' : '正常速 (1.0x)'}
        </button>
        <button
          type="button"
          className={`${baseCls} ${isSpeakingThis && activeBtn === 0.75 ? 'ring-2 ring-sky-400' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            play(0.75)
          }}
          aria-label="慢速朗讀"
        >
          <Turtle size={mini ? 13 : compact ? 15 : 16} className={isSpeakingThis && activeBtn === 0.75 ? 'animate-pulse' : ''} />
          {mini ? '慢速' : '慢速 (0.75x)'}
        </button>
      </span>
      {snap.status === 'error' && snap.lastError && !mini && (
        <span className="text-[11px] font-bold text-rose-400">{snap.lastError}</span>
      )}
    </span>
  )
}

/** Tap-to-speak icon with generous touch target for any English word or sentence. */
export function SpeakIcon({ text, className = '' }: { text: string; className?: string }) {
  const [snap, setSnap] = useState<SpeechSnapshot>(() => getSpeechSnapshot())
  useEffect(() => subscribeSpeech(setSnap), [])
  const active = snap.status === 'speaking' && snap.activeText === text.trim()

  return (
    <button
      type="button"
      className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full bg-sky-500/20 p-2 text-sky-200 active:scale-90 ${active ? 'ring-2 ring-sky-400' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation()
        speak(text, 1.0, true)
      }}
      aria-label="朗讀英文"
    >
      <Volume2 size={15} className={active ? 'animate-pulse' : ''} />
    </button>
  )
}
