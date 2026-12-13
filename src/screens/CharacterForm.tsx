import { useState } from 'react'
import { Lock, Pencil } from 'lucide-react'
import { CHARACTERS, STARTER_CHARACTERS, getCharacter, isCharacterId } from '../data/characters'
import type { CharacterId } from '../types'
import { sfx } from '../utils/sfx'
import AvatarBadge from '../components/AvatarBadge'

export default function CharacterForm({
  initial,
  unlockedIds,
  onboarding = true,
  hideHeader = false,
  onSave,
  title,
  defaultName,
  submitLabel = '🐾 領取討伐證，出發！',
}: {
  initial?: { nickname: string; avatar: string } | null
  unlockedIds?: CharacterId[]
  onboarding?: boolean
  hideHeader?: boolean
  onSave: (p: { nickname: string; avatar: CharacterId }) => void
  title: string
  defaultName?: string
  submitLabel?: string
}) {
  const [name, setName] = useState(initial?.nickname ?? defaultName ?? '除草新人')
  const [avatar, setAvatar] = useState<CharacterId>(() => (isCharacterId(initial?.avatar) ? initial.avatar : 'chiikawa'))

  const allowedIds = onboarding ? STARTER_CHARACTERS : (unlockedIds ?? STARTER_CHARACTERS)
  const list = CHARACTERS.filter((c) => allowedIds.includes(c.id))
  const selectedChar = getCharacter(avatar)
  const lockedPreview = CHARACTERS.filter((c) => !STARTER_CHARACTERS.includes(c.id))

  return (
    <div className="space-y-3.5 pb-1">
      {!hideHeader && (
        <div className="text-center">
          <h2 className="text-xl font-black text-ink">{title}</h2>
          <p className="mt-0.5 text-xs font-bold text-ink2">填上名字，挑選一起出發的小可愛吧！</p>
        </div>
      )}

      {/* 名字輸入框＋右側小鉛筆圖示 */}
      <div className="relative">
        <input
          value={name}
          maxLength={12}
          onChange={(e) => setName(e.target.value)}
          placeholder="請輸入你的名字（如：除草新人）"
          className="card-paper w-full !rounded-full py-2.5 pl-4 pr-11 text-base font-black outline-none focus:ring-2 focus:ring-pink-300"
        />
        <Pencil size={17} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink2" />
      </div>

      {/* 初始御三家：橫排 3 欄精巧卡片 + 下方技能預覽欄 */}
      <div className="space-y-2.5">
        <div className="px-1 text-xs font-black text-ink2">
          {onboarding ? '✨ 選擇你的初始討伐夥伴（免費）' : '選擇已解鎖的出戰夥伴'}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {list.map((c) => {
            const on = avatar === c.id
            return (
              <button
                key={c.id}
                onClick={() => { sfx.click(); setAvatar(c.id) }}
                className={`card-paper relative flex flex-col items-center gap-1 p-2 pt-2.5 text-center transition active:scale-95 ${
                  on ? 'ring-2 ring-pink-400' : 'opacity-85'
                }`}
                style={on ? { borderColor: '#D9849F' } : undefined}
              >
                {on && (
                  <span className="btn-pink absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#6B4E3D] text-[10px] font-black shadow-sm">
                    ✓
                  </span>
                )}
                <div className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl bg-[#FFF9EE]/70 p-1">
                  <img
                    src={c.img}
                    alt={c.name}
                    className={`h-16 w-16 ${c.crop ? 'rounded-full object-cover scale-105' : 'object-contain'}`}
                  />
                </div>
                <span className="text-xs font-black text-ink">{c.name}</span>
              </button>
            )
          })}
        </div>

        {/* 當前選擇技能預覽欄 */}
        <div className="rounded-2xl border-2 border-[#E8D5C4] bg-amber-400/10 px-3.5 py-2.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-xs font-black text-ink">
            <span>{selectedChar.name}</span>
            <span className="chip">{selectedChar.skillName}</span>
          </div>
          <p className="mt-1 text-xs font-bold text-ink2">{selectedChar.skillDesc}</p>
        </div>
      </div>

      {onboarding && (
        <div className="card-paper p-2.5 text-center">
          <div className="mb-1.5 flex justify-center gap-2">
            {lockedPreview.map((c) => (
              <div key={c.id} className="relative">
                <AvatarBadge id={c.id} size={36} className="opacity-65" />
                <span className="absolute -bottom-1 -right-1 rounded-full bg-[#5C4D44] p-0.5 text-white">
                  <Lock size={8} />
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] font-bold leading-snug text-ink2">
            還有風獅爺、栗子饅頭、古本屋、飛鼠、海獺師父等 5 位夥伴，可在遊戲中用報酬招募！
          </p>
        </div>
      )}

      <button
        disabled={!name.trim()}
        onClick={() => onSave({ nickname: name.trim(), avatar })}
        className="btn-3d btn-pink mb-2 w-full !rounded-full !border-2 !border-b-4 !border-[#6B4E3D] py-3.5 text-base shadow-md"
      >
        {submitLabel}
      </button>
    </div>
  )
}
