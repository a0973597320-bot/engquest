import { useState } from 'react'
import ChiikawaMonsterSvg, { isMonsterId } from './ChiikawaMonsters'

export interface StoryLine {
  emoji: string
  img?: string
  name: string
  text: string
}

export default function StoryDialog({ lines, onDone, tone = 'normal' }: { lines: StoryLine[]; onDone: () => void; tone?: 'normal' | 'boss' }) {
  const [i, setI] = useState(0)
  const ln = lines[i]
  const next = () => (i + 1 >= lines.length ? onDone() : setI(i + 1))
  return (
    <div className="fade-in absolute inset-0 z-[60] flex flex-col justify-end bg-black/90 p-4" onClick={next}>
      <button
        className="absolute right-4 top-4 rounded-full border border-white/30 bg-black/60 px-4 py-1.5 text-sm text-white"
        onClick={(e) => { e.stopPropagation(); onDone() }}
      >
        略過 ⏭
      </button>
      <div className="flex flex-1 items-center justify-center" key={i}>
        <span className="mon-enter">
          {ln.img ? (
            <img src={ln.img} alt={ln.name} className="sticker-outline h-44 w-44 rounded-3xl border-4 border-white/80 bg-white/95 object-cover shadow-2xl" />
          ) : isMonsterId(ln.emoji) ? (
            <ChiikawaMonsterSvg id={ln.emoji} state="idle" size={180} />
          ) : (
            <span className="text-[112px]">{ln.emoji}</span>
          )}
        </span>
      </div>
      <div className={`mb-6 rounded-2xl border-2 p-4 ${tone === 'boss' ? 'border-rose-500/70 bg-rose-950/90' : 'border-amber-300/60 bg-panel/95'}`}>
        <div className="mb-1 flex items-center gap-2 text-sm font-bold text-amber-300">
          {ln.img && <img src={ln.img} alt="" className="h-7 w-7 rounded-full border border-white object-cover" />}
          <span>{ln.name}</span>
        </div>
        <p className="min-h-[3.5rem] text-lg leading-relaxed">{ln.text}</p>
        <div className="mt-1 text-right text-xs text-slate-400">點擊繼續 ▶ {i + 1}/{lines.length}</div>
      </div>
    </div>
  )
}
