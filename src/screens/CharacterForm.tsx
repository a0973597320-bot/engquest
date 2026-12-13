import { useState } from 'react'
import { Lock } from 'lucide-react'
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
  const lockedPreview = CHARACTERS.filter((c) => !STARTER_CHARACTERS.includes(c.id))

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h2 className="text-2xl font-black text-ink">{title}</h2>
        <p className="mt-1 text-xs font-bold text-ink2">填上你的名字，挑選一起出發的小可愛吧！</p>
      </div>

      <input
        value={name}
        maxLength={12}
        onChange={(e) => setName(e.target.value)}
        placeholder="除草新人"
        className="card-paper w-full px-4 py-3 text-lg font-bold outline-none focus:ring-2 focus:ring-pink-300"
      />

      <div className="space-y-2.5">
        <div className="text-xs font-black text-ink2">
          {onboarding ? '✨ 選擇你的初始討伐夥伴（免費）' : '選擇已解鎖的出戰夥伴'}
        </div>
        {list.map((c) => {
          const on = avatar === c.id
          return (
            <button
              key={c.id}
              onClick={() => { sfx.click(); setAvatar(c.id) }}
              className={`card-paper flex w-full items-center gap-3 p-3 text-left transition active:scale-[.98] ${
                on ? 'ring-2 ring-pink-400' : 'opacity-90'
              }`}
              style={on ? { borderColor: '#D9849F' } : undefined}
            >
              <AvatarBadge id={c.id} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-base font-black text-ink">{c.name}</span>
                  <span className="chip">{c.skillName}</span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-ink2">{c.skillDesc}</p>
              </div>
              {on && (
                <span className="btn-pink shrink-0 rounded-full border px-2.5 py-1 text-xs font-black">
                  已選 ✓
                </span>
              )}
            </button>
          )
        })}
      </div>

      {onboarding && (
        <div className="card-paper p-3 text-center">
          <div className="mb-2 flex justify-center gap-2">
            {lockedPreview.map((c) => (
              <div key={c.id} className="relative">
                <AvatarBadge id={c.id} size={40} className="opacity-65 grayscale" />
                <span className="absolute -bottom-1 -right-1 rounded-full bg-[#5C4D44] p-0.5 text-white">
                  <Lock size={9} />
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] font-bold leading-relaxed text-ink2">
            還有風獅爺、栗子饅頭、古本屋、飛鼠、海獺師父等 5 位夥伴，可在遊戲中用報酬招募！
          </p>
        </div>
      )}

      <button
        disabled={!name.trim()}
        onClick={() => onSave({ nickname: name.trim(), avatar })}
        className="btn-3d btn-pink w-full py-3.5 text-base shadow-md"
      >
        {submitLabel}
      </button>
    </div>
  )
}
