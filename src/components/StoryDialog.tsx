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

export default function StoryDialog({
  lines,
  bgImg,
  onDone,
  tone = 'normal',
}: {
  lines: StoryLine[]
  bgImg: string
  onDone: () => void
  tone?: 'normal' | 'boss'
}) {
  const [i, setI] = useState(0)
  const ln = lines[i]
  const next = () => (i + 1 >= lines.length ? onDone() : setI(i + 1))
  const opaque = ln.img ? isOpaquePhoto(ln.img) : false

  return (
    <div
      className="fade-in absolute inset-0 z-[60] flex flex-col justify-between overflow-hidden select-none"
      onClick={next}
    >
      {/* Full clean scenery background at natural saturation */}
      <img
        src={bgImg}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Subtle bottom vignette only for dialogue box grounding */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
        style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(28,22,18,0.38) 100%)' }}
      />

      {/* Top-right Skip button — protected by iPhone Safe Area */}
      <div className="safe-t relative z-20 flex justify-end px-4">
        <button
          className="min-h-[40px] rounded-full border-2 border-[#6B4E3D] bg-[#FFFDF6]/95 px-4 py-1.5 text-xs font-black text-[#5C4D44] shadow-md active:scale-95"
          onClick={(e) => {
            e.stopPropagation()
            onDone()
          }}
        >
          略過劇情 ⏭
        </button>
      </div>

      {/* Upper stage: Speaker standing naturally on the ground with soft elliptical shadow */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-end pb-7" key={i}>
        <div className="mon-enter relative flex flex-col items-center">
          {ln.img ? (
            opaque ? (
              <img
                src={ln.img}
                alt={ln.name}
                className="relative z-10 h-40 w-40 rounded-full border-[3px] border-[#FFFDF6] object-cover shadow-xl"
              />
            ) : (
              <img
                src={ln.img}
                alt={ln.name}
                className="sticker-outline relative z-10 h-48 w-48 object-contain"
              />
            )
          ) : isMonsterId(ln.emoji) ? (
            <div className="relative z-10">
              <ChiikawaMonsterSvg id={ln.emoji} state="idle" size={172} />
            </div>
          ) : (
            <span className="relative z-10 text-[104px] leading-none">{ln.emoji}</span>
          )}
          <div className="ground-shadow -mt-3 h-4 w-32" />
        </div>
      </div>

      {/* Bottom Japanese RPG Cream Dialogue Box with independent top-left Nameplate */}
      <div className="relative z-20 px-4 pb-6 safe-b">
        <div
          className={`relative rounded-2xl border-2 px-4 pb-3.5 pt-5 shadow-xl ${
            tone === 'boss'
              ? 'border-[#C85A6E] bg-[#FFF8F6]/96'
              : 'border-[#7A5C48] bg-[#FFFDF6]/96'
          }`}
        >
          {/* Independent top-left character nameplate */}
          <div
            className={`absolute -top-4 left-4 inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-0.5 text-xs font-black shadow-sm ${
              tone === 'boss'
                ? 'border-[#C85A6E] bg-[#FFE4EA] text-[#8F283D]'
                : 'border-[#7A5C48] bg-[#FFE082] text-[#5C4520]'
            }`}
          >
            <span>{ln.name}</span>
          </div>

          <p className="min-h-[3.75rem] text-[16px] font-bold leading-relaxed text-[#4A3728]">
            {ln.text}
          </p>

          <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] font-black text-[#9A7E6B]">
            <span>點擊繼續 ▶</span>
            <span className="rounded-full bg-[#EFE2D4] px-2 py-0.5 text-[10px] text-[#6B5344]">
              {i + 1} / {lines.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
