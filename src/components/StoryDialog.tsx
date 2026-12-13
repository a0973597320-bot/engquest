import { useState } from 'react'
import ChiikawaMonsterSvg, { isMonsterId } from './ChiikawaMonsters'

export interface StoryLine {
  emoji: string
  img?: string
  name: string
  text: string
}

function isOpaquePhoto(img: string) {
  return img.includes('/scenes/') || img.includes('chiikawa_nervous.png')
}

export default function StoryDialog({ lines, onDone, tone = 'normal' }: { lines: StoryLine[]; onDone: () => void; tone?: 'normal' | 'boss' }) {
  const [i, setI] = useState(0)
  const ln = lines[i]
  const next = () => (i + 1 >= lines.length ? onDone() : setI(i + 1))
  const opaque = ln.img ? isOpaquePhoto(ln.img) : false

  return (
    <div className="fade-in absolute inset-0 z-[60] flex flex-col justify-end bg-black/88 p-4" onClick={next}>
      <button
        className="absolute right-4 top-4 rounded-full border border-white/30 bg-black/60 px-4 py-1.5 text-sm font-bold text-white"
        onClick={(e) => { e.stopPropagation(); onDone() }}
      >
        略過 ⏭
      </button>
      <div className="flex flex-1 items-center justify-center" key={i}>
        <span className="mon-enter relative flex items-center justify-center">
          {ln.img ? (
            opaque ? (
              <img
                src={ln.img}
                alt={ln.name}
                className="h-44 w-44 rounded-3xl border-2 border-white/70 object-cover shadow-2xl"
              />
            ) : (
              <div className="relative flex items-center justify-center">
                <span className="pointer-events-none absolute h-40 w-40 rounded-full bg-amber-100/15 blur-2xl" />
                <img
                  src={ln.img}
                  alt={ln.name}
                  className="relative h-48 w-48 object-contain"
                  style={{ filter: 'drop-shadow(0 0 14px rgba(255,244,214,0.45)) drop-shadow(0 6px 14px rgba(0,0,0,0.45))' }}
                />
              </div>
            )
          ) : isMonsterId(ln.emoji) ? (
            <ChiikawaMonsterSvg id={ln.emoji} state="idle" size={180} />
          ) : (
            <span className="text-[112px]">{ln.emoji}</span>
          )}
        </span>
      </div>
      <div className={`mb-6 rounded-2xl border-2 p-4 ${tone === 'boss' ? 'border-rose-500/70 bg-rose-950/90' : 'border-amber-300/60 bg-panel/95'}`}>
        <div className="mb-1 flex items-center gap-2 text-sm font-bold text-amber-300">
          {ln.img && (
            <span className="avatar-cream flex h-7 w-7 items-center justify-center overflow-hidden p-0.5">
              <img src={ln.img} alt="" className={`h-full w-full ${opaque ? 'object-cover' : 'object-contain'}`} />
            </span>
          )}
          <span>{ln.name}</span>
        </div>
        <p className="min-h-[3.5rem] text-lg leading-relaxed">{ln.text}</p>
        <div className="mt-1 text-right text-xs text-slate-400">點擊繼續 ▶ {i + 1}/{lines.length}</div>
      </div>
    </div>
  )
}
