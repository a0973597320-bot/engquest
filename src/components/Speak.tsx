import { Volume2, Turtle } from 'lucide-react'
import { speak, speakDialog } from '../utils/speech'
import type { DialogLine } from '../types'
import { sfx } from '../utils/sfx'

export function SpeakBtns({ text, lines, compact }: { text?: string; lines?: DialogLine[]; compact?: boolean }) {
  const play = (rate: number) => {
    sfx.click()
    if (lines && lines.length > 1) speakDialog(lines, rate, true)
    else speak(lines && lines.length ? lines[0].text : text || '', rate, true)
  }
  const cls = `inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 text-sky-200 active:scale-95 ${compact ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'}`
  return (
    <span className="inline-flex gap-2">
      <button className={cls} onClick={(e) => { e.stopPropagation(); play(1.0) }} aria-label="正常速">
        <Volume2 size={compact ? 14 : 16} /> 正常速 (1.0x)
      </button>
      <button className={cls} onClick={(e) => { e.stopPropagation(); play(0.75) }} aria-label="慢速">
        <Turtle size={compact ? 14 : 16} /> 慢速 (0.75x)
      </button>
    </span>
  )
}

/** Tiny tap-to-speak icon for any English text. */
export function SpeakIcon({ text, className = '' }: { text: string; className?: string }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-full bg-sky-500/20 p-1.5 text-sky-200 active:scale-90 ${className}`}
      onClick={(e) => { e.stopPropagation(); sfx.click(); speak(text, 1.0, true) }}
      aria-label="朗讀"
    >
      <Volume2 size={14} />
    </button>
  )
}
