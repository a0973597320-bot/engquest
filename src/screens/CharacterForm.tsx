import { useState } from 'react'
import { CHARACTERS, STARTER_CHARACTERS, isCharacterId } from '../data/characters'
import type { CharacterId } from '../types'
import { sfx } from '../utils/sfx'
import AvatarBadge from '../components/AvatarBadge'

export default function CharacterForm({
  initial,
  unlockedIds,
  onboarding = true,
  onSave,
  title,
  defaultName,
  submitLabel = '🐾 領取討伐證，出發！',
}: {
  initial?: { nickname: string; avatar: string } | null
  unlockedIds?: CharacterId[]
  onboarding?: boolean
  onSave: (p: { nickname: string; avatar: CharacterId }) => void
  title: string
  defaultName?: string
  submitLabel?: string
}) {
  const [name, setName] = useState(initial?.nickname ?? defaultName ?? '除草新人')
  const [avatar, setAvatar] = useState<CharacterId>(() => (isCharacterId(initial?.avatar) ? initial.avatar : 'chiikawa'))

  const allowedIds = onboarding ? STARTER_CHARACTERS : (unlockedIds ?? STARTER_CHARACTERS)
  const list = CHARACTERS.filter((c) => allowedIds.includes(c.id))

  return (
    <div className="space-y-4">
      <h2 className="text-center text-2xl font-black text-amber-300">{title}</h2>
      <input
        value={name}
        maxLength={12}
        onChange={(e) => setName(e.target.value)}
        placeholder="除草新人"
        className="w-full rounded-xl border-2 border-white/20 bg-panel2 px-4 py-3 text-lg outline-none focus:border-amber-300"
      />

      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-300">
          {onboarding ? '選擇你的初始討伐夥伴（免費）' : '選擇已解鎖的出戰夥伴'}
        </div>
        {list.map((c) => {
          const on = avatar === c.id
          return (
            <button
              key={c.id}
              onClick={() => { sfx.click(); setAvatar(c.id) }}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition active:scale-[.98] ${
                on ? 'border-amber-300 bg-amber-400/15 ring-2 ring-amber-300/40' : 'border-white/15 bg-panel2'
              }`}
            >
              <AvatarBadge id={c.id} size={54} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-black">{c.name}</span>
                  <span className="rounded-full bg-pink-400/20 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                    {c.skillName}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">{c.skillDesc}</p>
              </div>
              {on && <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-black text-black">✓</span>}
            </button>
          )
        })}
      </div>

      {onboarding && (
        <p className="rounded-xl bg-white/5 px-3 py-2 text-center text-xs leading-relaxed text-slate-400">
          ✨ 還有風獅爺、栗子饅頭、古本屋、飛鼠、海獺師父等 5 位夥伴，可在遊戲中用報酬招募！
        </p>
      )}

      <button
        disabled={!name.trim()}
        onClick={() => onSave({ nickname: name.trim(), avatar })}
        className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-lg font-black text-black shadow-lg disabled:opacity-40 active:scale-[.98]"
      >
        {submitLabel}
      </button>
    </div>
  )
}
